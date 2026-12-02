/**
 * Módulo Privado de Costos y Calculadora de Ganancias — Golden Club
 * IMPORTANTE:
 * - Los costos NUNCA se guardan en data/catalog.js ni se sincronizan a la nube pública.
 * - Solo viven en el localStorage de tu navegador y son visibles únicamente tras iniciar sesión en el Panel Privado.
 */
const PRIVATE_COSTS_KEY = (window.STORE_CONFIG && window.STORE_CONFIG.admin && window.STORE_CONFIG.admin.costsStorageKey)
    || 'golden_club_private_costs_v1';

let adminPrivateCosts = {
    settings: {
        vialCost5ml: 0,
        vialCost10ml: 0,
        targetProfitPct: 50
    },
    perfumes: {}
};

let adminCostsSearchQuery = '';
let adminCostsMasked = false;
let adminCostsUnsaved = false;

function getDefaultCostsState() {
    return {
        settings: {
            vialCost5ml: 0,
            vialCost10ml: 0,
            targetProfitPct: 50
        },
        perfumes: {}
    };
}

function loadPrivateCosts() {
    try {
        const raw = localStorage.getItem(PRIVATE_COSTS_KEY);
        if (!raw) return getDefaultCostsState();
        const parsed = JSON.parse(raw);
        return {
            settings: {
                vialCost5ml: Math.max(0, Number(parsed?.settings?.vialCost5ml) || 0),
                vialCost10ml: Math.max(0, Number(parsed?.settings?.vialCost10ml) || 0),
                targetProfitPct: Math.max(0, Number(parsed?.settings?.targetProfitPct ?? 50) || 0)
            },
            perfumes: (parsed && typeof parsed.perfumes === 'object' && parsed.perfumes !== null)
                ? parsed.perfumes
                : {}
        };
    } catch (e) {
        return getDefaultCostsState();
    }
}

function persistPrivateCosts() {
    try {
        localStorage.setItem(PRIVATE_COSTS_KEY, JSON.stringify(adminPrivateCosts));
    } catch (e) {
        showToast('No se pudieron guardar los costos en el navegador.');
    }
}

function refreshPrivateCostsState() {
    adminPrivateCosts = loadPrivateCosts();
    adminCostsUnsaved = false;
    updateCostsUnsavedUI();
    syncGlobalCostsInputs();
    renderAdminCostsView();
}

function syncGlobalCostsInputs() {
    const pctInput = document.getElementById('costs-global-pct');
    const vial5Input = document.getElementById('costs-vial-5ml');
    const vial10Input = document.getElementById('costs-vial-10ml');
    if (pctInput) pctInput.value = adminPrivateCosts.settings.targetProfitPct;
    if (vial5Input) vial5Input.value = adminPrivateCosts.settings.vialCost5ml;
    if (vial10Input) vial10Input.value = adminPrivateCosts.settings.vialCost10ml;
}

function updateCostsUnsavedUI() {
    const badge = document.getElementById('admin-costs-unsaved-badge');
    const feedback = document.getElementById('admin-costs-save-confirmation');
    if (badge) badge.classList.toggle('hidden', !adminCostsUnsaved);
    if (adminCostsUnsaved && feedback) feedback.classList.add('hidden');
}

function markPrivateCostsUnsaved() {
    adminCostsUnsaved = true;
    updateCostsUnsavedUI();
}

function getPerfumeCostEntry(perfumeId) {
    const entry = adminPrivateCosts.perfumes[perfumeId];
    return {
        bottleCost: entry && Number(entry.bottleCost) > 0 ? Number(entry.bottleCost) : 0,
        bottleMl: entry && Number(entry.bottleMl) > 0 ? Number(entry.bottleMl) : 100,
        customPct: entry && entry.customPct !== null && entry.customPct !== '' && !isNaN(Number(entry.customPct))
            ? Math.max(0, Number(entry.customPct))
            : null
    };
}

function calculatePerfumeMetrics(perfume) {
    const entry = getPerfumeCostEntry(perfume.id);
    const { vialCost5ml, vialCost10ml, targetProfitPct } = adminPrivateCosts.settings;
    const effectivePct = entry.customPct !== null ? entry.customPct : targetProfitPct;

    if (!entry.bottleCost || entry.bottleCost <= 0 || !entry.bottleMl || entry.bottleMl <= 0) {
        return {
            hasCost: false,
            entry,
            effectivePct
        };
    }

    const costPerMl = entry.bottleCost / entry.bottleMl;
    const cost5ml = Math.round(costPerMl * 5 + vialCost5ml);
    const cost10ml = Math.round(costPerMl * 10 + vialCost10ml);
    const costSealed = Math.round(entry.bottleCost);

    const buildFormatStats = (unitCost, currentPrice) => {
        const hasPrice = typeof currentPrice === 'number' && currentPrice > 0;
        const currentProfit = hasPrice ? (currentPrice - unitCost) : null;
        const currentPct = hasPrice && unitCost > 0 ? Math.round((currentProfit / unitCost) * 100) : null;
        const suggestedPrice = Math.round(unitCost * (1 + effectivePct / 100));
        const suggestedProfit = suggestedPrice - unitCost;
        return {
            unitCost,
            currentPrice: hasPrice ? currentPrice : null,
            currentProfit,
            currentPct,
            suggestedPrice,
            suggestedProfit
        };
    };

    return {
        hasCost: true,
        entry,
        effectivePct,
        costPerMl: Math.round(costPerMl),
        ml5: buildFormatStats(cost5ml, perfume.price5ml),
        ml10: buildFormatStats(cost10ml, perfume.price10ml),
        sealed: buildFormatStats(costSealed, perfume.sealedPrice)
    };
}

function formatPrivateMoney(value) {
    if (adminCostsMasked) return '$ ••••';
    if (value === null || value === undefined || isNaN(value)) return '—';
    const isNegative = value < 0;
    const formatted = formatARS(Math.abs(Math.round(value)));
    return isNegative ? `-${formatted}` : formatted;
}

function formatPrivateSignedMoney(value) {
    if (adminCostsMasked) return '$ ••••';
    if (value === null || value === undefined || isNaN(value)) return '—';
    const absFormatted = formatARS(Math.abs(Math.round(value)));
    if (value > 0) return `+${absFormatted}`;
    if (value < 0) return `-${absFormatted}`;
    return absFormatted;
}

function formatPrivatePct(pct) {
    if (adminCostsMasked) return '••%';
    if (pct === null || pct === undefined || isNaN(pct)) return '—';
    return `${pct > 0 ? '+' : ''}${pct}%`;
}

function toggleCostsPrivacyMask() {
    adminCostsMasked = !adminCostsMasked;
    const label = document.getElementById('costs-mask-label');
    const icon = document.getElementById('costs-mask-icon');
    if (label) label.textContent = adminCostsMasked ? 'Mostrar montos' : 'Ocultar montos';
    if (icon) icon.className = adminCostsMasked ? 'fa-regular fa-eye text-xs' : 'fa-regular fa-eye-slash text-xs';
    renderAdminCostsView();
}

function setGlobalCostSetting(field, rawValue) {
    const val = Math.max(0, Number(rawValue) || 0);
    adminPrivateCosts.settings[field] = val;
    markPrivateCostsUnsaved();
    renderAdminCostsView();
}

function applyPresetProfitPct(pct) {
    adminPrivateCosts.settings.targetProfitPct = pct;
    const pctInput = document.getElementById('costs-global-pct');
    if (pctInput) pctInput.value = pct;
    markPrivateCostsUnsaved();
    renderAdminCostsView();
}

function setPerfumeCostField(perfumeId, field, rawValue) {
    if (!adminPrivateCosts.perfumes[perfumeId]) {
        adminPrivateCosts.perfumes[perfumeId] = { bottleCost: 0, bottleMl: 100, customPct: null };
    }

    if (field === 'customPct') {
        const trimmed = String(rawValue).trim();
        adminPrivateCosts.perfumes[perfumeId].customPct = trimmed === '' ? null : Math.max(0, Number(trimmed) || 0);
    } else if (field === 'bottleMl') {
        const ml = Number(rawValue);
        adminPrivateCosts.perfumes[perfumeId].bottleMl = ml > 0 ? ml : 100;
    } else {
        adminPrivateCosts.perfumes[perfumeId].bottleCost = Math.max(0, Number(rawValue) || 0);
    }

    markPrivateCostsUnsaved();
    updateSinglePerfumeCostPanel(perfumeId);
    updateCostsKpiSummary();
}

function filterAdminCostsPerfumes(query) {
    adminCostsSearchQuery = (query || '').trim();
    const clearBtn = document.getElementById('admin-costs-search-clear');
    if (clearBtn) clearBtn.classList.toggle('hidden', adminCostsSearchQuery.length === 0);
    renderAdminCostsView();
}

function clearAdminCostsSearch() {
    const input = document.getElementById('admin-costs-search-input');
    if (input) input.value = '';
    filterAdminCostsPerfumes('');
    if (input) input.focus();
}

function savePrivateCostsChanges() {
    persistPrivateCosts();
    adminCostsUnsaved = false;
    updateCostsUnsavedUI();

    const feedback = document.getElementById('admin-costs-save-confirmation');
    if (feedback) {
        feedback.classList.remove('hidden');
        setTimeout(() => feedback.classList.add('hidden'), 4500);
    }
    showToast('¡Costos privados guardados solo en tu navegador!');
}

function applySuggestedPricesToPerfume(perfumeId) {
    const perfume = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!perfume) return;
    const metrics = calculatePerfumeMetrics(perfume);
    if (!metrics.hasCost) {
        showToast('Primero ingresá cuánto te sale este perfume.');
        return;
    }

    perfume.price5ml = metrics.ml5.suggestedPrice;
    perfume.price10ml = metrics.ml10.suggestedPrice;
    if (perfume.sealedPrice) {
        perfume.sealedPrice = metrics.sealed.suggestedPrice;
    }

    markAdminUnsaved();
    savePerfumesCatalog(adminDraftPerfumes);
    adminHasUnsavedChanges = false;
    updateUnsavedChangesUI();
    renderAdminDashboardList();
    renderCatalog();
    updateSinglePerfumeCostPanel(perfumeId);
    updateCostsKpiSummary();
    showToast(`Precios de ${perfume.name} actualizados con +${metrics.effectivePct}% de ganancia.`);
}

function renderFormatMetricsBoxHtml(title, stats, effectivePct) {
    const profitColor = stats.currentProfit === null
        ? 'text-gray-400'
        : (stats.currentProfit >= 0 ? 'text-emerald-400' : 'text-red-400');

    return `
        <div class="bg-[#0B0604] border border-gold/20 rounded-xl p-3 space-y-2">
            <div class="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <span class="text-[11px] font-heading font-extrabold uppercase tracking-wider text-gold">${title}</span>
                <span class="text-[10px] font-heading text-gray-400">Costo: <strong class="text-white">${formatPrivateMoney(stats.unitCost)}</strong></span>
            </div>

            <div class="flex items-center justify-between text-xs">
                <span class="text-gray-400">Precio actual:</span>
                <span class="font-heading font-bold text-white">${stats.currentPrice ? formatARS(stats.currentPrice) : 'Sin definir'}</span>
            </div>

            <div class="flex items-center justify-between text-xs">
                <span class="text-gray-400">Ganancia hoy:</span>
                <span class="font-heading font-extrabold ${profitColor}">
                    ${formatPrivateSignedMoney(stats.currentProfit)}
                    <span class="text-[10px] font-bold opacity-90">(${formatPrivatePct(stats.currentPct)})</span>
                </span>
            </div>

            <div class="pt-1.5 border-t border-dashed border-white/10 flex items-center justify-between text-[11px]">
                <span class="text-gold/90 font-heading font-semibold">Con +${effectivePct}%:</span>
                <span class="text-right font-heading">
                    <strong class="text-gold">${formatPrivateMoney(stats.suggestedPrice)}</strong>
                    <span class="text-[10px] text-emerald-400 block">Gano ${formatPrivateSignedMoney(stats.suggestedProfit)}</span>
                </span>
            </div>
        </div>
    `;
}

function renderPerfumeCostBreakdownHtml(perfume) {
    const metrics = calculatePerfumeMetrics(perfume);
    if (!metrics.hasCost) {
        return `
            <div class="p-3.5 rounded-xl bg-white/5 border border-dashed border-gold/25 text-center text-xs text-gray-400">
                Ingresá cuánto te sale este perfume para calcular automáticamente tu costo por decant (5 ml / 10 ml), tu ganancia real y el precio sugerido con tu porcentaje.
            </div>
        `;
    }

    return `
        <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
                <span>
                    Costo por ml: <strong class="text-gold font-heading">${formatPrivateMoney(metrics.costPerMl)} / ml</strong>
                    <span class="text-gray-500">(${metrics.entry.bottleMl} ml)</span>
                </span>
                <button type="button"
                        onclick="applySuggestedPricesToPerfume('${perfume.id}')"
                        class="px-3 py-1.5 rounded-lg bg-gold/15 hover:bg-gold text-gold hover:text-obsidian border border-gold/40 font-heading font-bold text-[10px] uppercase tracking-wider transition-colors flex items-center gap-1.5">
                    <i class="fa-solid fa-wand-magic-sparkles"></i>
                    <span>Aplicar precios con +${metrics.effectivePct}%</span>
                </button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                ${renderFormatMetricsBoxHtml('Decant 5 ml', metrics.ml5, metrics.effectivePct)}
                ${renderFormatMetricsBoxHtml('Decant 10 ml', metrics.ml10, metrics.effectivePct)}
                ${renderFormatMetricsBoxHtml('Botella Sellada', metrics.sealed, metrics.effectivePct)}
            </div>
        </div>
    `;
}

function updateSinglePerfumeCostPanel(perfumeId) {
    const panel = document.getElementById(`cost-breakdown-${perfumeId}`);
    const perfume = adminDraftPerfumes.find(p => p.id === perfumeId);
    if (!panel || !perfume) return;
    panel.innerHTML = renderPerfumeCostBreakdownHtml(perfume);
}

function updateCostsKpiSummary() {
    let totalInvestment = 0;
    let totalPotentialRevenue = 0;
    let configuredCount = 0;

    adminDraftPerfumes.forEach(perfume => {
        const metrics = calculatePerfumeMetrics(perfume);
        if (!metrics.hasCost) return;
        configuredCount += 1;

        const sMl = getPerfumeStockMl(perfume);
        const sSealed = getPerfumeStockSellado(perfume);
        const decants10Count = Math.floor(sMl / 10);
        const rem5Count = Math.floor((sMl % 10) / 5);

        totalInvestment += (decants10Count * metrics.ml10.unitCost) + (rem5Count * metrics.ml5.unitCost) + (sSealed * metrics.sealed.unitCost);
        totalPotentialRevenue += (decants10Count * (perfume.price10ml || 0)) + (rem5Count * (perfume.price5ml || 0)) + (sSealed * (perfume.sealedPrice || 0));
    });

    const netProfit = totalPotentialRevenue - totalInvestment;
    const avgPct = totalInvestment > 0 ? Math.round((netProfit / totalInvestment) * 100) : 0;

    const invEl = document.getElementById('kpi-total-investment');
    const revEl = document.getElementById('kpi-total-revenue');
    const profEl = document.getElementById('kpi-total-profit');
    const pctEl = document.getElementById('kpi-avg-pct');
    const countEl = document.getElementById('kpi-configured-count');

    if (invEl) invEl.textContent = formatPrivateMoney(totalInvestment);
    if (revEl) revEl.textContent = formatPrivateMoney(totalPotentialRevenue);
    if (profEl) {
        profEl.textContent = formatPrivateSignedMoney(netProfit);
        profEl.className = `font-heading font-black text-lg sm:text-xl ${netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`;
    }
    if (pctEl) pctEl.textContent = configuredCount > 0 ? formatPrivatePct(avgPct) : '—';
    if (countEl) countEl.textContent = `${configuredCount} de ${adminDraftPerfumes.length} perfumes con costo cargado`;
}

function renderAdminCostsView() {
    const container = document.getElementById('admin-costs-list');
    if (!container) return;

    updateCostsKpiSummary();

    const q = adminCostsSearchQuery.toLowerCase();
    const list = q
        ? adminDraftPerfumes.filter(p =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q) ||
            (p.genderLabel || '').toLowerCase().includes(q)
        )
        : adminDraftPerfumes;

    if (list.length === 0) {
        container.innerHTML = `
            <div class="text-center py-10 px-6 rounded-2xl bg-[#140C08] border border-gold/20 space-y-2">
                <p class="font-heading font-semibold text-sm text-gray-300">No se encontraron perfumes para "${adminCostsSearchQuery}".</p>
                <button type="button" onclick="clearAdminCostsSearch()" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-gold hover:text-obsidian text-xs font-heading font-bold uppercase tracking-wider transition-colors">
                    Limpiar búsqueda
                </button>
            </div>
        `;
        return;
    }

    const globalPct = adminPrivateCosts.settings.targetProfitPct;

    container.innerHTML = list.map(perfume => {
        const entry = getPerfumeCostEntry(perfume.id);
        return `
            <div class="bg-[#140C08] border border-gold/25 hover:border-gold/50 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors">
                <!-- Cabecera + Inputs Privados de Costo -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="flex items-center gap-3.5 min-w-0">
                        <div class="w-14 h-14 rounded-xl bg-white p-1.5 flex items-center justify-center overflow-hidden shrink-0 border border-gold/30">
                            ${renderProductVisual(perfume)}
                        </div>
                        <div class="min-w-0">
                            <span class="text-[10px] font-heading font-bold uppercase tracking-widest text-gold block">${extractBrandFromPerfume(perfume)}</span>
                            <h3 class="font-heading font-extrabold text-base text-white leading-tight truncate">${perfume.name}</h3>
                            <p class="text-[11px] text-gray-400 mt-0.5">
                                Stock Decants: <strong class="text-gray-200">${getPerfumeStockMl(perfume)} ml</strong> · Sellado: <strong class="text-gray-200">${getPerfumeStockSellado(perfume)} u.</strong>
                            </p>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:w-[460px] shrink-0">
                        <div>
                            <label class="block text-[10px] font-heading font-bold uppercase tracking-wider text-gray-400 mb-1">
                                Mi costo frasco ($)
                            </label>
                            <input type="number"
                                   min="0"
                                   inputmode="numeric"
                                   placeholder="Ej: 35000"
                                   value="${entry.bottleCost > 0 ? entry.bottleCost : ''}"
                                   oninput="setPerfumeCostField('${perfume.id}', 'bottleCost', this.value)"
                                   class="w-full bg-obsidian text-white placeholder-gray-600 px-3 py-2 rounded-xl border border-gold/30 focus:border-gold focus:outline-none text-xs font-heading font-bold">
                        </div>
                        <div>
                            <label class="block text-[10px] font-heading font-bold uppercase tracking-wider text-gray-400 mb-1">
                                Tamaño frasco (ml)
                            </label>
                            <input type="number"
                                   min="1"
                                   inputmode="numeric"
                                   value="${entry.bottleMl}"
                                   oninput="setPerfumeCostField('${perfume.id}', 'bottleMl', this.value)"
                                   class="w-full bg-obsidian text-white px-3 py-2 rounded-xl border border-white/15 focus:border-gold focus:outline-none text-xs font-heading font-bold">
                        </div>
                        <div>
                            <label class="block text-[10px] font-heading font-bold uppercase tracking-wider text-gray-400 mb-1">
                                % Ganancia (opc.)
                            </label>
                            <input type="number"
                                   min="0"
                                   inputmode="numeric"
                                   placeholder="Global: ${globalPct}%"
                                   value="${entry.customPct !== null ? entry.customPct : ''}"
                                   oninput="setPerfumeCostField('${perfume.id}', 'customPct', this.value)"
                                   class="w-full bg-obsidian text-gold placeholder-gray-500 px-3 py-2 rounded-xl border border-white/15 focus:border-gold focus:outline-none text-xs font-heading font-bold">
                        </div>
                    </div>
                </div>

                <!-- Desglose en vivo de Costo Real, Ganancia Actual y Sugerido -->
                <div id="cost-breakdown-${perfume.id}">
                    ${renderPerfumeCostBreakdownHtml(perfume)}
                </div>
            </div>
        `;
    }).join('');
}

// Respaldo estrictamente privado de costos (archivo separado que NO se sube a la web pública)
function exportPrivateCostsJson() {
    persistPrivateCosts();
    const payload = {
        privateOnly: true,
        warning: 'Archivo estrictamente privado de costos de Golden Club. NO subir a la web pública.',
        exportedAt: new Date().toISOString(),
        data: adminPrivateCosts
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'golden-club-costos-privados.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Respaldo privado de costos descargado (guardalo solo para vos).');
}

function importPrivateCostsJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const parsed = JSON.parse(e.target.result);
            const data = parsed.data || parsed;
            if (!data || typeof data.perfumes !== 'object') {
                throw new Error('Formato inválido');
            }
            adminPrivateCosts = {
                settings: {
                    vialCost5ml: Math.max(0, Number(data?.settings?.vialCost5ml) || 0),
                    vialCost10ml: Math.max(0, Number(data?.settings?.vialCost10ml) || 0),
                    targetProfitPct: Math.max(0, Number(data?.settings?.targetProfitPct ?? 50) || 0)
                },
                perfumes: data.perfumes || {}
            };
            persistPrivateCosts();
            adminCostsUnsaved = false;
            updateCostsUnsavedUI();
            syncGlobalCostsInputs();
            renderAdminCostsView();
            showToast('¡Costos privados importados con éxito!');
        } catch (err) {
            showToast('Archivo de costos privados inválido.');
        }
    };
    reader.readAsText(file);
}
