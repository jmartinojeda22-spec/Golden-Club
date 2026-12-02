/**
 * Entorno Visual Privado de Administración — Golden Club
 * Acceso oculto por URL (/admin o #admin) o 5 toques consecutivos en el footer.
 * Protegido por contraseña con sesión recordada en el navegador hasta cerrar sesión.
 */
const ADMIN_CONFIG = window.STORE_CONFIG.admin || {
    password: 'lajema',
    sessionKey: 'golden_club_admin_session_v2'
};

let adminDraftPerfumes = [];
let adminSearchQuery = '';
let adminHasUnsavedChanges = false;
let activeAdminTab = 'catalog';
let footerSecretTapCount = 0;
let footerSecretTapTimer = null;

function switchAdminTab(tab) {
    activeAdminTab = tab === 'costs' ? 'costs' : 'catalog';

    const catalogPane = document.getElementById('admin-tab-catalog');
    const costsPane = document.getElementById('admin-tab-costs');
    const catalogBtn = document.getElementById('admin-nav-catalog');
    const costsBtn = document.getElementById('admin-nav-costs');

    if (catalogPane) catalogPane.classList.toggle('hidden', activeAdminTab !== 'catalog');
    if (costsPane) costsPane.classList.toggle('hidden', activeAdminTab !== 'costs');

    const activeCls = 'px-4 py-2 rounded-xl font-heading font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 transition-all border bg-gold text-obsidian border-gold shadow-sm';
    const inactiveCls = 'px-4 py-2 rounded-xl font-heading font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all border bg-white/5 text-gray-300 border-white/15 hover:border-gold/50 hover:text-gold';

    if (catalogBtn) catalogBtn.className = activeAdminTab === 'catalog' ? activeCls : inactiveCls;
    if (costsBtn) costsBtn.className = activeAdminTab === 'costs' ? activeCls : inactiveCls;

    if (activeAdminTab === 'costs' && typeof renderAdminCostsView === 'function') {
        renderAdminCostsView();
    }
}

// --- Autenticación y Sesión ---
function isAdminAuthenticated() {
    try {
        return localStorage.getItem(ADMIN_CONFIG.sessionKey) === 'authenticated';
    } catch (e) {
        return false;
    }
}

function setAdminAuthenticated(status) {
    try {
        if (status) {
            localStorage.setItem(ADMIN_CONFIG.sessionKey, 'authenticated');
        } else {
            localStorage.removeItem(ADMIN_CONFIG.sessionKey);
        }
    } catch (e) {}
}

// --- Detección de Acceso Oculto (URL /admin, #admin y 5 toques en Footer) ---
function isAdminUrlActive() {
    const hash = (window.location.hash || '').toLowerCase();
    const path = (window.location.pathname || '').replace(/\/+$/, '').toLowerCase();
    return hash === '#admin' || path.endsWith('/admin');
}

function checkAdminRoute() {
    if (isAdminUrlActive()) {
        openAdminOverlay();
    }
}

function setupSecretFooterTrigger() {
    const targets = [
        document.getElementById('footer-brand-trigger'),
        document.getElementById('footer-copyright-trigger')
    ].filter(Boolean);

    targets.forEach(el => {
        el.addEventListener('click', () => {
            footerSecretTapCount += 1;
            if (footerSecretTapTimer) clearTimeout(footerSecretTapTimer);

            if (footerSecretTapCount >= 5) {
                footerSecretTapCount = 0;
                openAdminOverlay();
                return;
            }

            footerSecretTapTimer = setTimeout(() => {
                footerSecretTapCount = 0;
            }, 3000);
        });
    });
}

// --- Apertura / Cierre de Pantallas Privadas ---
function openAdminOverlay() {
    const lockScreen = document.getElementById('admin-lock-screen');
    const dashboard = document.getElementById('admin-dashboard');
    if (!lockScreen || !dashboard) return;

    document.body.style.overflow = 'hidden';

    if (isAdminAuthenticated()) {
        lockScreen.classList.add('hidden');
        dashboard.classList.remove('hidden');
        refreshAdminDraftFromStorage();
        if (typeof refreshPrivateCostsState === 'function') {
            refreshPrivateCostsState();
        }
        if (typeof updateAdminVideoStatusUI === 'function') {
            updateAdminVideoStatusUI();
        }
        if (typeof updateGitHubSyncStatusUI === 'function') {
            updateGitHubSyncStatusUI();
        }
        switchAdminTab(activeAdminTab);
        const searchInput = document.getElementById('admin-search-input');
        if (searchInput) searchInput.value = adminSearchQuery;
    } else {
        dashboard.classList.add('hidden');
        lockScreen.classList.remove('hidden');
        const pwdInput = document.getElementById('admin-password-input');
        const errMsg = document.getElementById('admin-login-error');
        if (errMsg) errMsg.classList.add('hidden');
        if (pwdInput) {
            pwdInput.value = '';
            pwdInput.type = 'password';
            setTimeout(() => pwdInput.focus(), 60);
        }
        const eyeIcon = document.getElementById('admin-password-eye');
        if (eyeIcon) eyeIcon.className = 'fa-regular fa-eye text-sm';
    }
}

function closeAdminOverlay() {
    const lockScreen = document.getElementById('admin-lock-screen');
    const dashboard = document.getElementById('admin-dashboard');
    if (lockScreen) lockScreen.classList.add('hidden');
    if (dashboard) dashboard.classList.add('hidden');

    document.body.style.overflow = '';

    // Limpia #admin o /admin de la URL para que recargar vuelva a la tienda normal
    try {
        if ((window.location.hash || '').toLowerCase() === '#admin') {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        } else if ((window.location.pathname || '').replace(/\/+$/, '').toLowerCase().endsWith('/admin')) {
            const cleanPath = window.location.pathname.replace(/\/admin\/?$/i, '/') || '/';
            history.replaceState(null, '', cleanPath + window.location.search);
        }
    } catch (e) {}

    renderCatalog();
}

function handleAdminLogin(event) {
    event.preventDefault();
    const pwdInput = document.getElementById('admin-password-input');
    const errMsg = document.getElementById('admin-login-error');
    if (!pwdInput) return;

    const entered = pwdInput.value.trim();
    if (entered === ADMIN_CONFIG.password) {
        setAdminAuthenticated(true);
        if (errMsg) errMsg.classList.add('hidden');
        openAdminOverlay();
        showToast('Acceso concedido al Panel Privado.');
    } else {
        if (errMsg) errMsg.classList.remove('hidden');
        pwdInput.select();
    }
}

function toggleAdminPasswordVisibility() {
    const pwdInput = document.getElementById('admin-password-input');
    const eyeIcon = document.getElementById('admin-password-eye');
    if (!pwdInput || !eyeIcon) return;

    if (pwdInput.type === 'password') {
        pwdInput.type = 'text';
        eyeIcon.className = 'fa-regular fa-eye-slash text-sm';
    } else {
        pwdInput.type = 'password';
        eyeIcon.className = 'fa-regular fa-eye text-sm';
    }
}

function logoutAdmin() {
    setAdminAuthenticated(false);
    adminHasUnsavedChanges = false;
    activeAdminTab = 'catalog';
    closeAdminOverlay();
    showToast('Sesión de administrador cerrada.');
}

// --- Gestión de Borrador y Render del Panel de Stock ---
function refreshAdminDraftFromStorage() {
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    if (typeof renderAdminCostsView === 'function') {
        renderAdminCostsView();
    }
}

function updateUnsavedChangesUI() {
    const badge = document.getElementById('admin-unsaved-badge');
    const saveFeedback = document.getElementById('admin-save-confirmation');
    if (badge) {
        badge.classList.toggle('hidden', !adminHasUnsavedChanges);
    }
    if (adminHasUnsavedChanges && saveFeedback) {
        saveFeedback.classList.add('hidden');
    }
}

function markAdminUnsaved() {
    adminHasUnsavedChanges = true;
    updateUnsavedChangesUI();
}

function updateAdminSummaryStats() {
    const statsEl = document.getElementById('admin-summary-stats');
    if (!statsEl) return;
    const total = adminDraftPerfumes.length;
    const bestCount = adminDraftPerfumes.filter(p => p.bestSeller).length;
    const totalMl = adminDraftPerfumes.reduce((sum, p) => sum + getPerfumeStockMl(p), 0);
    statsEl.textContent = `${total} perfumes · ${totalMl} ml totales en stock · ${bestCount} más vendidos`;
}

function filterAdminPerfumes(query) {
    adminSearchQuery = (query || '').trim();
    const clearBtn = document.getElementById('admin-search-clear');
    if (clearBtn) {
        clearBtn.classList.toggle('hidden', adminSearchQuery.length === 0);
    }
    renderAdminDashboardList();
}

function clearAdminSearch() {
    const input = document.getElementById('admin-search-input');
    if (input) input.value = '';
    filterAdminPerfumes('');
    if (input) input.focus();
}

function getAdminMlBadgeInfo(ml) {
    if (ml >= 25) {
        return {
            label: 'Cliente ve: Stock disponible',
            cls: 'px-2 py-0.5 rounded-full text-[10px] font-heading font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
        };
    }
    if (ml > 0) {
        return {
            label: 'Cliente ve: Stock limitado',
            cls: 'px-2 py-0.5 rounded-full text-[10px] font-heading font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40'
        };
    }
    return {
        label: 'Cliente ve: Sin stock',
        cls: 'px-2 py-0.5 rounded-full text-[10px] font-heading font-bold bg-red-500/15 text-red-300 border border-red-400/30'
    };
}

function getAdminMlEquivText(ml) {
    const safeMl = Math.max(0, Math.floor(Number(ml) || 0));
    return `Hasta ${Math.floor(safeMl / 10)} decants de 10 ml o ${Math.floor(safeMl / 5)} de 5 ml`;
}

function renderStockMlControlHtml(perfume) {
    const safeMl = getPerfumeStockMl(perfume);
    const badgeInfo = getAdminMlBadgeInfo(safeMl);
    return `
        <div class="lg:col-span-8 bg-[#0B0604] border border-gold/25 rounded-xl p-3 flex flex-col justify-between gap-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[10px] font-heading font-bold uppercase tracking-wider text-gold flex items-center gap-1.5">
                    <i class="fa-solid fa-flask text-[10px]"></i>
                    <span>Stock Decants (Mililitros)</span>
                </span>
                <span id="admin-ml-status-${perfume.id}" class="${badgeInfo.cls}">${badgeInfo.label}</span>
            </div>

            <div class="flex items-center justify-between gap-1.5">
                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockMl', -10)"
                        class="px-2.5 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-xs flex items-center justify-center transition-colors shrink-0">
                    -10ml
                </button>
                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockMl', -5)"
                        class="px-2.5 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-xs flex items-center justify-center transition-colors shrink-0">
                    -5ml
                </button>

                <div class="relative flex-1 min-w-[78px]">
                    <input type="number"
                           min="0"
                           step="1"
                           inputmode="numeric"
                           id="admin-input-${perfume.id}-stockMl"
                           value="${safeMl}"
                           oninput="setAdminDraftStock('${perfume.id}', 'stockMl', this.value)"
                           class="w-full bg-obsidian text-white text-center font-heading font-extrabold text-sm py-1.5 pl-2 pr-7 rounded-lg border border-white/20 focus:border-gold focus:outline-none">
                    <span class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-heading font-bold text-gray-400 pointer-events-none">ml</span>
                </div>

                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockMl', 5)"
                        class="px-2.5 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-xs flex items-center justify-center transition-colors shrink-0">
                    +5ml
                </button>
                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockMl', 10)"
                        class="px-2.5 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-xs flex items-center justify-center transition-colors shrink-0">
                    +10ml
                </button>
            </div>

            <span id="admin-ml-equiv-${perfume.id}" class="text-[10px] text-gray-400 font-heading text-center">${getAdminMlEquivText(safeMl)}</span>
        </div>
    `;
}

function renderStockSelladoControlHtml(perfume) {
    const safeVal = getPerfumeStockSellado(perfume);
    return `
        <div class="lg:col-span-4 bg-[#0B0604] border border-gold/20 rounded-xl p-3 flex flex-col justify-between gap-2.5">
            <span class="text-[10px] font-heading font-bold uppercase tracking-wider text-gray-300 text-center">Botella Sellada (unid.)</span>
            <div class="flex items-center justify-between gap-1.5">
                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockSellado', -1)"
                        aria-label="Restar botella sellada"
                        class="w-9 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-sm flex items-center justify-center transition-colors shrink-0">
                    -
                </button>
                <input type="number"
                       min="0"
                       step="1"
                       inputmode="numeric"
                       id="admin-input-${perfume.id}-stockSellado"
                       value="${safeVal}"
                       oninput="setAdminDraftStock('${perfume.id}', 'stockSellado', this.value)"
                       class="w-full min-w-[52px] bg-obsidian text-white text-center font-heading font-extrabold text-sm py-1.5 px-1 rounded-lg border border-white/15 focus:border-gold focus:outline-none">
                <button type="button"
                        onclick="adjustAdminDraftStock('${perfume.id}', 'stockSellado', 1)"
                        aria-label="Sumar botella sellada"
                        class="w-9 h-9 rounded-lg bg-white/5 hover:bg-gold hover:text-obsidian border border-gold/30 text-gold font-heading font-extrabold text-sm flex items-center justify-center transition-colors shrink-0">
                    +
                </button>
            </div>
            <span class="text-[10px] text-gray-500 font-heading text-center">Stock separado de decants</span>
        </div>
    `;
}

function renderAdminDashboardList() {
    const container = document.getElementById('admin-perfume-list');
    if (!container) return;

    updateAdminSummaryStats();

    const q = adminSearchQuery.toLowerCase();
    const visibleList = q
        ? adminDraftPerfumes.filter(p =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q) ||
            (p.genderLabel || '').toLowerCase().includes(q)
        )
        : adminDraftPerfumes;

    if (visibleList.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-6 rounded-2xl bg-[#140C08] border border-gold/20 space-y-2">
                <i class="fa-solid fa-magnifying-glass text-gold text-xl"></i>
                <p class="font-heading font-semibold text-sm text-gray-300">No se encontraron perfumes para "${adminSearchQuery}".</p>
                <button type="button" onclick="clearAdminSearch()" class="mt-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-gold hover:text-obsidian text-xs font-heading font-bold uppercase tracking-wider transition-colors">
                    Limpiar búsqueda
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = visibleList.map(perfume => {
        const starActiveClasses = perfume.bestSeller
            ? 'bg-gold text-obsidian border-gold shadow-gold-glow'
            : 'bg-white/5 text-gray-300 border-white/15 hover:border-gold/60 hover:text-gold';
        const starIcon = perfume.bestSeller ? 'fa-solid fa-star' : 'fa-regular fa-star';
        const starLabel = perfume.bestSeller ? 'Más vendido' : 'Marcar destacado';

        const newBtnClasses = perfume.isNew
            ? 'bg-red-600 text-white border-red-500 shadow-sm'
            : 'bg-white/5 text-gray-300 border-white/15 hover:border-red-500/60 hover:text-red-400';

        return `
            <div class="bg-[#140C08] border border-gold/25 hover:border-gold/50 rounded-2xl p-4 sm:p-5 transition-colors space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <!-- Miniatura + Nombre y Género -->
                    <div class="flex items-center gap-3.5 min-w-0">
                        <div class="w-16 h-16 rounded-xl bg-white p-1.5 flex items-center justify-center overflow-hidden shrink-0 border border-gold/30">
                            ${renderProductVisual(perfume)}
                        </div>
                        <div class="min-w-0 space-y-1">
                            <div class="flex items-center gap-2 flex-wrap">
                                ${perfume.isNew ? '<span class="px-1.5 py-0.5 rounded bg-red-600 text-white font-heading font-extrabold text-[9px] uppercase tracking-wider leading-none">NUEVO</span>' : ''}
                                <span class="text-[10px] font-heading font-bold uppercase tracking-widest text-gold">${perfume.brand}</span>
                                <span class="text-[10px] font-heading font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-gray-200 border border-white/10">
                                    ${perfume.genderLabel}
                                </span>
                            </div>
                            <h3 class="font-heading font-extrabold text-base sm:text-lg text-white leading-tight truncate">${perfume.name}</h3>
                            <p class="text-[11px] text-gray-400">
                                5ml: <strong class="text-gray-200">${formatARS(perfume.price5ml)}</strong> ·
                                10ml: <strong class="text-gray-200">${formatARS(perfume.price10ml)}</strong>
                                ${perfume.sealedPrice ? ` · Sellado: <strong class="text-gray-200">${formatARS(perfume.sealedPrice)}</strong>` : ''}
                            </p>
                        </div>
                    </div>

                    <!-- Botón rápido NUEVO + Estrella Más Vendido + Acciones Secundarias -->
                    <div class="flex items-center flex-wrap justify-between sm:justify-end gap-2 shrink-0">
                        <button type="button"
                                onclick="toggleAdminIsNew('${perfume.id}')"
                                class="px-3 py-2 rounded-xl border font-heading font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all ${newBtnClasses}"
                                title="Activar o desactivar etiqueta NUEVO">
                            <i class="fa-solid fa-tag text-[11px]"></i>
                            <span>NUEVO</span>
                        </button>

                        <button type="button"
                                onclick="toggleAdminBestSeller('${perfume.id}')"
                                class="px-3.5 py-2 rounded-xl border font-heading font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all ${starActiveClasses}"
                                title="Marcar o desmarcar como Más vendido">
                            <i class="${starIcon} text-xs"></i>
                            <span>${starLabel}</span>
                        </button>

                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="triggerPhotoUpload('${perfume.id}')"
                                    class="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-gold flex items-center justify-center transition-colors"
                                    title="Cambiar foto">
                                <i class="fa-solid fa-camera text-xs"></i>
                            </button>
                            <button type="button" onclick="openEditPerfumeModal('${perfume.id}')"
                                    class="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-gold flex items-center justify-center transition-colors"
                                    title="Editar datos y precios">
                                <i class="fa-solid fa-pen text-xs"></i>
                            </button>
                            <button type="button" onclick="deletePerfumeFromCatalog('${perfume.id}')"
                                    class="w-9 h-9 rounded-xl bg-red-500/10 hover:bg-red-600 border border-red-500/30 text-red-400 hover:text-white flex items-center justify-center transition-colors"
                                    title="Eliminar perfume">
                                <i class="fa-solid fa-trash-can text-xs"></i>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Control Unificado de Mililitros (stockMl) + Botella Sellada (stockSellado) -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-white/10">
                    ${renderStockMlControlHtml(perfume)}
                    ${renderStockSelladoControlHtml(perfume)}
                </div>

                <!-- Selector de Tamaño Más Vendido (solo visual en tarjeta, no altera orden de Más vendidos) -->
                <div class="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label for="admin-popular-size-${perfume.id}" class="text-[11px] font-heading font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <i class="fa-solid fa-award text-gold text-xs"></i>
                        <span>Decant más elegido (etiqueta en tarjeta):</span>
                    </label>
                    <div class="relative w-full sm:w-56">
                        <select id="admin-popular-size-${perfume.id}"
                                onchange="setAdminPopularSize('${perfume.id}', this.value)"
                                class="w-full appearance-none bg-[#0B0604] border ${perfume.popularSize && perfume.popularSize !== 'none' ? 'border-gold text-gold' : 'border-gold/25 text-white'} focus:border-gold focus:outline-none rounded-xl pl-3.5 pr-9 py-2 text-xs font-heading font-semibold cursor-pointer transition-colors">
                            <option value="none" ${(!perfume.popularSize || perfume.popularSize === 'none') ? 'selected' : ''}>Ninguno</option>
                            <option value="5ml" ${perfume.popularSize === '5ml' ? 'selected' : ''}>Más vendido: 5 ml</option>
                            <option value="10ml" ${perfume.popularSize === '10ml' ? 'selected' : ''}>Más vendido: 10 ml</option>
                        </select>
                        <i class="fa-solid fa-chevron-down text-[10px] text-gold pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"></i>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function updateAdminCardLiveMlIndicators(perfume) {
    if (!perfume) return;
    const ml = getPerfumeStockMl(perfume);
    const badgeEl = document.getElementById(`admin-ml-status-${perfume.id}`);
    const equivEl = document.getElementById(`admin-ml-equiv-${perfume.id}`);
    if (badgeEl) {
        const info = getAdminMlBadgeInfo(ml);
        badgeEl.textContent = info.label;
        badgeEl.className = info.cls;
    }
    if (equivEl) {
        equivEl.textContent = getAdminMlEquivText(ml);
    }
    updateAdminSummaryStats();
}

function adjustAdminDraftStock(perfumeId, field, delta) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    const currentVal = field === 'stockMl' ? getPerfumeStockMl(target) : getPerfumeStockSellado(target);
    const nextVal = Math.max(0, currentVal + delta);
    target[field] = nextVal;

    const inputEl = document.getElementById(`admin-input-${perfumeId}-${field}`);
    if (inputEl) inputEl.value = nextVal;

    if (field === 'stockMl') {
        updateAdminCardLiveMlIndicators(target);
    }
    markAdminUnsaved();
}

function setAdminDraftStock(perfumeId, field, rawValue) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    const parsed = parseInt(rawValue, 10);
    const nextVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
    target[field] = nextVal;

    if (field === 'stockMl') {
        updateAdminCardLiveMlIndicators(target);
    }
    markAdminUnsaved();
}

function setAdminPopularSize(perfumeId, value) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    target.popularSize = normalizePopularSize(value);

    const selectEl = document.getElementById(`admin-popular-size-${perfumeId}`);
    if (selectEl) {
        if (target.popularSize !== 'none') {
            selectEl.classList.remove('border-gold/25', 'text-white');
            selectEl.classList.add('border-gold', 'text-gold');
        } else {
            selectEl.classList.remove('border-gold', 'text-gold');
            selectEl.classList.add('border-gold/25', 'text-white');
        }
    }

    markAdminUnsaved();
}

function toggleAdminBestSeller(perfumeId) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    target.bestSeller = !target.bestSeller;
    markAdminUnsaved();
    renderAdminDashboardList();
}

function setAdminSaveBanner(kind, messageHtml, autoHideMs) {
    const banner = document.getElementById('admin-save-confirmation');
    const iconEl = document.getElementById('admin-save-confirmation-icon');
    const textEl = document.getElementById('admin-save-confirmation-text');
    if (!banner || !textEl) return;

    if (banner._hideTimer) {
        clearTimeout(banner._hideTimer);
        banner._hideTimer = null;
    }

    if (kind === 'success') {
        banner.className = 'p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-heading font-semibold flex items-center gap-2.5';
        if (iconEl) iconEl.className = 'fa-solid fa-circle-check text-emerald-400 shrink-0';
    } else if (kind === 'busy') {
        banner.className = 'p-3 rounded-xl bg-gold/15 border border-gold/40 text-gold text-xs font-heading font-semibold flex items-center gap-2.5';
        if (iconEl) iconEl.className = 'fa-solid fa-spinner fa-spin text-gold shrink-0';
    } else if (kind === 'error') {
        banner.className = 'p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-300 text-xs font-heading font-semibold flex items-center gap-2.5';
        if (iconEl) iconEl.className = 'fa-solid fa-triangle-exclamation text-red-400 shrink-0';
    } else {
        banner.className = 'p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-heading font-semibold flex items-center gap-2.5';
        if (iconEl) iconEl.className = 'fa-solid fa-circle-info text-amber-400 shrink-0';
    }

    textEl.innerHTML = messageHtml;
    banner.classList.remove('hidden');

    if (autoHideMs && autoHideMs > 0) {
        banner._hideTimer = setTimeout(() => {
            banner.classList.add('hidden');
        }, autoHideMs);
    }
}

function setAdminSaveButtonLoading(isLoading, customLabel) {
    const btn = document.getElementById('btn-admin-save-changes');
    const icon = document.getElementById('btn-admin-save-icon');
    const label = document.getElementById('btn-admin-save-label');
    if (btn) {
        btn.disabled = isLoading;
        btn.classList.toggle('opacity-70', isLoading);
        btn.classList.toggle('cursor-wait', isLoading);
    }
    if (icon) {
        icon.className = isLoading ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-floppy-disk';
    }
    if (label) {
        label.textContent = isLoading ? (customLabel || 'Guardando en GitHub...') : 'Guardar cambios';
    }
}

async function syncAdminCatalogToSource(reason, localFallbackToast, options) {
    const opts = options || {};
    if (opts.pendingPhoto && opts.pendingPhoto.perfumeId && opts.pendingPhoto.source && typeof queuePendingPhotoForGitHub === 'function') {
        queuePendingPhotoForGitHub(opts.pendingPhoto.perfumeId, opts.pendingPhoto.source);
    }

    if (typeof publishCatalogToGitHub !== 'function' || typeof isGitHubSyncConfigured !== 'function' || !isGitHubSyncConfigured()) {
        setAdminSaveBanner(
            'warning',
            'Cambios guardados solo en este navegador. Conectá tu Token de GitHub arriba para subir las imágenes a <code>assets/images/perfumes/</code> y guardar directo en <code>data/catalog.js</code>.',
            10000
        );
        if (localFallbackToast) showToast(localFallbackToast);
        return { ok: false, notConfigured: true };
    }

    setAdminSaveButtonLoading(true, 'Preparando envío...');
    setAdminSaveBanner('busy', 'Conectando con GitHub...', 0);

    const res = await publishCatalogToGitHub(adminDraftPerfumes, reason, {
        pendingPhoto: opts.pendingPhoto,
        onProgress: (step, detail) => {
            if (step === 'uploading-image') {
                setAdminSaveButtonLoading(true, 'Subiendo imagen...');
                const pathHtml = detail && detail.repoImgPath
                    ? ` (<code>${detail.repoImgPath}</code>)`
                    : (detail && detail.perfumeName ? ` (${detail.perfumeName})` : '');
                setAdminSaveBanner('busy', `Subiendo imagen a GitHub${pathHtml}...`, 0);
            } else if (step === 'saving-catalog') {
                setAdminSaveButtonLoading(true, 'Guardando catálogo...');
                setAdminSaveBanner('busy', 'Guardando catálogo en GitHub (<code>data/catalog.js</code>)...', 0);
            }
        }
    });
    setAdminSaveButtonLoading(false);

    if (res.ok) {
        adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
        renderAdminDashboardList();
        renderCatalog();
        const uploadedList = Array.isArray(res.uploadedPaths) && res.uploadedPaths.length > 0
            ? ` (imagen guardada en <code>${res.uploadedPaths.join('</code>, <code>')}</code>)`
            : '';
        setAdminSaveBanner(
            'success',
            `✓ ¡Cambios guardados directo en <code>data/catalog.js</code> en GitHub${uploadedList}! Cloudflare Pages actualizará tu web automáticamente en ~30 segundos.`,
            12000
        );
        showToast(res.uploadedPhotosCount > 0
            ? '✓ ¡Imagen subida a assets/images/perfumes/ y catálogo guardado en GitHub!'
            : '✓ ¡Cambios guardados en data/catalog.js (GitHub)!');
    } else {
        setAdminSaveBanner(
            'error',
            `Error al sincronizar con GitHub: ${res.error || 'Error de conexión.'} (Tus cambios quedaron guardados localmente en este navegador).`,
            0
        );
        showToast(res.error || 'No se pudo guardar en GitHub.');
    }

    return res;
}

async function toggleAdminIsNew(perfumeId) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    target.isNew = !target.isNew;
    savePerfumesCatalog(adminDraftPerfumes);
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    renderCatalog();
    const localMsg = target.isNew ? `Etiqueta NUEVO activada en ${target.name}` : `Etiqueta NUEVO quitada de ${target.name}`;
    await syncAdminCatalogToSource(`etiqueta NUEVO en ${target.name}`, localMsg);
}

function downloadAdminHtmlFile() {
    savePerfumesCatalog(adminDraftPerfumes);
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    exportUpdatedHtmlFile(adminDraftPerfumes);
}

async function saveAdminChanges() {
    savePerfumesCatalog(adminDraftPerfumes);
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    renderCatalog();
    await syncAdminCatalogToSource('stock y destacados', 'Cambios guardados en este navegador (conectá GitHub para subirlos directo).');
}

function downloadAdminStockFile() {
    if (adminHasUnsavedChanges) {
        savePerfumesCatalog(adminDraftPerfumes);
        adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
        adminHasUnsavedChanges = false;
        updateUnsavedChangesUI();
        renderCatalog();
    }
    downloadUpdatedCatalogFile(adminDraftPerfumes);
}

// --- CRUD de Perfumes dentro del Entorno Privado ---
async function deletePerfumeFromCatalog(perfumeId) {
    const target = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!target) return;
    if (!window.confirm(`¿Eliminar "${target.name}" del catálogo?`)) return;

    adminDraftPerfumes = adminDraftPerfumes.filter(p => p.id !== perfumeId);
    savePerfumesCatalog(adminDraftPerfumes);
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    renderCatalog();
    await syncAdminCatalogToSource(`eliminar ${target.name}`, `Perfume eliminado: ${target.name}`);
}

function openEditPerfumeModal(perfumeId) {
    const p = adminDraftPerfumes.find(item => item.id === perfumeId) || loadPerfumesCatalog().find(item => item.id === perfumeId);
    if (!p) return;

    document.getElementById('edit-id').value = p.id;
    document.getElementById('edit-brand').value = p.brand || '';
    document.getElementById('edit-gender').value = p.gender || 'Masculinos';
    document.getElementById('edit-name').value = p.name || '';
    document.getElementById('edit-price5').value = p.price5ml || 5500;
    document.getElementById('edit-price10').value = p.price10ml || 9000;
    document.getElementById('edit-sealed').value = p.sealedPrice || '';
    document.getElementById('edit-stock-ml').value = getPerfumeStockMl(p);
    document.getElementById('edit-stock-sellado').value = getPerfumeStockSellado(p);
    document.getElementById('edit-notes').value = p.notes || '';
    const editIsNewEl = document.getElementById('edit-is-new');
    if (editIsNewEl) editIsNewEl.checked = Boolean(p.isNew);

    const editPhotoEl = document.getElementById('edit-photo');
    if (editPhotoEl) editPhotoEl.value = '';
    const editPhotoCurrentEl = document.getElementById('edit-current-photo-label');
    if (editPhotoCurrentEl) {
        editPhotoCurrentEl.textContent = p.image ? `Actual: ${p.image}` : 'Sin imagen asignada';
    }

    document.getElementById('edit-perfume-modal').classList.remove('hidden');
}

function closeEditPerfumeModal() {
    document.getElementById('edit-perfume-modal').classList.add('hidden');
}

async function saveEditedPerfume(event) {
    event.preventDefault();
    const id = document.getElementById('edit-id').value;
    const idx = adminDraftPerfumes.findIndex(item => item.id === id);
    if (idx === -1) return;

    const gender = document.getElementById('edit-gender').value;
    const sealedRaw = document.getElementById('edit-sealed').value.trim();
    const stockMl = Math.max(0, parseInt(document.getElementById('edit-stock-ml').value, 10) || 0);
    const stockSellado = Math.max(0, parseInt(document.getElementById('edit-stock-sellado').value, 10) || 0);
    const editIsNewEl = document.getElementById('edit-is-new');
    const isNew = editIsNewEl ? Boolean(editIsNewEl.checked) : Boolean(adminDraftPerfumes[idx].isNew);
    const updatedName = document.getElementById('edit-name').value.trim();
    const editPhotoEl = document.getElementById('edit-photo');
    const newPhotoFile = editPhotoEl && editPhotoEl.files ? editPhotoEl.files[0] : null;

    adminDraftPerfumes[idx] = {
        ...adminDraftPerfumes[idx],
        brand: document.getElementById('edit-brand').value.trim(),
        gender,
        genderLabel: getGenderLabelFromValue(gender),
        name: updatedName,
        price5ml: parseInt(document.getElementById('edit-price5').value, 10) || 5500,
        price10ml: parseInt(document.getElementById('edit-price10').value, 10) || 9000,
        sealedPrice: sealedRaw ? parseInt(sealedRaw, 10) : null,
        stockMl,
        stockSellado,
        isNew,
        notes: document.getElementById('edit-notes').value.trim()
    };

    if (newPhotoFile) {
        if (typeof queuePendingPhotoForGitHub === 'function') {
            queuePendingPhotoForGitHub(id, newPhotoFile);
        }
        try {
            const previewUrl = typeof readBlobAsDataUrl === 'function'
                ? await readBlobAsDataUrl(newPhotoFile)
                : null;
            if (previewUrl) {
                if (typeof setSessionPhotoPreview === 'function') setSessionPhotoPreview(id, previewUrl);
                if (typeof isGitHubSyncConfigured !== 'function' || !isGitHubSyncConfigured()) {
                    saveCustomPhoto(id, previewUrl, { silent: true });
                }
            }
        } catch (e) {}
    }

    savePerfumesCatalog(adminDraftPerfumes);
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    closeEditPerfumeModal();
    renderAdminDashboardList();
    renderCatalog();
    if (typeof renderAdminCostsView === 'function') renderAdminCostsView();

    await syncAdminCatalogToSource(
        `editar ${updatedName}`,
        `¡Cambios guardados en ${updatedName}!`,
        newPhotoFile ? { pendingPhoto: { perfumeId: id, source: newPhotoFile } } : undefined
    );
}

function triggerPhotoUpload(perfumeId) {
    AppState.photoUploadTargetId = perfumeId;
    const input = document.getElementById('quick-photo-input');
    input.value = '';
    input.click();
}

async function handleQuickPhotoSelected(event) {
    const file = event.target.files[0];
    if (!file || !AppState.photoUploadTargetId) return;

    const targetId = AppState.photoUploadTargetId;
    const target = adminDraftPerfumes.find(p => p.id === targetId);
    const targetName = target ? target.name : targetId;

    if (typeof queuePendingPhotoForGitHub === 'function') {
        queuePendingPhotoForGitHub(targetId, file);
    }

    try {
        const previewUrl = typeof readBlobAsDataUrl === 'function'
            ? await readBlobAsDataUrl(file)
            : null;
        if (previewUrl) {
            if (typeof setSessionPhotoPreview === 'function') setSessionPhotoPreview(targetId, previewUrl);
            if (typeof isGitHubSyncConfigured !== 'function' || !isGitHubSyncConfigured()) {
                saveCustomPhoto(targetId, previewUrl, { silent: true });
            }
        }
    } catch (e) {
        showToast('No se pudo leer la imagen seleccionada.');
        return;
    }

    renderCatalog();
    renderAdminDashboardList();
    await syncAdminCatalogToSource(
        `foto de ${targetName}`,
        '¡Foto original actualizada en este navegador!',
        { pendingPhoto: { perfumeId: targetId, source: file } }
    );
}

function openAddPerfumeModal() {
    document.getElementById('add-perfume-modal').classList.remove('hidden');
}

function closeAddPerfumeModal() {
    document.getElementById('add-perfume-modal').classList.add('hidden');
}

async function saveNewPerfume(event) {
    event.preventDefault();
    const formEl = event.target;
    const brand = document.getElementById('new-brand').value.trim();
    const gender = document.getElementById('new-gender').value;
    const name = document.getElementById('new-name').value.trim();
    const price5ml = parseInt(document.getElementById('new-price5').value, 10) || 5500;
    const price10ml = parseInt(document.getElementById('new-price10').value, 10) || 9000;
    const sealedRaw = document.getElementById('new-sealed').value.trim();
    const sealedPrice = sealedRaw ? parseInt(sealedRaw, 10) : null;
    const stockMl = Math.max(0, parseInt(document.getElementById('new-stock-ml').value, 10) || 0);
    const stockSellado = Math.max(0, parseInt(document.getElementById('new-stock-sellado').value, 10) || 0);
    const notes = document.getElementById('new-notes').value.trim();
    const photoFile = document.getElementById('new-photo').files[0];
    const newIsNewEl = document.getElementById('new-is-new');
    const isNew = newIsNewEl ? Boolean(newIsNewEl.checked) : false;

    const newPerfume = {
        id: 'custom-' + Date.now(),
        name,
        brand,
        gender,
        genderLabel: getGenderLabelFromValue(gender),
        sealedPrice,
        price10ml,
        price5ml,
        stockMl,
        stockSellado,
        bestSeller: false,
        popularSize: 'none',
        isNew,
        notes,
        bottleType: gender === 'Femeninos' ? 'yara-pink' : 'afnan-9pm-night-out',
        image: null
    };

    if (photoFile) {
        if (typeof queuePendingPhotoForGitHub === 'function') {
            queuePendingPhotoForGitHub(newPerfume.id, photoFile);
        }
        try {
            const previewUrl = typeof readBlobAsDataUrl === 'function'
                ? await readBlobAsDataUrl(photoFile)
                : null;
            if (previewUrl) {
                if (typeof setSessionPhotoPreview === 'function') setSessionPhotoPreview(newPerfume.id, previewUrl);
                if (typeof isGitHubSyncConfigured !== 'function' || !isGitHubSyncConfigured()) {
                    saveCustomPhoto(newPerfume.id, previewUrl, { silent: true });
                }
            }
        } catch (e) {
            showToast('No se pudo leer la imagen seleccionada.');
            return;
        }
    }

    adminDraftPerfumes.push(newPerfume);
    savePerfumesCatalog(adminDraftPerfumes);
    adminDraftPerfumes = loadPerfumesCatalog().map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    closeAddPerfumeModal();
    if (formEl && typeof formEl.reset === 'function') formEl.reset();
    renderAdminDashboardList();
    renderCatalog();
    if (typeof renderAdminCostsView === 'function') renderAdminCostsView();

    await syncAdminCatalogToSource(
        `agregar ${name}`,
        `¡${name} agregado y ordenado alfabéticamente!`,
        photoFile ? { pendingPhoto: { perfumeId: newPerfume.id, source: photoFile } } : undefined
    );
}

// --- Herramienta Rápida de Confirmación / Descuento de Pedido (Admin) ---
let adminDeductLines = [];

function openDeductOrderModal() {
    adminDeductLines = [];
    const modal = document.getElementById('deduct-order-modal');
    const selectEl = document.getElementById('deduct-perfume-select');
    const pasteEl = document.getElementById('deduct-wa-paste');
    const qtyEl = document.getElementById('deduct-qty-input');
    if (!modal || !selectEl) return;

    selectEl.innerHTML = adminDraftPerfumes.map(p =>
        `<option value="${p.id}">${p.brand} — ${p.name} (${getPerfumeStockMl(p)} ml | Sellado: ${getPerfumeStockSellado(p)})</option>`
    ).join('');

    if (pasteEl) pasteEl.value = '';
    if (qtyEl) qtyEl.value = '1';
    renderDeductLinesList();
    modal.classList.remove('hidden');
}

function closeDeductOrderModal() {
    const modal = document.getElementById('deduct-order-modal');
    if (modal) modal.classList.add('hidden');
}

function addManualDeductLine() {
    const selectEl = document.getElementById('deduct-perfume-select');
    const sizeEl = document.getElementById('deduct-size-select');
    const qtyEl = document.getElementById('deduct-qty-input');
    if (!selectEl || !sizeEl || !qtyEl) return;

    const perfumeId = selectEl.value;
    const size = sizeEl.value;
    const quantity = Math.max(1, parseInt(qtyEl.value, 10) || 1);
    if (!perfumeId) return;

    const existing = adminDeductLines.find(l => l.perfumeId === perfumeId && l.size === size);
    if (existing) {
        existing.quantity += quantity;
    } else {
        adminDeductLines.push({ perfumeId, size, quantity });
    }
    qtyEl.value = '1';
    renderDeductLinesList();
}

function removeManualDeductLine(index) {
    adminDeductLines.splice(index, 1);
    renderDeductLinesList();
}

function parseWhatsAppOrderIntoDeductList() {
    const pasteEl = document.getElementById('deduct-wa-paste');
    if (!pasteEl || !pasteEl.value.trim()) {
        showToast('Pegá primero el mensaje del pedido de WhatsApp.');
        return;
    }

    const lines = pasteEl.value.split(/\r?\n/);
    let matchedCount = 0;

    lines.forEach(rawLine => {
        const line = rawLine.trim();
        if (!line) return;
        const m = line.match(/(\d+)\s*x\s+(.+?)\s*[—\-]\s*(Decant\s*5\s*ml|Decant\s*10\s*ml|Botella\s*Sellada)/i);
        if (!m) return;

        const qty = Math.max(1, parseInt(m[1], 10) || 1);
        const rawPerfumeName = m[2].trim().toLowerCase();
        const rawSize = m[3].toLowerCase();

        let size = '10ml';
        if (rawSize.includes('5')) size = '5ml';
        else if (rawSize.includes('sellada')) size = 'sealed';

        const found = adminDraftPerfumes.find(p => (p.name || '').trim().toLowerCase() === rawPerfumeName)
            || adminDraftPerfumes.find(p => rawPerfumeName.includes((p.name || '').trim().toLowerCase()));
        if (!found) return;

        const existing = adminDeductLines.find(l => l.perfumeId === found.id && l.size === size);
        if (existing) {
            existing.quantity += qty;
        } else {
            adminDeductLines.push({ perfumeId: found.id, size, quantity: qty });
        }
        matchedCount += 1;
    });

    if (matchedCount === 0) {
        showToast('No se detectaron líneas con el formato del carrito. Podés cargarlas manualmente abajo.');
        return;
    }

    pasteEl.value = '';
    renderDeductLinesList();
    showToast(`✓ ${matchedCount} ${matchedCount === 1 ? 'ítem detectado' : 'ítems detectados'} para descontar.`);
}

function renderDeductLinesList() {
    const listEl = document.getElementById('deduct-lines-list');
    const confirmBtn = document.getElementById('btn-confirm-deduct-order');
    if (!listEl) return;

    if (adminDeductLines.length === 0) {
        listEl.innerHTML = '<p class="text-xs text-gray-400 text-center py-3">Agregá los productos vendidos o pegá el mensaje de WhatsApp arriba.</p>';
        if (confirmBtn) confirmBtn.disabled = true;
        return;
    }

    if (confirmBtn) confirmBtn.disabled = false;

    listEl.innerHTML = adminDeductLines.map((line, idx) => {
        const perfume = adminDraftPerfumes.find(p => p.id === line.perfumeId);
        const name = perfume ? perfume.name : line.perfumeId;
        let impactLabel = '';
        if (line.size === '5ml') impactLabel = `-${line.quantity * 5} ml`;
        else if (line.size === '10ml') impactLabel = `-${line.quantity * 10} ml`;
        else impactLabel = `-${line.quantity} u. sellada`;

        return `
            <div class="flex items-center justify-between gap-2 bg-alabaster px-3 py-2 rounded-xl border border-gray-200 text-xs">
                <div class="min-w-0">
                    <strong class="font-heading font-bold text-obsidian">${line.quantity}x ${name}</strong>
                    <span class="text-gray-500 ml-1">(${getSizeLabel(line.size)})</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-heading font-extrabold text-[10px]">${impactLabel}</span>
                    <button type="button" onclick="removeManualDeductLine(${idx})" class="text-gray-400 hover:text-red-600">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function confirmAdminOrderDeduction() {
    if (adminDeductLines.length === 0) return;

    const { updatedList } = deductOrderItemsFromCatalog(adminDeductLines, adminDraftPerfumes);
    adminDraftPerfumes = updatedList.map(item => ({ ...item }));
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    closeDeductOrderModal();
    renderAdminDashboardList();
    renderCatalog();
    if (typeof renderAdminCostsView === 'function') renderAdminCostsView();

    await syncAdminCatalogToSource('descontar pedido confirmado', '¡Stock descontado correctamente!');
}
