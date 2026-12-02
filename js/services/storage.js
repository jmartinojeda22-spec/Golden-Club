/**
 * Servicio de almacenamiento, estado del catálogo, normalización de stock y exportación.
 * Fuente local principal: data/catalog.js (reemplazable al descargar catalog.js desde el Panel Privado).
 */
const {
    waPhone: WA_PHONE,
    mpAlias: MP_ALIAS,
    igProfileUrl: IG_PROFILE_URL,
    storageKeys
} = window.STORE_CONFIG;

const CATALOG_STORAGE_KEY = storageKeys.catalog;
const CATALOG_UPDATED_AT_KEY = storageKeys.catalogUpdatedAt;
const LEGACY_CUSTOM_KEY = storageKeys.legacyCustom;
const PHOTOS_STORAGE_KEY = storageKeys.photos;
const COUNTS_STORAGE_KEY = storageKeys.counts;

const EMBEDDED_STATE = window.__EMBEDDED_STATE__ || {};
const defaultPerfumes = Array.isArray(EMBEDDED_STATE.perfumes) && EMBEDDED_STATE.perfumes.length > 0
    ? EMBEDDED_STATE.perfumes
    : (window.CATALOG_PERFUMES || []);

const DEFAULT_PERFUME_MAP = (window.CATALOG_PERFUMES || []).reduce((acc, item) => {
    if (item && item.id) {
        acc[item.id] = item;
    }
    return acc;
}, {});

// Estado global compartido de la aplicación
const AppState = {
    perfumes: [],
    activeFilter: 'Todos',
    activeBrand: 'ALL',
    activeSort: 'alpha-asc',
    currentPerfume: null,
    activeSize: '10ml',
    photoUploadTargetId: null
};

// Limpieza de posibles registros antiguos ("Club de Nuit Maleka") en storage
function purgeMalekaFromList(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(item => {
        if (!item) return false;
        const id = (item.id || '').toLowerCase();
        const name = (item.name || '').toLowerCase();
        return !id.includes('maleka') && !name.includes('maleka');
    });
}

function getGenderLabelFromValue(gender) {
    const normalized = (gender || '').toLowerCase();
    if (normalized.includes('unisex')) return 'Unisex';
    if (normalized.includes('fem') || normalized.includes('mujer')) return 'Femenino';
    return 'Masculino';
}

// Marcas conocidas para detección automática si el campo brand viniera vacío o incluido en el nombre
const KNOWN_PERFUME_BRANDS = [
    'Al Haramain',
    'French Avenue',
    'Maison Alhambra',
    'Jean Paul Gaultier',
    'Carolina Herrera',
    'Yves Saint Laurent',
    'Paco Rabanne',
    'Swiss Arabian',
    'Al Wataniah',
    'Afnan',
    'Armaf',
    'Lattafa',
    'Rasasi',
    'Bharara',
    'Orientica',
    'Zimaya',
    'Khadlaj',
    'Dumont',
    'Mancera',
    'Montale',
    'Xerjoff',
    'Versace',
    'Azzaro',
    'Chanel',
    'Creed',
    'Dior',
    'Emper'
];

function extractBrandFromPerfume(item) {
    const explicitBrand = (item && item.brand ? String(item.brand) : '').trim();
    if (explicitBrand) return explicitBrand;

    const rawName = (item && item.name ? String(item.name) : '').trim();
    const lowerName = rawName.toLowerCase();
    for (let i = 0; i < KNOWN_PERFUME_BRANDS.length; i++) {
        const known = KNOWN_PERFUME_BRANDS[i];
        const lowerKnown = known.toLowerCase();
        if (lowerName === lowerKnown || lowerName.startsWith(lowerKnown + ' ') || lowerName.includes(lowerKnown)) {
            return known;
        }
    }

    const firstWord = rawName.split(/\s+/)[0] || '';
    return firstWord;
}

function getNormalizedPerfumeSortName(perfume) {
    const brand = extractBrandFromPerfume(perfume);
    const name = (perfume && perfume.name ? String(perfume.name) : '').trim();
    if (brand && name.toLowerCase().startsWith(brand.toLowerCase() + ' ')) {
        return name.slice(brand.length).trim();
    }
    return name;
}

function normalizePopularSize(value) {
    if (value === '5ml' || value === '10ml') return value;
    return 'none';
}

function comparePerfumesAlphabetically(a, b) {
    const brandA = extractBrandFromPerfume(a);
    const brandB = extractBrandFromPerfume(b);
    const brandCmp = brandA.localeCompare(brandB, 'es', { sensitivity: 'base' });
    if (brandCmp !== 0) return brandCmp;

    const nameA = getNormalizedPerfumeSortName(a);
    const nameB = getNormalizedPerfumeSortName(b);
    return nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
}

function sortPerfumesAlphabetically(list) {
    return [...list].sort(comparePerfumesAlphabetically);
}

// Normaliza cada perfume al sistema unificado en mililitros (stockMl) + botellas selladas (stockSellado), migrando formato anterior automáticamente
function normalizePerfumeRecord(item) {
    const defaultItem = DEFAULT_PERFUME_MAP[item.id] || {};

    let stockMl;
    if (typeof item.stockMl === 'number' && !isNaN(item.stockMl)) {
        stockMl = Math.max(0, Math.floor(item.stockMl));
    } else if (typeof item.stock5ml === 'number' || typeof item.stock10ml === 'number') {
        const legacy5 = typeof item.stock5ml === 'number' && !isNaN(item.stock5ml) ? Math.max(0, Math.floor(item.stock5ml)) : 0;
        const legacy10 = typeof item.stock10ml === 'number' && !isNaN(item.stock10ml) ? Math.max(0, Math.floor(item.stock10ml)) : 0;
        stockMl = (legacy5 * 5) + (legacy10 * 10);
    } else if (typeof defaultItem.stockMl === 'number' && !isNaN(defaultItem.stockMl)) {
        stockMl = Math.max(0, Math.floor(defaultItem.stockMl));
    } else {
        stockMl = 50;
    }

    let stockSellado;
    if (typeof item.stockSellado === 'number' && !isNaN(item.stockSellado)) {
        stockSellado = Math.max(0, Math.floor(item.stockSellado));
    } else if (typeof item.stockSealed === 'number' && !isNaN(item.stockSealed)) {
        stockSellado = Math.max(0, Math.floor(item.stockSealed));
    } else if (typeof defaultItem.stockSellado === 'number' && !isNaN(defaultItem.stockSellado)) {
        stockSellado = Math.max(0, Math.floor(defaultItem.stockSellado));
    } else if (typeof defaultItem.stockSealed === 'number' && !isNaN(defaultItem.stockSealed)) {
        stockSellado = Math.max(0, Math.floor(defaultItem.stockSealed));
    } else {
        stockSellado = 0;
    }

    const bestSeller = typeof item.bestSeller === 'boolean'
        ? item.bestSeller
        : Boolean(defaultItem.bestSeller);

    const popularSize = normalizePopularSize(
        item.popularSize !== undefined ? item.popularSize : defaultItem.popularSize
    );

    const isNew = typeof item.isNew === 'boolean'
        ? item.isNew
        : Boolean(defaultItem.isNew);

    const brand = extractBrandFromPerfume({
        ...item,
        brand: item.brand || defaultItem.brand || ''
    });

    const rawImage = item.image || defaultItem.image || null;
    const image = (typeof rawImage === 'string' && rawImage && !rawImage.startsWith('./') && !rawImage.startsWith('data:') && !rawImage.startsWith('http://') && !rawImage.startsWith('https://'))
        ? './' + rawImage.replace(/^\/+/, '')
        : rawImage;
    const genderLabel = item.genderLabel || getGenderLabelFromValue(item.gender);

    const cleaned = {
        ...item,
        brand,
        genderLabel,
        image,
        stockMl,
        stockSellado,
        bestSeller,
        popularSize,
        isNew
    };
    delete cleaned.stock5ml;
    delete cleaned.stock10ml;
    delete cleaned.stockSealed;
    delete cleaned.stock;
    return cleaned;
}

function normalizePerfumesList(list) {
    return purgeMalekaFromList(list)
        .map(normalizePerfumeRecord)
        .sort(comparePerfumesAlphabetically);
}

function getPerfumeStockMl(perfume) {
    if (!perfume) return 0;
    if (typeof perfume.stockMl === 'number' && !isNaN(perfume.stockMl)) {
        return Math.max(0, Math.floor(perfume.stockMl));
    }
    const legacy5 = Math.max(0, Math.floor(Number(perfume.stock5ml) || 0));
    const legacy10 = Math.max(0, Math.floor(Number(perfume.stock10ml) || 0));
    return (legacy5 * 5) + (legacy10 * 10);
}

function getPerfumeStockSellado(perfume) {
    if (!perfume) return 0;
    if (typeof perfume.stockSellado === 'number' && !isNaN(perfume.stockSellado)) {
        return Math.max(0, Math.floor(perfume.stockSellado));
    }
    return Math.max(0, Math.floor(Number(perfume.stockSealed) || 0));
}

// Estado público de disponibilidad para decants (sin exponer números exactos al cliente)
function getDecantStockStatus(perfume) {
    const ml = getPerfumeStockMl(perfume);
    if (ml >= 25) {
        return { code: 'available', label: 'Stock disponible', hasDecantStock: true };
    }
    if (ml > 0) {
        return { code: 'limited', label: 'Stock limitado', hasDecantStock: true };
    }
    return { code: 'out', label: 'Sin stock', hasDecantStock: false };
}

function getSealedStockStatus(perfume) {
    const units = getPerfumeStockSellado(perfume);
    if (units > 0) {
        return { inStock: true, label: 'Disponible' };
    }
    return { inStock: false, label: 'Sin stock' };
}

function getTotalStock(perfume) {
    return getPerfumeStockMl(perfume) + getPerfumeStockSellado(perfume);
}

// Resta mililitros exactos (5ml o 10ml por unidad) de stockMl y unidades de stockSellado al confirmar un pedido
function deductOrderItemsFromCatalog(orderItems, baseListOverride) {
    const baseList = normalizePerfumesList(baseListOverride || loadPerfumesCatalog());
    const map = {};
    baseList.forEach(p => { map[p.id] = p; });

    const deductions = [];

    (orderItems || []).forEach(item => {
        if (!item || !item.perfumeId) return;
        const perfume = map[item.perfumeId];
        if (!perfume) return;

        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        if (item.size === '5ml' || item.size === '10ml') {
            const mlPerUnit = item.size === '10ml' ? 10 : 5;
            const mlToSubtract = mlPerUnit * qty;
            const prevMl = getPerfumeStockMl(perfume);
            const nextMl = Math.max(0, prevMl - mlToSubtract);
            perfume.stockMl = nextMl;
            deductions.push({
                perfumeId: perfume.id,
                perfumeName: perfume.name,
                type: 'ml',
                subtracted: prevMl - nextMl,
                remaining: nextMl
            });
        } else if (item.size === 'sealed') {
            const prevUnits = getPerfumeStockSellado(perfume);
            const nextUnits = Math.max(0, prevUnits - qty);
            perfume.stockSellado = nextUnits;
            deductions.push({
                perfumeId: perfume.id,
                perfumeName: perfume.name,
                type: 'sealed',
                subtracted: prevUnits - nextUnits,
                remaining: nextUnits
            });
        }
    });

    savePerfumesCatalog(baseList);
    return { updatedList: loadPerfumesCatalog(), deductions };
}

function getDefaultPerfumeImage(perfumeId) {
    return (DEFAULT_PERFUME_MAP[perfumeId] && DEFAULT_PERFUME_MAP[perfumeId].image) || null;
}

// Catálogo vivo en memoria (RAM): nunca se lee ni se guarda en localStorage de los visitantes
let liveCatalogPerfumes = null;

function isCurrentBrowserAdmin() {
    try {
        const sessionKey = window.STORE_CONFIG && window.STORE_CONFIG.admin && window.STORE_CONFIG.admin.sessionKey;
        return Boolean(sessionKey && localStorage.getItem(sessionKey) === 'authenticated');
    } catch (e) {
        return false;
    }
}

// Limpia claves heredadas del catálogo en localStorage para que ningún visitante quede con datos viejos
function cleanupLegacyPublicCatalogStorage() {
    try {
        localStorage.removeItem(CATALOG_STORAGE_KEY);
        localStorage.removeItem(CATALOG_UPDATED_AT_KEY);
        localStorage.removeItem(LEGACY_CUSTOM_KEY);
        if (!isCurrentBrowserAdmin()) {
            localStorage.removeItem(PHOTOS_STORAGE_KEY);
        }
    } catch (e) {}
}

function rebuildDefaultPerfumeMap(list) {
    Object.keys(DEFAULT_PERFUME_MAP).forEach(key => delete DEFAULT_PERFUME_MAP[key]);
    (list || []).forEach(item => {
        if (item && item.id) {
            DEFAULT_PERFUME_MAP[item.id] = item;
        }
    });
}

// Carga el catálogo exclusivamente desde los archivos publicados (o el estado vivo en memoria)
function loadPerfumesCatalog() {
    if (Array.isArray(liveCatalogPerfumes) && liveCatalogPerfumes.length > 0) {
        return liveCatalogPerfumes.map(item => ({ ...item }));
    }
    const source = Array.isArray(window.CATALOG_PERFUMES) && window.CATALOG_PERFUMES.length > 0
        ? window.CATALOG_PERFUMES
        : defaultPerfumes;
    liveCatalogPerfumes = normalizePerfumesList([...source]);
    return liveCatalogPerfumes.map(item => ({ ...item }));
}

function savePerfumesCatalog(list) {
    const cleaned = normalizePerfumesList(list);
    liveCatalogPerfumes = cleaned;
    AppState.perfumes = cleaned;
    if (typeof window.syncStateToCloud === 'function') {
        window.syncStateToCloud();
    }
}

// Descarga siempre la versión más reciente de data/catalog.js evitando caché del navegador / Instagram WebView
async function refreshCatalogFromPublishedSource() {
    if (window.location.protocol === 'file:') {
        return { ok: false, skippedLocalFile: true };
    }

    try {
        const res = await fetch(`./data/catalog.js?v=${Date.now()}`, {
            method: 'GET',
            cache: 'no-store',
            headers: {
                'Cache-Control': 'no-cache'
            }
        });
        if (!res.ok) {
            return { ok: false, status: res.status };
        }

        const rawJs = await res.text();
        const arrayMatch = rawJs.match(/window\.CATALOG_PERFUMES\s*=\s*(\[[\s\S]*\])\s*;/);
        if (!arrayMatch) {
            return { ok: false, reason: 'invalid-format' };
        }

        const parsedList = JSON.parse(arrayMatch[1]);
        if (!Array.isArray(parsedList) || parsedList.length === 0) {
            return { ok: false, reason: 'empty-catalog' };
        }

        const tsMatch = rawJs.match(/window\.CATALOG_UPDATED_AT\s*=\s*['"]([^'"]+)['"]/);
        if (tsMatch) {
            window.CATALOG_UPDATED_AT = tsMatch[1];
        }

        window.CATALOG_PERFUMES = parsedList;
        rebuildDefaultPerfumeMap(parsedList);

        const cleaned = normalizePerfumesList(parsedList);
        liveCatalogPerfumes = cleaned;
        AppState.perfumes = cleaned;

        return { ok: true, count: cleaned.length, updatedAt: window.CATALOG_UPDATED_AT || null };
    } catch (e) {
        return { ok: false, error: e && e.message ? e.message : 'fetch-error' };
    }
}

// Vista previa temporal en memoria (RAM) para fotos recién subidas mientras Cloudflare Pages compila (~30s)
const SESSION_PHOTO_PREVIEWS = {};

function setSessionPhotoPreview(perfumeId, dataUrl) {
    if (!perfumeId) return;
    if (dataUrl) {
        SESSION_PHOTO_PREVIEWS[perfumeId] = dataUrl;
    } else {
        delete SESSION_PHOTO_PREVIEWS[perfumeId];
    }
}

function getSessionPhotoPreview(perfumeId) {
    return (perfumeId && SESSION_PHOTO_PREVIEWS[perfumeId]) || null;
}

// Gestión de fotos personalizadas subidas desde el panel administrador (solo sesión admin; visitantes usan las rutas del repo)
function getAllCustomPhotos() {
    if (!isCurrentBrowserAdmin()) {
        return EMBEDDED_STATE.photos || {};
    }
    try {
        const stored = JSON.parse(localStorage.getItem(PHOTOS_STORAGE_KEY) || '{}');
        return { ...(EMBEDDED_STATE.photos || {}), ...stored };
    } catch (e) {
        return EMBEDDED_STATE.photos || {};
    }
}

function getCustomPhoto(perfumeId) {
    const all = getAllCustomPhotos();
    return all[perfumeId] || null;
}

function saveCustomPhoto(perfumeId, dataUrl, options) {
    if (!perfumeId || !dataUrl) return false;
    setSessionPhotoPreview(perfumeId, dataUrl);
    try {
        const map = getAllCustomPhotos();
        map[perfumeId] = dataUrl;
        localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(map));
        if (typeof window.syncStateToCloud === 'function') {
            window.syncStateToCloud();
        }
        return true;
    } catch (e) {
        if (!options || !options.silent) {
            showToast('Foto guardada en memoria (demasiado pesada para localStorage); se subirá directo a GitHub.');
        }
        return false;
    }
}

function removeCustomPhoto(perfumeId) {
    if (!perfumeId) return;
    try {
        const stored = JSON.parse(localStorage.getItem(PHOTOS_STORAGE_KEY) || '{}');
        if (stored && Object.prototype.hasOwnProperty.call(stored, perfumeId)) {
            delete stored[perfumeId];
            localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(stored));
        }
    } catch (e) {}
}

// Garantiza que en data/catalog.js solo se guarden rutas relativas limpias (nunca blob: ni Base64)
function sanitizeCatalogImagePath(rawImage) {
    if (typeof rawImage !== 'string') return null;
    const trimmed = rawImage.trim();
    if (!trimmed) return null;
    if (/^(blob:|data:)/i.test(trimmed)) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    if (trimmed.startsWith('./')) return trimmed;
    return './' + trimmed.replace(/^\/+/, '');
}

// Contador real de selección de medida (5ml vs 10ml) por perfume
function getAllSelectionCounts() {
    try {
        const stored = JSON.parse(localStorage.getItem(COUNTS_STORAGE_KEY) || '{}');
        return { ...(EMBEDDED_STATE.counts || {}), ...stored };
    } catch (e) {
        return EMBEDDED_STATE.counts || {};
    }
}

function getSelectionCountsForPerfume(perfumeId) {
    const allCounts = getAllSelectionCounts();
    if (allCounts[perfumeId]) {
        return allCounts[perfumeId];
    }
    return { '5ml': 0, '10ml': 0 };
}

function recordSelection(perfumeId, size) {
    if (!perfumeId) return;
    const allCounts = getAllSelectionCounts();
    if (!allCounts[perfumeId]) {
        allCounts[perfumeId] = { '5ml': 0, '10ml': 0 };
    }
    allCounts[perfumeId][size] = (allCounts[perfumeId][size] || 0) + 1;
    try {
        localStorage.setItem(COUNTS_STORAGE_KEY, JSON.stringify(allCounts));
    } catch (e) {}
    if (typeof window.syncStateToCloud === 'function') {
        window.syncStateToCloud();
    }
    updateMostChosenBadge(perfumeId);
}

// Formatea precios en Pesos Argentinos
function formatARS(num) {
    if (!num && num !== 0) return '';
    return '$' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Construye el contenido fuente exacto de data/catalog.js (usado por descarga manual y guardado directo en GitHub)
function buildCatalogJsFileContent(listOverride, timestampOverride) {
    const catalogList = normalizePerfumesList(listOverride || loadPerfumesCatalog()).map(item => ({
        id: item.id,
        name: item.name,
        brand: item.brand,
        gender: item.gender,
        genderLabel: item.genderLabel,
        sealedPrice: item.sealedPrice ?? null,
        price10ml: item.price10ml,
        price5ml: item.price5ml,
        stockMl: getPerfumeStockMl(item),
        stockSellado: getPerfumeStockSellado(item),
        bestSeller: Boolean(item.bestSeller),
        popularSize: normalizePopularSize(item.popularSize),
        isNew: Boolean(item.isNew),
        notes: item.notes,
        bottleType: item.bottleType || 'afnan-9pm-night-out',
        image: sanitizeCatalogImagePath(item.image)
    }));

    const timestamp = timestampOverride || new Date().toISOString();
    const fileContent = `/**
 * Datos del Catálogo y Stock de Perfumes — Golden Club
 * Archivo local fuente del inventario (ordenado alfabéticamente A-Z por marca y nombre).
 * Stock unificado en mililitros (stockMl) para decants y unidades separadas (stockSellado) para botellas selladas.
 */
window.CATALOG_UPDATED_AT = '${timestamp}';

window.CATALOG_PERFUMES = ${JSON.stringify(catalogList, null, 4)};
`;

    return { fileContent, timestamp, catalogList };
}

// Genera y descarga el archivo data/catalog.js actualizado listo para reemplazar en el proyecto
function downloadUpdatedCatalogFile(listOverride) {
    const { fileContent } = buildCatalogJsFileContent(listOverride);

    const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('¡catalog.js descargado! Reemplazalo dentro de la carpeta data/ del proyecto.');
}

// Exporta un archivo index.html actualizado con todos los cambios del catálogo (incluyendo etiqueta NUEVO)
function exportUpdatedHtmlFile(listOverride) {
    const perfumesList = normalizePerfumesList(listOverride || loadPerfumesCatalog());
    savePerfumesCatalog(perfumesList);

    const currentState = {
        isExportedClientBuild: true,
        perfumes: perfumesList,
        photos: getAllCustomPhotos(),
        counts: getAllSelectionCounts(),
        demoVideo: typeof getSavedDemoVideo === 'function' ? getSavedDemoVideo() : null
    };

    const stateScriptEl = document.getElementById('embedded-catalog-state');
    if (stateScriptEl) {
        stateScriptEl.textContent = `\n        window.__EMBEDDED_STATE__ = ${JSON.stringify(currentState, null, 4)};\n    `;
    }

    // Oculta temporalmente los paneles privados antes de capturar el HTML público
    const dashboard = document.getElementById('admin-dashboard');
    const lockScreen = document.getElementById('admin-lock-screen');
    const wasDashboardOpen = dashboard && !dashboard.classList.contains('hidden');
    const wasLockOpen = lockScreen && !lockScreen.classList.contains('hidden');

    if (dashboard) dashboard.classList.add('hidden');
    if (lockScreen) lockScreen.classList.add('hidden');
    renderCatalog();

    const fullHtml = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;

    // Restaura el estado visual previo del panel privado
    if (wasDashboardOpen && dashboard) dashboard.classList.remove('hidden');
    if (wasLockOpen && lockScreen) lockScreen.classList.remove('hidden');

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('¡Archivo index.html descargado con todos tus cambios guardados!');
}

// Exporta e importa respaldos del catálogo en JSON
function exportBackupJson() {
    const backup = {
        perfumes: loadPerfumesCatalog(),
        photos: getAllCustomPhotos(),
        counts: getAllSelectionCounts(),
        exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'golden-club-respaldo.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('¡Respaldo JSON descargado!');
}

function importBackupJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const data = JSON.parse(e.target.result);
            if (Array.isArray(data.perfumes)) {
                savePerfumesCatalog(data.perfumes);
            }
            if (data.photos) {
                localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(data.photos));
            }
            if (data.counts) {
                localStorage.setItem(COUNTS_STORAGE_KEY, JSON.stringify(data.counts));
            }
            renderCatalog();
            if (typeof refreshAdminDraftFromStorage === 'function') {
                refreshAdminDraftFromStorage();
            }
            if (typeof syncAdminCatalogToSource === 'function' && typeof isGitHubSyncConfigured === 'function' && isGitHubSyncConfigured()) {
                syncAdminCatalogToSource('restaurar respaldo JSON', '¡Respaldo restaurado con éxito!');
            } else {
                showToast('¡Respaldo restaurado con éxito!');
            }
        } catch (err) {
            showToast('Archivo de respaldo inválido.');
        }
    };
    reader.readAsText(file);
}
