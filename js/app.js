/**
 * Punto de entrada de la aplicación Golden Club.
 * Inicializa datos del catálogo, vista cliente y accesos ocultos al panel privado.
 */
window.addEventListener('DOMContentLoaded', () => {
    // Limpieza de posibles registros heredados
    try {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_CUSTOM_KEY) || '[]');
        localStorage.setItem(LEGACY_CUSTOM_KEY, JSON.stringify(purgeMalekaFromList(legacy)));
    } catch (e) {}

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
});

window.addEventListener('hashchange', checkAdminRoute);
window.addEventListener('popstate', checkAdminRoute);
