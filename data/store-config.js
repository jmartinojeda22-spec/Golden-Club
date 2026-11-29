/**
 * Configuración global de Golden Club
 * Centraliza datos de contacto, pagos, redes sociales, acceso privado y claves de almacenamiento.
 */
window.STORE_CONFIG = {
    waPhone: '5493735580257',
    mpAlias: 'goldenclubmp',
    igProfileUrl: 'https://www.instagram.com/golden.club.va/',
    tiktokProfileUrl: 'https://www.tiktok.com/@goldenclub.va',
    defaultDemoVideo: './assets/videos/demo-extraccion.mp4',
    admin: {
        // Clave de acceso al entorno privado de administración (cambiala aquí cuando quieras)
        password: 'lajema',
        sessionKey: 'golden_club_admin_session_v2',
        // Almacenamiento estrictamente privado y local para costos y ganancias (nunca se publica en catalog.js)
        costsStorageKey: 'golden_club_private_costs_v1'
    },
    github: {
        // Repositorio fuente del catálogo (el token NUNCA se guarda en el código, solo en el navegador del admin)
        owner: 'jmartinojeda22-spec',
        repo: 'Golden-Club',
        branch: 'main',
        catalogPath: 'data/catalog.js',
        imagesDir: 'assets/images/perfumes',
        tokenStorageKey: 'golden_club_github_token_v1',
        uploadedPhotosKey: 'golden_club_github_uploaded_photos_v1'
    },
    storageKeys: {
        catalog: 'golden_club_full_catalog_v3',
        catalogUpdatedAt: 'golden_club_catalog_updated_at_v1',
        legacyCustom: 'golden_club_custom_perfumes',
        photos: 'golden_club_custom_photos',
        counts: 'golden_club_counts_v2',
        demoVideo: 'golden_club_demo_video_v1',
        cart: 'golden_club_cart_v1',
        cartDelivery: 'golden_club_cart_delivery_v1'
    }
};
