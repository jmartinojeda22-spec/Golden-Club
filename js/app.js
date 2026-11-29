/**
 * Punto de entrada de la aplicación Golden Club.
 * - Elimina cualquier resto heredado de catálogo en localStorage de visitantes.
 * - Descarga siempre data/catalog.js fresco (cache-busting + no-store) y sincroniza precios/stock del carrito.
 */
async function syncStorefrontWithFreshCatalog() {
    if (typeof refreshCatalogFromPublishedSource !== 'function') return;

    const result = await refreshCatalogFromPublishedSource();
    if (!result || !result.ok) return;

    renderCatalog();
    updateMostChosenBadge();

    if (typeof resyncCartAfterCatalogRefresh === 'function') {
        resyncCartAfterCatalogRefresh();
    }

    // Si el modal de producto está abierto, actualiza precios y stock en vivo
    const productModal = document.getElementById('product-modal');
    if (productModal && !productModal.classList.contains('hidden') && AppState.currentPerfume) {
        const updatedPerfume = AppState.perfumes.find(p => p.id === AppState.currentPerfume.id);
        if (updatedPerfume) {
            AppState.currentPerfume = updatedPerfume;
            if (typeof updateModalPricingAndActions === 'function') {
                updateModalPricingAndActions();
            }
        }
    }

    // Si el panel admin está abierto sin cambios sin guardar, actualiza su borrador
    const adminDash = document.getElementById('admin-dashboard');
    if (adminDash && !adminDash.classList.contains('hidden') && typeof refreshAdminDraftFromStorage === 'function') {
        if (typeof adminHasUnsavedChanges === 'undefined' || !adminHasUnsavedChanges) {
            refreshAdminDraftFromStorage();
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    if (typeof cleanupLegacyPublicCatalogStorage === 'function') {
        cleanupLegacyPublicCatalogStorage();
    }

    AppState.perfumes = loadPerfumesCatalog();
    renderCatalog();
    updateMostChosenBadge();
    if (typeof initDemoVideo === 'function') {
        initDemoVideo();
    }
    if (typeof initCart === 'function') {
        initCart();
    }

    // Configura los accesos privados ocultos (5 toques en footer y ruta /admin o #admin)
    setupSecretFooterTrigger();
    checkAdminRoute();

    // Fuerza la carga más reciente de data/catalog.js desde el servidor (evita caché del navegador e Instagram)
    syncStorefrontWithFreshCatalog();
});

// Al volver a la página desde bfcache (Safari / visor interno de Instagram), revalida catálogo y carrito
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        syncStorefrontWithFreshCatalog();
    }
});

window.addEventListener('hashchange', checkAdminRoute);
window.addEventListener('popstate', checkAdminRoute);
