/**
 * Servicio de guardado directo en GitHub (fuente de origen: data/catalog.js y assets/images/perfumes/) — Golden Club
 * - Sube primero las fotos nuevas/reemplazadas en Base64 limpio a assets/images/perfumes/ mediante GitHub Contents API.
 * - Luego guarda data/catalog.js apuntando a la ruta relativa exacta (./assets/images/perfumes/...), sin blob: ni Base64.
 * - El token de GitHub NUNCA se guarda en el código: vive únicamente en localStorage del navegador del administrador.
 */
const GITHUB_SYNC_CFG = (window.STORE_CONFIG && window.STORE_CONFIG.github) || {
    owner: 'jmartinojeda22-spec',
    repo: 'Golden-Club',
    branch: 'main',
    catalogPath: 'data/catalog.js',
    imagesDir: 'assets/images/perfumes',
    tokenStorageKey: 'golden_club_github_token_v1',
    uploadedPhotosKey: 'golden_club_github_uploaded_photos_v1'
};

// Cola en memoria de fotos pendientes de subir a GitHub (independiente del límite de 5MB de localStorage)
const PENDING_GITHUB_PHOTOS = {};
const MAX_RAW_IMAGE_BYTES = 1.5 * 1024 * 1024; // >1.5 MB se optimiza automáticamente antes de subir
const MAX_FINAL_IMAGE_BYTES = 10 * 1024 * 1024; // Tope seguro para GitHub Contents API

let githubSyncQueue = Promise.resolve();

function queuePendingPhotoForGitHub(perfumeId, source) {
    if (!perfumeId || !source) return;
    PENDING_GITHUB_PHOTOS[perfumeId] = source;
}

function clearPendingPhotoForGitHub(perfumeId) {
    if (!perfumeId) return;
    delete PENDING_GITHUB_PHOTOS[perfumeId];
}

function getPendingPhotoForGitHub(perfumeId) {
    return (perfumeId && PENDING_GITHUB_PHOTOS[perfumeId]) || null;
}

function getGitHubToken() {
    try {
        return (localStorage.getItem(GITHUB_SYNC_CFG.tokenStorageKey) || '').trim();
    } catch (e) {
        return '';
    }
}

function saveGitHubToken(token) {
    try {
        localStorage.setItem(GITHUB_SYNC_CFG.tokenStorageKey, String(token || '').trim());
    } catch (e) {}
}

function clearGitHubToken() {
    try {
        localStorage.removeItem(GITHUB_SYNC_CFG.tokenStorageKey);
    } catch (e) {}
}

function isGitHubSyncConfigured() {
    return getGitHubToken().length > 0;
}

function getUploadedPhotoRegistry() {
    try {
        return JSON.parse(localStorage.getItem(GITHUB_SYNC_CFG.uploadedPhotosKey) || '{}');
    } catch (e) {
        return {};
    }
}

function saveUploadedPhotoRegistry(registry) {
    try {
        localStorage.setItem(GITHUB_SYNC_CFG.uploadedPhotosKey, JSON.stringify(registry));
    } catch (e) {}
}

function simpleDataUrlSignature(dataUrl) {
    if (typeof dataUrl !== 'string' || !dataUrl) return '';
    return `${dataUrl.length}:${dataUrl.slice(0, 40)}:${dataUrl.slice(-40)}`;
}

function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
}

function slugifyPerfumePhotoName(perfume) {
    const raw = `${perfume.brand || ''}-${perfume.name || perfume.id || 'perfume'}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return raw || `perfume-${Date.now()}`;
}

function readBlobAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
        reader.readAsDataURL(blob);
    });
}

function stripDataUrlPrefix(dataUrl) {
    const raw = String(dataUrl || '').trim();
    const match = /^data:([^;,]+)(?:;[^;,]+)*;base64,([\s\S]+)$/i.exec(raw);
    if (!match) return null;
    const mime = match[1].toLowerCase().trim();
    const cleanBase64 = match[2].replace(/\s+/g, '');
    if (!cleanBase64) return null;
    return { mime, base64: cleanBase64 };
}

function mimeToWebExtension(mime, fallbackFileName) {
    const m = String(mime || '').toLowerCase();
    if (m === 'image/webp') return 'webp';
    if (m === 'image/png' || m === 'image/x-png') return 'png';
    if (m === 'image/jpeg' || m === 'image/jpg' || m === 'image/pjpeg') return 'jpg';

    const name = String(fallbackFileName || '').toLowerCase();
    if (name.endsWith('.webp')) return 'webp';
    if (name.endsWith('.png')) return 'png';
    if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'jpg';
    return null;
}

function optimizeImageDataUrlViaCanvas(dataUrl, maxSide = 1400, quality = 0.86) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            try {
                let targetW = img.naturalWidth || img.width;
                let targetH = img.naturalHeight || img.height;
                if (!targetW || !targetH) {
                    reject(new Error('La imagen seleccionada está vacía o dañada.'));
                    return;
                }
                const largest = Math.max(targetW, targetH);
                if (largest > maxSide) {
                    const scale = maxSide / largest;
                    targetW = Math.max(1, Math.round(targetW * scale));
                    targetH = Math.max(1, Math.round(targetH * scale));
                }

                const canvas = document.createElement('canvas');
                canvas.width = targetW;
                canvas.height = targetH;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('El navegador no pudo procesar la imagen.'));
                    return;
                }
                ctx.drawImage(img, 0, 0, targetW, targetH);

                let outDataUrl = canvas.toDataURL('image/webp', quality);
                if (!outDataUrl || !outDataUrl.startsWith('data:image/webp;base64,')) {
                    // Fallback para navegadores que no codifican WebP en canvas (ej. Safari antiguo)
                    const jpgCanvas = document.createElement('canvas');
                    jpgCanvas.width = targetW;
                    jpgCanvas.height = targetH;
                    const jpgCtx = jpgCanvas.getContext('2d');
                    jpgCtx.fillStyle = '#FFFFFF';
                    jpgCtx.fillRect(0, 0, targetW, targetH);
                    jpgCtx.drawImage(img, 0, 0, targetW, targetH);
                    outDataUrl = jpgCanvas.toDataURL('image/jpeg', quality);
                }
                resolve(outDataUrl);
            } catch (e) {
                reject(new Error('No se pudo convertir la imagen seleccionada. Probá con formato JPG, PNG o WebP.'));
            }
        };
        img.onerror = () => reject(new Error('El formato de la imagen no es compatible en este navegador. Probá con JPG, PNG o WebP.'));
        img.src = dataUrl;
    });
}

/**
 * Convierte un File, Blob o DataURL a Base64 limpio (sin encabezado data:image/...;base64,)
 * listo para el endpoint PUT /repos/{owner}/{repo}/contents/{path} de GitHub.
 */
async function prepareImageForGitHubUpload(source) {
    let dataUrl = '';
    let originalName = '';

    if (typeof Blob !== 'undefined' && source instanceof Blob) {
        originalName = source.name || '';
        dataUrl = await readBlobAsDataUrl(source);
    } else if (typeof source === 'string') {
        dataUrl = source;
    } else if (source && source.file instanceof Blob) {
        originalName = source.file.name || '';
        dataUrl = await readBlobAsDataUrl(source.file);
    } else if (source && typeof source.dataUrl === 'string') {
        originalName = source.fileName || '';
        dataUrl = source.dataUrl;
    } else {
        throw new Error('No se recibió un archivo de imagen válido para subir.');
    }

    let parsed = stripDataUrlPrefix(dataUrl);
    if (!parsed) {
        throw new Error('No se pudo extraer el contenido Base64 de la imagen.');
    }

    let ext = mimeToWebExtension(parsed.mime, originalName);
    let approxBytes = Math.floor((parsed.base64.length * 3) / 4);

    // Si la foto es pesada (>1.5 MB) o viene en un formato no estándar (ej. AVIF/BMP/HEIC), la optimizamos a WebP/JPG limpio
    if (!ext || approxBytes > MAX_RAW_IMAGE_BYTES) {
        const optimizedDataUrl = await optimizeImageDataUrlViaCanvas(dataUrl, 1400, 0.86);
        const optimizedParsed = stripDataUrlPrefix(optimizedDataUrl);
        if (!optimizedParsed) {
            throw new Error('No se pudo optimizar la imagen a Base64 limpio.');
        }
        dataUrl = optimizedDataUrl;
        parsed = optimizedParsed;
        ext = mimeToWebExtension(parsed.mime, '') || 'jpg';
        approxBytes = Math.floor((parsed.base64.length * 3) / 4);
    }

    if (approxBytes > MAX_FINAL_IMAGE_BYTES) {
        throw new Error(`La imagen sigue siendo demasiado pesada (${(approxBytes / (1024 * 1024)).toFixed(1)} MB). Elegí una foto menor a 10 MB.`);
    }

    return {
        ext,
        base64: parsed.base64,
        previewDataUrl: dataUrl,
        byteSize: approxBytes
    };
}

function buildGitHubHeaders(token) {
    return {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
    };
}

function formatGitHubError(status, apiMessage, targetPath) {
    const detail = apiMessage ? ` (${apiMessage})` : '';
    if (status === 401) {
        return `Token de GitHub inválido o vencido [HTTP 401]${detail}. Generá uno nuevo y volvé a conectarlo.`;
    }
    if (status === 403) {
        return `Permisos insuficientes en GitHub [HTTP 403]${detail}. Activá "Contents: Read and write" en el repositorio Golden-Club.`;
    }
    if (status === 404) {
        return `No se encontró el repositorio o la ruta "${targetPath || GITHUB_SYNC_CFG.catalogPath}" [HTTP 404]${detail}. Verificá los permisos del token.`;
    }
    if (status === 409) {
        return `Conflicto de SHA/versión en GitHub al guardar "${targetPath || ''}" [HTTP 409]${detail}. Tocá "Guardar cambios" nuevamente.`;
    }
    if (status === 413) {
        return `El archivo supera el tamaño máximo permitido por GitHub [HTTP 413]${detail}. Probá con una foto más liviana.`;
    }
    if (status === 422) {
        return `GitHub rechazó la subida de "${targetPath || ''}" por validación o conflicto de SHA [HTTP 422]${detail}.`;
    }
    return `Error de GitHub [HTTP ${status}]${detail}.`;
}

async function getGitHubFileMeta(path, token) {
    const encodedPath = String(path).split('/').map(encodeURIComponent).join('/');
    const url = `https://api.github.com/repos/${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}/contents/${encodedPath}?ref=${encodeURIComponent(GITHUB_SYNC_CFG.branch)}&_t=${Date.now()}`;
    const res = await fetch(url, {
        method: 'GET',
        headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${token}`,
            'X-GitHub-Api-Version': '2022-11-28'
        },
        cache: 'no-store'
    });

    if (res.status === 404) {
        return { exists: false, sha: null, data: null };
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(formatGitHubError(res.status, data && data.message, path));
        err.status = res.status;
        throw err;
    }
    return { exists: true, sha: data.sha, data };
}

async function putGitHubFile(path, base64Content, commitMessage, token, attempt = 0) {
    const cleanBase64 = String(base64Content || '').replace(/\s+/g, '');
    if (!cleanBase64) {
        throw new Error(`Contenido vacío al intentar subir "${path}" a GitHub.`);
    }

    // Siempre consultamos primero con GET si el archivo ya existe para obtener su SHA y evitar error 422
    const meta = await getGitHubFileMeta(path, token);
    const encodedPath = String(path).split('/').map(encodeURIComponent).join('/');
    const url = `https://api.github.com/repos/${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}/contents/${encodedPath}`;
    const payload = {
        message: commitMessage,
        content: cleanBase64,
        branch: GITHUB_SYNC_CFG.branch
    };
    if (meta.exists && meta.sha) {
        payload.sha = meta.sha;
    }

    const res = await fetch(url, {
        method: 'PUT',
        headers: buildGitHubHeaders(token),
        body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    const apiMsg = data && data.message ? String(data.message) : '';
    const isShaConflict = res.status === 409 || (res.status === 422 && /sha/i.test(apiMsg));

    if (isShaConflict && attempt < 1) {
        return putGitHubFile(path, cleanBase64, commitMessage, token, attempt + 1);
    }
    if (!res.ok) {
        const err = new Error(formatGitHubError(res.status, apiMsg, path));
        err.status = res.status;
        throw err;
    }
    return data;
}

async function testGitHubConnection(tokenOverride) {
    const token = (tokenOverride !== undefined ? tokenOverride : getGitHubToken()).trim();
    if (!token) {
        return { ok: false, message: 'Pegá tu token de GitHub primero.' };
    }

    try {
        const repoUrl = `https://api.github.com/repos/${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}?_t=${Date.now()}`;
        const repoRes = await fetch(repoUrl, {
            method: 'GET',
            headers: {
                'Accept': 'application/vnd.github+json',
                'Authorization': `Bearer ${token}`,
                'X-GitHub-Api-Version': '2022-11-28'
            },
            cache: 'no-store'
        });
        const repoData = await repoRes.json().catch(() => ({}));
        if (!repoRes.ok) {
            return { ok: false, message: formatGitHubError(repoRes.status, repoData && repoData.message, GITHUB_SYNC_CFG.repo) };
        }
        if (repoData.permissions && repoData.permissions.push === false) {
            return {
                ok: false,
                message: 'El token solo tiene permiso de lectura. Activá "Contents: Read and write" para poder guardar cambios.'
            };
        }

        const fileMeta = await getGitHubFileMeta(GITHUB_SYNC_CFG.catalogPath, token);
        if (!fileMeta.exists) {
            return {
                ok: false,
                message: `Conectado al repo, pero no se encontró ${GITHUB_SYNC_CFG.catalogPath} en la rama ${GITHUB_SYNC_CFG.branch}.`
            };
        }

        return {
            ok: true,
            message: `Conexión verificada con ${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo} (${GITHUB_SYNC_CFG.branch}).`,
            sha: fileMeta.sha
        };
    } catch (err) {
        return {
            ok: false,
            message: err && err.message ? err.message : 'No se pudo conectar con GitHub. Revisá tu conexión a internet.'
        };
    }
}

function updateCloudSyncBadge(text, state) {
    const badge = document.getElementById('cloud-sync-badge');
    if (!badge) return;
    badge.textContent = text;
    if (state === 'ok') {
        badge.className = 'hidden sm:inline-block text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-full font-heading font-semibold';
    } else if (state === 'busy') {
        badge.className = 'hidden sm:inline-block text-[10px] bg-gold/20 text-gold border border-gold/40 px-2.5 py-0.5 rounded-full font-heading font-semibold';
    } else if (state === 'error') {
        badge.className = 'hidden sm:inline-block text-[10px] bg-red-500/15 text-red-300 border border-red-400/30 px-2.5 py-0.5 rounded-full font-heading font-semibold';
    } else {
        badge.className = 'hidden sm:inline-block text-[10px] bg-white/5 text-gray-400 px-2.5 py-0.5 rounded-full font-heading';
    }
}

/**
 * Publica cambios en GitHub respetando orden estricto:
 * 1) Sube primero cualquier imagen nueva/editada a assets/images/perfumes/<slug>-<timestamp>.<ext>
 * 2) Actualiza la ruta relativa exacta (./assets/images/perfumes/...) en el perfume
 * 3) Hace commit de data/catalog.js una vez confirmadas todas las imágenes en el repositorio
 */
async function publishCatalogToGitHub(perfumesList, commitReason, options) {
    const token = getGitHubToken();
    if (!token) {
        return { ok: false, notConfigured: true };
    }

    const opts = options || {};
    const notifyProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};

    // Si vino una foto directa en options.pendingPhoto, la encolamos en memoria antes de ejecutar
    if (opts.pendingPhoto && opts.pendingPhoto.perfumeId && opts.pendingPhoto.source) {
        queuePendingPhotoForGitHub(opts.pendingPhoto.perfumeId, opts.pendingPhoto.source);
    }

    const runTask = async () => {
        const workingList = normalizePerfumesList(perfumesList || loadPerfumesCatalog()).map(item => ({ ...item }));
        const customPhotos = getAllCustomPhotos();
        const uploadedRegistry = getUploadedPhotoRegistry();
        const uploadedPaths = [];
        let uploadedPhotosCount = 0;

        // Detecta qué perfumes tienen una imagen nueva pendiente (en memoria o en localStorage)
        const pendingUploads = [];
        for (let i = 0; i < workingList.length; i++) {
            const perfume = workingList[i];
            const memSource = getPendingPhotoForGitHub(perfume.id);
            if (memSource) {
                pendingUploads.push({ perfume, source: memSource, fromMemory: true });
                continue;
            }

            const storedDataUrl = customPhotos[perfume.id];
            if (storedDataUrl && typeof storedDataUrl === 'string' && storedDataUrl.startsWith('data:image/')) {
                const sig = simpleDataUrlSignature(storedDataUrl);
                const alreadyEntry = uploadedRegistry[perfume.id];
                if (alreadyEntry && alreadyEntry.sig === sig && alreadyEntry.path) {
                    perfume.image = `./${alreadyEntry.path}`;
                    if (typeof setSessionPhotoPreview === 'function') {
                        setSessionPhotoPreview(perfume.id, storedDataUrl);
                    }
                    if (typeof removeCustomPhoto === 'function') {
                        removeCustomPhoto(perfume.id);
                    }
                    continue;
                }
                pendingUploads.push({ perfume, source: storedDataUrl, fromMemory: false });
            }
        }

        // PASO 1: Subir físicamente cada imagen nueva a assets/images/perfumes/ ANTES de actualizar data/catalog.js
        for (let i = 0; i < pendingUploads.length; i++) {
            const { perfume, source } = pendingUploads[i];

            updateCloudSyncBadge('Subiendo imagen a GitHub...', 'busy');
            notifyProgress('uploading-image', {
                perfumeName: perfume.name,
                index: i + 1,
                total: pendingUploads.length
            });

            const prepared = await prepareImageForGitHubUpload(source);
            const slug = slugifyPerfumePhotoName(perfume);
            const uniqueFileName = `${slug}-${Date.now()}.${prepared.ext}`;
            const repoImgPath = `${GITHUB_SYNC_CFG.imagesDir}/${uniqueFileName}`;

            notifyProgress('uploading-image', {
                perfumeName: perfume.name,
                repoImgPath,
                index: i + 1,
                total: pendingUploads.length
            });

            await putGitHubFile(
                repoImgPath,
                prepared.base64,
                `Subir imagen ${uniqueFileName} (${perfume.name}) desde Panel Admin`,
                token
            );

            // Confirmada la subida física en GitHub: vinculamos la ruta relativa limpia en el catálogo
            perfume.image = `./${repoImgPath}`;
            uploadedPaths.push(perfume.image);
            uploadedPhotosCount += 1;

            // Guardamos vista previa solo en RAM (para verla durante los ~30s de compilación) y liberamos localStorage
            if (typeof setSessionPhotoPreview === 'function') {
                setSessionPhotoPreview(perfume.id, prepared.previewDataUrl);
            }
            if (typeof removeCustomPhoto === 'function') {
                removeCustomPhoto(perfume.id);
            }
            clearPendingPhotoForGitHub(perfume.id);

            uploadedRegistry[perfume.id] = {
                sig: simpleDataUrlSignature(prepared.previewDataUrl),
                path: repoImgPath
            };
        }

        if (uploadedPhotosCount > 0) {
            saveUploadedPhotoRegistry(uploadedRegistry);
        }

        // PASO 2: Recién ahora hacemos commit de data/catalog.js con todas las imágenes ya existentes en el repo
        updateCloudSyncBadge('Guardando catálogo en GitHub...', 'busy');
        notifyProgress('saving-catalog', {
            catalogPath: GITHUB_SYNC_CFG.catalogPath,
            uploadedPhotosCount
        });

        const { fileContent, timestamp, catalogList } = buildCatalogJsFileContent(workingList);
        const reason = commitReason ? ` (${commitReason})` : '';
        const commitMsg = `Actualizar data/catalog.js desde Panel Admin${reason}`;

        const putResult = await putGitHubFile(
            GITHUB_SYNC_CFG.catalogPath,
            utf8ToBase64(fileContent),
            commitMsg,
            token
        );

        // Sincroniza el estado vivo en memoria con la versión exacta publicada en GitHub (sin persistir catálogo en localStorage)
        window.CATALOG_UPDATED_AT = timestamp;
        window.CATALOG_PERFUMES = catalogList;
        if (typeof rebuildDefaultPerfumeMap === 'function') {
            rebuildDefaultPerfumeMap(catalogList);
        }
        savePerfumesCatalog(catalogList);

        updateCloudSyncBadge('✓ Guardado en GitHub (data/catalog.js)', 'ok');

        return {
            ok: true,
            commitSha: putResult && putResult.commit ? putResult.commit.sha : null,
            htmlUrl: putResult && putResult.commit ? putResult.commit.html_url : null,
            uploadedPhotosCount,
            uploadedPaths,
            catalogList: AppState.perfumes
        };
    };

    const nextPromise = githubSyncQueue.then(runTask, runTask);
    githubSyncQueue = nextPromise.catch(() => {});

    try {
        return await nextPromise;
    } catch (err) {
        updateCloudSyncBadge('Error al guardar en GitHub', 'error');
        return {
            ok: false,
            error: err && err.message ? err.message : 'No se pudo guardar en GitHub.'
        };
    }
}

async function pullCatalogFromGitHub() {
    const token = getGitHubToken();
    if (!token) {
        return { ok: false, message: 'Conectá tu token de GitHub primero.' };
    }

    try {
        const meta = await getGitHubFileMeta(GITHUB_SYNC_CFG.catalogPath, token);
        if (!meta.exists || !meta.data || !meta.data.content) {
            return { ok: false, message: 'No se pudo leer data/catalog.js desde GitHub.' };
        }

        const rawJs = base64ToUtf8(meta.data.content);
        const arrayMatch = rawJs.match(/window\.CATALOG_PERFUMES\s*=\s*(\[[\s\S]*\])\s*;/);
        if (!arrayMatch) {
            return { ok: false, message: 'El formato de data/catalog.js en GitHub no se pudo interpretar.' };
        }

        const parsedList = JSON.parse(arrayMatch[1]);
        if (!Array.isArray(parsedList) || parsedList.length === 0) {
            return { ok: false, message: 'El catálogo recibido desde GitHub está vacío.' };
        }

        const tsMatch = rawJs.match(/window\.CATALOG_UPDATED_AT\s*=\s*['"]([^'"]+)['"]/);
        if (tsMatch) {
            window.CATALOG_UPDATED_AT = tsMatch[1];
        }

        window.CATALOG_PERFUMES = parsedList;
        if (typeof rebuildDefaultPerfumeMap === 'function') {
            rebuildDefaultPerfumeMap(parsedList);
        }
        const cleaned = normalizePerfumesList(parsedList);
        savePerfumesCatalog(cleaned);

        renderCatalog();
        if (typeof resyncCartAfterCatalogRefresh === 'function') {
            resyncCartAfterCatalogRefresh();
        }
        if (typeof refreshAdminDraftFromStorage === 'function') {
            refreshAdminDraftFromStorage();
        }
        updateCloudSyncBadge('✓ Sincronizado desde GitHub', 'ok');

        return { ok: true, count: cleaned.length };
    } catch (err) {
        return {
            ok: false,
            message: err && err.message ? err.message : 'Error al recargar desde GitHub.'
        };
    }
}

// --- Controles de UI de Conexión con GitHub dentro del Panel Privado ---
function updateGitHubSyncStatusUI() {
    const connected = isGitHubSyncConfigured();
    const statusDot = document.getElementById('github-status-dot');
    const statusText = document.getElementById('github-status-text');
    const connectToggleBtn = document.getElementById('btn-github-toggle-config');
    const connectedActions = document.getElementById('github-connected-actions');
    const configPanel = document.getElementById('github-config-panel');

    if (connected) {
        if (statusDot) statusDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0';
        if (statusText) {
            statusText.innerHTML = `Guardado directo en GitHub activo · <code class="text-gold">${GITHUB_SYNC_CFG.catalogPath}</code> (${GITHUB_SYNC_CFG.branch})`;
            statusText.className = 'text-xs font-heading font-semibold text-emerald-300';
        }
        if (connectToggleBtn) {
            connectToggleBtn.textContent = 'Cambiar token';
            connectToggleBtn.className = 'px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-gray-300 border border-white/15 font-heading font-semibold text-[11px] transition-colors';
        }
        if (connectedActions) connectedActions.classList.remove('hidden');
        updateCloudSyncBadge('✓ GitHub conectado (data/catalog.js)', 'ok');
    } else {
        if (statusDot) statusDot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0';
        if (statusText) {
            statusText.innerHTML = 'GitHub sin conectar · Los cambios solo se guardan en este navegador hasta conectar tu token.';
            statusText.className = 'text-xs font-heading font-semibold text-amber-300';
        }
        if (connectToggleBtn) {
            connectToggleBtn.textContent = 'Conectar GitHub';
            connectToggleBtn.className = 'px-3.5 py-1.5 rounded-lg gold-gradient-bg text-obsidian font-heading font-extrabold text-[11px] uppercase tracking-wider shadow-sm hover:scale-[1.01] transition-transform';
        }
        if (connectedActions) connectedActions.classList.add('hidden');
        updateCloudSyncBadge('Solo guardado local (conectar GitHub)', 'idle');
    }

    if (connected && configPanel) {
        configPanel.classList.add('hidden');
    }
}

function toggleGitHubConfigPanel() {
    const panel = document.getElementById('github-config-panel');
    if (!panel) return;
    const willOpen = panel.classList.contains('hidden');
    panel.classList.toggle('hidden');
    if (willOpen) {
        const input = document.getElementById('github-token-input');
        const feedback = document.getElementById('github-config-feedback');
        if (feedback) feedback.classList.add('hidden');
        if (input) {
            input.value = getGitHubToken();
            input.type = 'password';
            setTimeout(() => input.focus(), 50);
        }
    }
}

function toggleGitHubTokenVisibility() {
    const input = document.getElementById('github-token-input');
    const icon = document.getElementById('github-token-eye');
    if (!input || !icon) return;
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-regular fa-eye-slash text-xs';
    } else {
        input.type = 'password';
        icon.className = 'fa-regular fa-eye text-xs';
    }
}

function setGitHubConfigFeedback(message, isSuccess) {
    const el = document.getElementById('github-config-feedback');
    if (!el) return;
    el.textContent = message;
    el.className = isSuccess
        ? 'p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-heading font-semibold'
        : 'p-2.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-300 text-xs font-heading font-semibold';
}

async function handleConnectGitHub(event) {
    event.preventDefault();
    const input = document.getElementById('github-token-input');
    const submitBtn = document.getElementById('btn-github-connect-submit');
    if (!input) return;

    const token = input.value.trim();
    if (!token) {
        setGitHubConfigFeedback('Pegá tu Personal Access Token de GitHub.', false);
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Verificando...';
    }

    const result = await testGitHubConnection(token);

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Conectar y probar';
    }

    if (!result.ok) {
        setGitHubConfigFeedback(result.message, false);
        return;
    }

    saveGitHubToken(token);
    updateGitHubSyncStatusUI();
    showToast('¡GitHub conectado! Ahora tus cambios y fotos se guardarán directo en el repositorio.');
}

async function handleTestGitHubConnection() {
    showToast('Probando conexión con GitHub...');
    const result = await testGitHubConnection();
    showToast(result.ok ? '✓ Conexión con GitHub funcionando correctamente.' : result.message);
}

async function handlePullCatalogFromGitHub() {
    showToast('Cargando data/catalog.js más reciente desde GitHub...');
    const result = await pullCatalogFromGitHub();
    if (result.ok) {
        showToast(`✓ Catálogo sincronizado desde GitHub (${result.count} perfumes).`);
    } else {
        showToast(result.message);
    }
}

function handleDisconnectGitHub() {
    if (!window.confirm('¿Desconectar el token de GitHub en este navegador? (Podés volver a pegarlo cuando quieras)')) {
        return;
    }
    clearGitHubToken();
    updateGitHubSyncStatusUI();
    showToast('Token de GitHub desconectado de este navegador.');
}
