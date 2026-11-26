/**
 * Componente de demostración de extracción con jeringa y reproductor de video vertical 9:16.
 * Video permanente por defecto: ./assets/videos/demo-extraccion.mp4 (definido en data/store-config.js).
 * La carga, reemplazo o eliminación del video está restringida exclusivamente al Modo Administrador.
 */
let simInterval = null;
let currentDemoVideoDataUrl = null;
let demoVideoExplicitlyRemoved = false;

const DEMO_VIDEO_REMOVED_SENTINEL = '__removed__';

function getDemoVideoStorageKey() {
    return (window.STORE_CONFIG && window.STORE_CONFIG.storageKeys && window.STORE_CONFIG.storageKeys.demoVideo)
        || 'golden_club_demo_video_v1';
}

function getDefaultDemoVideo() {
    return (window.STORE_CONFIG && window.STORE_CONFIG.defaultDemoVideo) || null;
}

function getSavedDemoVideo() {
    if (demoVideoExplicitlyRemoved) return null;
    if (currentDemoVideoDataUrl) return currentDemoVideoDataUrl;

    try {
        const stored = localStorage.getItem(getDemoVideoStorageKey());
        if (stored === DEMO_VIDEO_REMOVED_SENTINEL) {
            demoVideoExplicitlyRemoved = true;
            return null;
        }
        if (stored) {
            currentDemoVideoDataUrl = stored;
            return stored;
        }
    } catch (e) {}

    if (window.__EMBEDDED_STATE__ && typeof window.__EMBEDDED_STATE__.demoVideo === 'string' && window.__EMBEDDED_STATE__.demoVideo) {
        currentDemoVideoDataUrl = window.__EMBEDDED_STATE__.demoVideo;
        return currentDemoVideoDataUrl;
    }

    return getDefaultDemoVideo();
}

function updateAdminVideoStatusUI() {
    const statusEl = document.getElementById('admin-video-status');
    const removeBtn = document.getElementById('btn-remove-demo-video');
    const hasVideo = Boolean(getSavedDemoVideo());

    if (statusEl) {
        statusEl.textContent = hasVideo
            ? '✓ Video vertical cargado y visible en la tienda'
            : 'Sin video cargado (mostrando simulación)';
        statusEl.className = hasVideo
            ? 'text-[11px] font-heading font-semibold text-emerald-400'
            : 'text-[11px] font-heading text-gray-400';
    }

    if (removeBtn) {
        removeBtn.classList.toggle('hidden', !hasVideo);
    }
}

function applyDemoVideoToPlayer(videoSrc, autoPlay) {
    const player = document.getElementById('custom-video-player');
    const ui = document.getElementById('video-placeholder-ui');
    if (!player || !ui) return;

    if (videoSrc) {
        if (simInterval) {
            clearInterval(simInterval);
            simInterval = null;
        }
        ui.classList.add('hidden');
        if (player.getAttribute('src') !== videoSrc) {
            player.src = videoSrc;
        }
        player.classList.remove('hidden');
        if (autoPlay) {
            player.play().catch(() => {});
        }
    } else {
        player.pause();
        player.removeAttribute('src');
        player.load();
        player.classList.add('hidden');
        ui.classList.remove('hidden');
    }

    updateAdminVideoStatusUI();
}

function initDemoVideo() {
    const saved = getSavedDemoVideo();
    applyDemoVideoToPlayer(saved, false);
}

function playExtractionSimulation() {
    const stepsBar = document.getElementById('sim-steps-bar');
    const stepText = document.getElementById('sim-step-text');
    const progress = document.getElementById('sim-progress');
    const playIcon = document.getElementById('sim-play-icon');
    const statusTitle = document.getElementById('sim-status-title');

    if (simInterval) clearInterval(simInterval);

    stepsBar.classList.remove('hidden');
    playIcon.className = 'fa-solid fa-rotate-right text-xl';
    statusTitle.textContent = 'Demostración de Envasado en Vidrio';

    const steps = [
        { pct: '33%', text: 'Paso 1: Extracción hermética con jeringa (el líquido no se oxida).' },
        { pct: '66%', text: 'Paso 2: Trasvase directo a frasco 100% de vidrio.' },
        { pct: '100%', text: 'Paso 3: Sellado de máxima fijación y proyección intacta.' }
    ];

    let index = 0;
    stepText.textContent = steps[0].text;
    progress.style.width = steps[0].pct;

    simInterval = setInterval(() => {
        index++;
        if (index < steps.length) {
            stepText.textContent = steps[index].text;
            progress.style.width = steps[index].pct;
        } else {
            clearInterval(simInterval);
            statusTitle.textContent = '¡100% Original y Garantizado!';
        }
    }, 2000);
}

// Solo accesible desde el Panel Privado de Administración
function loadUserVideo(event) {
    if (typeof isAdminAuthenticated === 'function' && !isAdminAuthenticated()) {
        showToast('Solo el administrador puede cambiar el video.');
        return;
    }

    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        const dataUrl = e.target.result;
        demoVideoExplicitlyRemoved = false;
        currentDemoVideoDataUrl = dataUrl;

        let savedInLocalStorage = false;
        try {
            localStorage.setItem(getDemoVideoStorageKey(), dataUrl);
            savedInLocalStorage = true;
        } catch (err) {
            savedInLocalStorage = false;
        }

        applyDemoVideoToPlayer(dataUrl, false);
        event.target.value = '';

        if (savedInLocalStorage) {
            showToast('¡Video guardado y visible en la tienda!');
        } else {
            showToast('Video cargado. Por su peso usá "Guardar y Descargar Web (.html)" para fijarlo.');
        }
    };
    reader.readAsDataURL(file);
}

function removeDemoVideo() {
    if (typeof isAdminAuthenticated === 'function' && !isAdminAuthenticated()) {
        return;
    }

    demoVideoExplicitlyRemoved = true;
    currentDemoVideoDataUrl = null;
    try {
        localStorage.setItem(getDemoVideoStorageKey(), DEMO_VIDEO_REMOVED_SENTINEL);
    } catch (e) {}

    if (window.__EMBEDDED_STATE__ && window.__EMBEDDED_STATE__.demoVideo) {
        window.__EMBEDDED_STATE__.demoVideo = null;
    }

    applyDemoVideoToPlayer(null, false);
    showToast('Video quitado. Se restauró la simulación interactiva.');
}
