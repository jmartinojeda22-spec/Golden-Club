/**
 * Componente visual del catálogo público (Vista Cliente):
 * Filtros combinables por género (Todos, Hombre, Mujer + soporte Unisex), por marca dinámica y ordenamiento.
 */
function getNormalizedBrandKey(rawBrand) {
    return String(rawBrand || '')
        .replace(/\s+/g, ' ')
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

function formatBrandDisplayLabel(rawBrand, normalizedKey) {
    const collapsed = String(rawBrand || '').replace(/\s+/g, ' ').trim();
    if (!collapsed) return '';

    if (typeof KNOWN_PERFUME_BRANDS !== 'undefined' && Array.isArray(KNOWN_PERFUME_BRANDS)) {
        const canonical = KNOWN_PERFUME_BRANDS.find(b => getNormalizedBrandKey(b) === normalizedKey);
        if (canonical) return canonical;
    }

    const isAllUpper = collapsed.length > 3 && collapsed === collapsed.toUpperCase();
    const isAllLower = collapsed === collapsed.toLowerCase();
    if (isAllUpper || isAllLower) {
        return collapsed
            .split(' ')
            .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
            .join(' ');
    }
    return collapsed;
}

function getUniqueCatalogBrands(perfumes) {
    const brandMap = new Map();

    (perfumes || []).forEach(perfume => {
        const rawBrand = extractBrandFromPerfume(perfume);
        const key = getNormalizedBrandKey(rawBrand);
        if (!key) return;
        if (!brandMap.has(key)) {
            brandMap.set(key, formatBrandDisplayLabel(rawBrand, key));
        }
    });

    const sortedBrands = Array.from(brandMap.entries())
        .map(([key, label]) => ({ key, label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }));

    return [{ key: 'ALL', label: 'Todas las marcas' }, ...sortedBrands];
}

function matchesBrandFilter(perfume, activeBrandKey) {
    if (!activeBrandKey || activeBrandKey === 'ALL') return true;
    const perfumeBrandKey = getNormalizedBrandKey(extractBrandFromPerfume(perfume));
    return perfumeBrandKey === activeBrandKey;
}

function escapeHtmlAttr(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/\x22/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderBrandFilterBar(perfumes) {
    const barEl = document.getElementById('catalog-brand-bar');
    if (!barEl) return;

    const brands = getUniqueCatalogBrands(perfumes);
    const activeExists = brands.some(b => b.key === AppState.activeBrand);
    if (!activeExists) {
        AppState.activeBrand = 'ALL';
    }

    const activeBtnCls = 'shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full font-heading font-bold text-xs tracking-wide transition-all duration-200 border bg-obsidian text-gold border-gold shadow-sm cursor-pointer';
    const inactiveBtnCls = 'shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full font-heading font-semibold text-xs tracking-wide transition-all duration-200 border bg-alabaster text-obsidian border-gray-200/90 hover:border-gold hover:bg-white cursor-pointer';

    barEl.innerHTML = brands.map(brand => {
        const isActive = brand.key === (AppState.activeBrand || 'ALL');
        const safeKey = escapeHtmlAttr(brand.key);
        const safeLabel = escapeHtmlAttr(brand.label);
        return `<button type="button" data-brand-key="${safeKey}" aria-pressed="${isActive}" onclick="filterCatalogByBrand(this.dataset.brandKey)" class="${isActive ? activeBtnCls : inactiveBtnCls}">${safeLabel}</button>`;
    }).join('');
}

function matchesGenderFilter(perfume, filter) {
    if (filter === 'Todos') return true;

    const gender = (perfume.gender || '').toLowerCase().trim();
    const label = (perfume.genderLabel || '').toLowerCase().trim();
    const isUnisex = gender.includes('unisex') || label.includes('unisex');

    if (filter === 'Hombre') {
        return isUnisex || gender === 'masculinos' || gender === 'masculino' || gender === 'hombre' || label === 'masculino' || label === 'hombre';
    }

    if (filter === 'Mujer') {
        return isUnisex || gender === 'femeninos' || gender === 'femenino' || gender === 'mujer' || label === 'femenino' || label === 'mujer';
    }

    return true;
}

function sortPerfumesList(list, sortBy) {
    const sorted = [...list];

    if (sortBy === 'price-asc') {
        sorted.sort((a, b) => {
            const priceA = typeof a.price5ml === 'number' ? a.price5ml : (a.price10ml || 0);
            const priceB = typeof b.price5ml === 'number' ? b.price5ml : (b.price10ml || 0);
            if (priceA !== priceB) return priceA - priceB;
            return comparePerfumesAlphabetically(a, b);
        });
        return sorted;
    }

    if (sortBy === 'bestsellers') {
        sorted.sort((a, b) => {
            const bestCmp = Number(Boolean(b.bestSeller)) - Number(Boolean(a.bestSeller));
            if (bestCmp !== 0) return bestCmp;
            return comparePerfumesAlphabetically(a, b);
        });
        return sorted;
    }

    // Orden alfabético automático por marca (A - Z) y nombre del perfume (A - Z)
    sorted.sort(comparePerfumesAlphabetically);
    return sorted;
}

function createProductCardHtml(perfume) {
    const waEnquiryMsg = `Hola Golden Club! Me interesa consultar por el perfume ${perfume.name}.`;
    const waUrl = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(waEnquiryMsg)}`;
    const decantStatus = getDecantStockStatus(perfume);
    const sealedStatus = getSealedStockStatus(perfume);
    const brandDisplay = extractBrandFromPerfume(perfume);
    const is5mlPopular = perfume.popularSize === '5ml';
    const is10mlPopular = perfume.popularSize === '10ml';

    const newBadgeHtml = perfume.isNew
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-red-600 text-white border border-red-700/80 font-heading font-extrabold text-[10px] uppercase tracking-wider shadow-sm leading-tight">
               NUEVO
           </span>`
        : '';

    let stockBadgeHtml;
    if (decantStatus.code === 'available') {
        stockBadgeHtml = `<span class="text-[11px] font-heading font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
               <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
               Stock disponible
           </span>`;
    } else if (decantStatus.code === 'limited') {
        stockBadgeHtml = `<span class="text-[11px] font-heading font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1.5 shadow-sm">
               <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
               Stock limitado
           </span>`;
    } else {
        stockBadgeHtml = `<span class="text-[11px] font-heading font-semibold px-2.5 py-1 rounded-full bg-red-50 text-red-600 border border-red-200 flex items-center gap-1.5">
               <span class="w-1.5 h-1.5 rounded-full bg-red-400"></span>
               Sin stock
           </span>`;
    }

    const bestSellerBadgeHtml = perfume.bestSeller
        ? `<span class="text-[11px] font-heading font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gold/15 text-gold-dark border border-gold/40 flex items-center gap-1">
               <i class="fa-solid fa-star text-[9px] text-gold"></i>
               Más vendido
           </span>`
        : '';

    const sealedAvailabilityTag = sealedStatus.inStock
        ? `<span class="ml-1 text-[10px] font-heading font-bold text-emerald-700">· Disponible</span>`
        : `<span class="ml-1 text-[10px] font-heading font-medium text-gray-400">· Por encargo</span>`;

    const sealedHtml = perfume.sealedPrice
        ? `<div class="pt-1">
               <span class="text-xs text-gray-500">
                   Botella sellada: <strong class="text-obsidian font-heading font-bold">${formatARS(perfume.sealedPrice)}</strong>${sealedAvailabilityTag}
               </span>
           </div>`
        : '';

    const popularSizePillHtml = `
        <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gold/25 border border-gold/50 text-[9px] font-heading font-extrabold uppercase tracking-wide text-gold-dark leading-none whitespace-nowrap">
            <i class="fa-solid fa-star text-[8px] text-gold"></i>
            <span>Más elegido</span>
        </span>
    `;

    return `
        <article class="perfume-card bg-white rounded-3xl p-6 sm:p-7 border border-gray-200/90 shadow-luxury hover:shadow-luxury-hover hover:border-gold/60 flex flex-col justify-between relative group">
            <!-- Top Badges & WhatsApp Direct -->
            <div class="flex items-center justify-between gap-2 mb-4">
                <div class="flex items-center gap-2 flex-wrap">
                    ${newBadgeHtml}
                    <span class="text-[11px] font-heading font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-alabaster border border-gray-200 text-obsidian">
                        ${perfume.genderLabel}
                    </span>
                    ${stockBadgeHtml}
                    ${bestSellerBadgeHtml}
                </div>

                <!-- WhatsApp Direct In-Card Button -->
                <a href="${waUrl}" target="_blank" rel="noopener noreferrer"
                   onclick="event.stopPropagation()"
                   class="w-9 h-9 rounded-full bg-[#25D366]/15 hover:bg-[#25D366] text-[#25D366] hover:text-white border border-[#25D366]/30 flex items-center justify-center transition-all duration-300 shadow-sm shrink-0"
                   title="Consultar por ${perfume.name} en WhatsApp">
                    <i class="fa-brands fa-whatsapp text-lg"></i>
                </a>
            </div>

            <!-- Main Perfume Info & Product Image -->
            <div onclick="openProductModal('${perfume.id}')" class="cursor-pointer grid grid-cols-1 sm:grid-cols-12 gap-5 items-center my-2">
                <div class="sm:col-span-5 flex justify-center">
                    <div class="w-44 h-44 rounded-2xl bg-white border border-gray-100 p-2 flex items-center justify-center group-hover:border-gold/50 transition-colors overflow-hidden shadow-inner">
                        ${renderProductVisual(perfume)}
                    </div>
                </div>
                <div class="sm:col-span-7 space-y-2 text-center sm:text-left">
                    <div class="flex items-center justify-center sm:justify-start">
                        <span class="inline-flex items-center text-[11px] font-heading font-extrabold uppercase tracking-[0.18em] text-gold-dark bg-gold/10 border border-gold/30 px-2.5 py-0.5 rounded-full">
                            ${brandDisplay}
                        </span>
                    </div>
                    <h3 class="font-heading font-extrabold text-xl text-obsidian group-hover:text-gold-dark transition-colors leading-snug">
                        ${perfume.name}
                    </h3>
                    <p class="text-xs text-gray-600 line-clamp-3 leading-relaxed">
                        ${perfume.notes}
                    </p>
                    ${sealedHtml}
                </div>
            </div>

            <div>
                <!-- Price Preview & Modal Trigger Button -->
                <div class="mt-6 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-2 flex-wrap">
                        <div class="px-3 py-1.5 rounded-xl ${is5mlPopular ? 'bg-gold/15 border border-gold shadow-sm' : 'bg-alabaster border border-gray-200'} text-left">
                            <div class="flex items-center gap-1.5">
                                <span class="text-[10px] font-heading uppercase ${is5mlPopular ? 'text-gold-dark font-bold' : 'text-gray-500'}">5ml</span>
                                ${is5mlPopular ? popularSizePillHtml : ''}
                            </div>
                            <span class="font-heading font-extrabold text-sm text-obsidian">${formatARS(perfume.price5ml)}</span>
                        </div>
                        <div class="px-3 py-1.5 rounded-xl ${is10mlPopular ? 'bg-gold/15 border border-gold shadow-sm' : 'bg-gold/10 border border-gold/40'} text-left">
                            <div class="flex items-center gap-1.5">
                                <span class="text-[10px] font-heading uppercase text-gold-dark font-bold">10ml</span>
                                ${is10mlPopular ? popularSizePillHtml : ''}
                            </div>
                            <span class="font-heading font-extrabold text-sm text-obsidian">${formatARS(perfume.price10ml)}</span>
                        </div>
                    </div>

                    <button onclick="openProductModal('${perfume.id}')" type="button"
                            class="px-5 py-2.5 rounded-xl bg-obsidian text-white font-heading font-bold text-xs uppercase tracking-wider group-hover:bg-gold group-hover:text-obsidian transition-colors flex items-center gap-2">
                        <span>Elegir Medida</span>
                        <i class="fa-solid fa-chevron-right text-[10px]"></i>
                    </button>
                </div>
            </div>
        </article>
    `;
}

function renderCatalog() {
    AppState.perfumes = loadPerfumesCatalog();
    const grid = document.getElementById('catalog-grid');
    if (!grid) return;

    // Actualiza estilos de los botones pill de género
    ['Todos', 'Hombre', 'Mujer'].forEach(tab => {
        const btn = document.getElementById('tab-' + tab);
        if (!btn) return;
        if (tab === AppState.activeFilter) {
            btn.className = 'catalog-tab flex-1 sm:flex-none px-5 py-2.5 rounded-full font-heading font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 border bg-obsidian text-gold border-gold shadow-sm';
        } else {
            btn.className = 'catalog-tab flex-1 sm:flex-none px-5 py-2.5 rounded-full font-heading font-semibold text-xs sm:text-sm uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 border bg-white text-obsidian border-gray-200 hover:border-gold';
        }
    });

    // Sincroniza selector de ordenamiento
    const sortSelect = document.getElementById('catalog-sort');
    if (sortSelect && sortSelect.value !== AppState.activeSort) {
        sortSelect.value = AppState.activeSort;
    }

    // Genera y actualiza la barra horizontal dinámica de marcas
    renderBrandFilterBar(AppState.perfumes);

    const filtered = AppState.perfumes.filter(p =>
        matchesGenderFilter(p, AppState.activeFilter) &&
        matchesBrandFilter(p, AppState.activeBrand)
    );
    const ordered = sortPerfumesList(filtered, AppState.activeSort);

    if (ordered.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full text-center py-12 px-6 rounded-3xl bg-alabaster border border-gray-200 space-y-2">
                <i class="fa-solid fa-spray-can-sparkles text-2xl text-gold"></i>
                <p class="font-heading font-bold text-obsidian text-base">No hay fragancias para esta combinación de filtros por el momento.</p>
                <button type="button" onclick="resetCatalogFilters()" class="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-obsidian text-gold border border-gold font-heading font-bold text-xs uppercase tracking-wider">
                    Ver todo el catálogo
                </button>
            </div>
        `;
        return;
    }

    grid.innerHTML = ordered.map(createProductCardHtml).join('');
}

function filterCatalog(category) {
    AppState.activeFilter = category;
    renderCatalog();
}

function filterCatalogByBrand(brandKey) {
    AppState.activeBrand = brandKey || 'ALL';
    renderCatalog();
}

function resetCatalogFilters() {
    AppState.activeFilter = 'Todos';
    AppState.activeBrand = 'ALL';
    renderCatalog();
}

function sortCatalog(sortBy) {
    AppState.activeSort = sortBy;
    renderCatalog();
}
