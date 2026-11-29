/**
 * Servicio de guardado directo en GitHub (fuente de origen: data/catalog.js) — Golden Club
 * - Guarda los cambios del Panel Privado directamente en data/catalog.js dentro del repositorio GitHub.
 * - Sube automáticamente fotos nuevas/reemplazadas a assets/images/perfumes/ cuando corresponde.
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

let githubSyncQueue = Promise.resolve();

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

function parseDataUrlImage(dataUrl) {
    const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i.exec(String(dataUrl || ''));
    if (!match) return null;
    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    return { ext, base64: match[2] };
}

function buildGitHubHeaders(token) {
    return {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
    };
}

function formatGitHubError(status, apiMessage) {
    if (status === 401) {
        return 'Token de GitHub inválido o vencido. Generá uno nuevo y volvé a conectarlo.';
    }
    if (status === 403) {
        return 'Permisos insuficientes en GitHub. Asegurate de dar acceso "Contents: Read and write" al repositorio Golden-Club.';
    }
    if (status === 404) {
        return `No se encontró el repositorio o archivo (${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}/${GITHUB_SYNC_CFG.catalogPath}). Verificá los permisos del token.`;
    }
    if (status === 409) {
        return 'Hubo un conflicto de versión en GitHub. Tocá "Guardar cambios" nuevamente.';
    }
    return apiMessage || `Error de GitHub (HTTP ${status}).`;
}

async function getGitHubFileMeta(path, token) {
    const url = `https://api.github.com/repos/${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}/contents/${path}?ref=${encodeURIComponent(GITHUB_SYNC_CFG.branch)}&_t=${Date.now()}`;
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
        const err = new Error(formatGitHubError(res.status, data && data.message));
        err.status = res.status;
        throw err;
    }
    return { exists: true, sha: data.sha, data };
}

async function putGitHubFile(path, base64Content, commitMessage, token, attempt = 0) {
    const meta = await getGitHubFileMeta(path, token);
    const url = `https://api.github.com/repos/${GITHUB_SYNC_CFG.owner}/${GITHUB_SYNC_CFG.repo}/contents/${path}`;
    const payload = {
        message: commitMessage,
        content: base64Content,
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
    if (res.status === 409 && attempt < 1) {
        return putGitHubFile(path, base64Content, commitMessage, token, attempt + 1);
    }
    if (!res.ok) {
        const err = new Error(formatGitHubError(res.status, data && data.message));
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
            return { ok: false, message: formatGitHubError(repoRes.status, repoData && repoData.message) };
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

async function publishCatalogToGitHub(perfumesList, commitReason) {
    const token = getGitHubToken();
    if (!token) {
        return { ok: false, notConfigured: true };
    }

    const runTask = async () => {
        updateCloudSyncBadge('Guardando en GitHub...', 'busy');

        const workingList = normalizePerfumesList(perfumesList || loadPerfumesCatalog()).map(item => ({ ...item }));
        const customPhotos = getAllCustomPhotos();
        const uploadedRegistry = getUploadedPhotoRegistry();
        let uploadedPhotosCount = 0;

        // Sube automáticamente cualquier foto nueva o reemplazada que aún no se haya publicado en GitHub
        for (let i = 0; i < workingList.length; i++) {
            const perfume = workingList[i];
            const dataUrl = customPhotos[perfume.id];
            if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) continue;

            const sig = simpleDataUrlSignature(dataUrl);
            const alreadyEntry = uploadedRegistry[perfume.id];
            if (alreadyEntry && alreadyEntry.sig === sig && alreadyEntry.path) {
                perfume.image = `./${alreadyEntry.path}`;
                continue;
            }

            const parsed = parseDataUrlImage(dataUrl);
            if (!parsed) continue;

            const slug = slugifyPerfumePhotoName(perfume);
            const repoImgPath = `${GITHUB_SYNC_CFG.imagesDir}/${slug}.${parsed.ext}`;

            await putGitHubFile(
                repoImgPath,
                parsed.base64,
                `Subir imagen de ${perfume.name} desde Panel Admin`,
                token
            );

            perfume.image = `./${repoImgPath}`;
            uploadedRegistry[perfume.id] = { sig, path: repoImgPath };
            uploadedPhotosCount += 1;
        }

        if (uploadedPhotosCount > 0) {
            saveUploadedPhotoRegistry(uploadedRegistry);
        }

        const { fileContent, timestamp, catalogList } = buildCatalogJsFileContent(workingList);
        const reason = commitReason ? ` (${commitReason})` : '';
        const commitMsg = `Actualizar data/catalog.js desde Panel Admin${reason}`;

        const putResult = await putGitHubFile(
            GITHUB_SYNC_CFG.catalogPath,
            utf8ToBase64(fileContent),
            commitMsg,
            token
        );

        // Sincroniza el estado local con la versión exacta publicada en GitHub
        AppState.perfumes = normalizePerfumesList(catalogList);
        try {
            localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(AppState.perfumes));
            localStorage.setItem(CATALOG_UPDATED_AT_KEY, String(Date.parse(timestamp) || Date.now()));
        } catch (e) {}

        updateCloudSyncBadge('✓ Guardado en GitHub (data/catalog.js)', 'ok');

        return {
            ok: true,
            commitSha: putResult && putResult.commit ? putResult.commit.sha : null,
            htmlUrl: putResult && putResult.commit ? putResult.commit.html_url : null,
            uploadedPhotosCount,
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
        const parsedTs = tsMatch ? Date.parse(tsMatch[1]) : Date.now();

        const cleaned = normalizePerfumesList(parsedList);
        AppState.perfumes = cleaned;
        try {
            localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(cleaned));
            localStorage.setItem(CATALOG_UPDATED_AT_KEY, String(parsedTs || Date.now()));
        } catch (e) {}

        renderCatalog();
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
    showToast('¡GitHub conectado! Ahora tus cambios se guardarán directo en data/catalog.js.');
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
