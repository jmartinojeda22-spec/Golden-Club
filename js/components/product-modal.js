/**
 * Componente visual del modal de detalle de producto:
 * - Selector de medida (Decant 5ml, Decant 10ml y Botella Sellada) validado sobre el pozo unificado en mililitros (stockMl) y stockSellado.
 * - Muestra estados claros ("Stock disponible", "Stock limitado", "Sin stock") sin exponer números exactos al cliente.
 * - Valida los ml combinados que el cliente ya tenga cargados en el carrito para ese mismo perfume.
 */
let modalQuantity = 1;

function updateMostChosenBadge(perfumeId) {
    const targetId = perfumeId || (AppState.currentPerfume ? AppState.currentPerfume.id : 'afnan-9pm-night-out');
    const badge5 = document.getElementById('badge-5ml');
    const badge10 = document.getElementById('badge-10ml');
    if (!badge5 || !badge10) return;

    const perfume = (AppState.currentPerfume && AppState.currentPerfume.id === targetId)
        ? AppState.currentPerfume
        : (AppState.perfumes || []).find(p => p.id === targetId);

    if (perfume && (perfume.popularSize === '5ml' || perfume.popularSize === '10ml')) {
        if (perfume.popularSize === '5ml') {
            badge5.classList.remove('hidden');
            badge10.classList.add('hidden');
        } else {
            badge10.classList.remove('hidden');
            badge5.classList.add('hidden');
        }
        return;
    }

    const counts = getSelectionCountsForPerfume(targetId);
    if (counts['5ml'] > counts['10ml']) {
        badge5.classList.remove('hidden');
        badge10.classList.add('hidden');
    } else {
        badge10.classList.remove('hidden');
        badge5.classList.add('hidden');
    }
}

function renderModalOptionBadge(elId, perfume, size) {
    const el = document.getElementById(elId);
    if (!el || !perfume) return;

    const cap = getRemainingCapacityForSize(perfume, size);

    if (size === 'sealed') {
        if (cap.totalUnits <= 0) {
            el.textContent = 'Por encargo';
            el.className = 'text-[9px] font-heading font-semibold text-gray-500';
        } else if (cap.maxAdditionalUnits <= 0) {
            el.textContent = 'En tu carrito';
            el.className = 'text-[9px] font-heading font-bold text-amber-700';
        } else {
            el.textContent = 'Disponible';
            el.className = 'text-[9px] font-heading font-semibold text-emerald-700';
        }
        return;
    }

    if (cap.totalMl <= 0) {
        el.textContent = 'Sin stock';
        el.className = 'text-[9px] font-heading font-bold text-red-600';
    } else if (cap.totalMl < cap.reqMl) {
        el.textContent = 'Sin ml suficientes';
        el.className = 'text-[9px] font-heading font-bold text-amber-700';
    } else if (cap.maxAdditionalUnits <= 0) {
        el.textContent = 'En tu carrito';
        el.className = 'text-[9px] font-heading font-bold text-amber-700';
    } else if (cap.totalMl < 25) {
        el.textContent = 'Stock limitado';
        el.className = 'text-[9px] font-heading font-bold text-amber-700';
    } else {
        el.textContent = 'Stock disponible';
        el.className = 'text-[9px] font-heading font-semibold text-emerald-700';
    }
}

function renderAllModalOptionBadges(perfume) {
    renderModalOptionBadge('modal-stock-5ml', perfume, '5ml');
    renderModalOptionBadge('modal-stock-10ml', perfume, '10ml');
    if (perfume && perfume.sealedPrice) {
        renderModalOptionBadge('modal-stock-sealed', perfume, 'sealed');
    }
}

function pickInitialAvailableSize(perfume) {
    const counts = getSelectionCountsForPerfume(perfume.id);
    const preferred = (perfume.popularSize === '5ml' || perfume.popularSize === '10ml')
        ? perfume.popularSize
        : (counts['5ml'] > counts['10ml'] ? '5ml' : '10ml');

    const order = [preferred, '10ml', '5ml', 'sealed'];
    for (let i = 0; i < order.length; i++) {
        const candidate = order[i];
        if (candidate === 'sealed' && !perfume.sealedPrice) continue;
        if (getRemainingCapacityForSize(perfume, candidate).maxAdditionalUnits > 0) {
            return candidate;
        }
    }
    return preferred;
}

function openProductModal(perfumeId) {
    AppState.perfumes = loadPerfumesCatalog();
    const perfume = AppState.perfumes.find(p => p.id === perfumeId);
    if (!perfume) return;

    AppState.currentPerfume = perfume;
    modalQuantity = 1;

    document.getElementById('modal-gender-badge').textContent = perfume.genderLabel;
    document.getElementById('modal-brand').textContent = perfume.brand;
    document.getElementById('modal-title').textContent = perfume.name;
    document.getElementById('modal-notes').textContent = perfume.notes;

    const directWaMsg = `Hola Golden Club! Me interesa consultar por el perfume ${perfume.name}.`;
    document.getElementById('modal-direct-wa').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(directWaMsg)}`;

    document.getElementById('modal-price-5ml').textContent = formatARS(perfume.price5ml);
    document.getElementById('modal-price-10ml').textContent = formatARS(perfume.price10ml);
    document.getElementById('modal-bottle-container').innerHTML = renderProductVisual(perfume);

    // Opción Botella Sellada (si tiene precio cargado)
    const sealedBtn = document.getElementById('btn-size-sealed');
    if (sealedBtn) {
        if (perfume.sealedPrice) {
            sealedBtn.classList.remove('hidden');
            document.getElementById('modal-price-sealed').textContent = formatARS(perfume.sealedPrice);
        } else {
            sealedBtn.classList.add('hidden');
        }
    }

    renderAllModalOptionBadges(perfume);

    // Oculta panel de Mercado Pago inicialmente
    document.getElementById('mp-panel').classList.add('hidden');

    // Actualiza insignia "Más elegido"
    updateMostChosenBadge(perfume.id);

    // Preselecciona la medida más elegida que tenga ml/unidades disponibles
    const initialSize = pickInitialAvailableSize(perfume);
    applySizeUI(initialSize);

    document.getElementById('product-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeProductModal() {
    document.getElementById('product-modal').classList.add('hidden');
    document.body.style.overflow = '';
}

function handleBackdropClick(event) {
    if (event.target.id === 'product-modal') {
        closeProductModal();
    }
}

function styleSizeOptionButton(btn, icon, isSelected, canSelectMore, isFullWidth) {
    if (!btn || !icon) return;
    const widthAndPadding = isFullWidth ? 'w-full px-3 py-2 rounded-xl' : 'p-2.5 sm:p-3 rounded-xl';

    if (!canSelectMore) {
        btn.className = `relative ${widthAndPadding} border-2 ${isSelected ? 'border-amber-400 bg-amber-50/50' : 'border-gray-200 bg-gray-50/80'} text-left transition-all duration-200 focus:outline-none opacity-65`;
        icon.className = 'w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center shrink-0';
        icon.querySelector('i').classList.add('hidden');
        return;
    }

    if (isSelected) {
        btn.className = `relative ${widthAndPadding} border-2 border-gold bg-gold/10 text-left transition-all duration-200 focus:outline-none shadow-sm`;
        icon.className = 'w-4 h-4 rounded-full bg-obsidian text-gold flex items-center justify-center shrink-0';
        icon.querySelector('i').classList.remove('hidden');
    } else {
        btn.className = `relative ${widthAndPadding} border-2 border-gray-200 bg-white text-left transition-all duration-200 focus:outline-none hover:border-gray-300`;
        icon.className = 'w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center shrink-0';
        icon.querySelector('i').classList.add('hidden');
    }
}

function updateModalPricingAndActions() {
    const perfume = AppState.currentPerfume;
    if (!perfume) return;

    renderAllModalOptionBadges(perfume);

    const size = AppState.activeSize;
    const sizeLabel = getSizeLabel(size);
    const unitPrice = getPriceForSize(perfume, size);
    const cap = getRemainingCapacityForSize(perfume, size);
    const maxUnitsCanAdd = cap.maxAdditionalUnits;

    if (maxUnitsCanAdd <= 0) {
        modalQuantity = 0;
    } else {
        modalQuantity = Math.min(Math.max(1, modalQuantity), maxUnitsCanAdd);
    }

    const effectiveQty = modalQuantity > 0 ? modalQuantity : 1;
    const totalPrice = unitPrice * effectiveQty;
    const formattedUnit = formatARS(unitPrice);
    const formattedTotal = formatARS(totalPrice);

    // Controles de cantidad y etiqueta de estado (sin números exactos)
    const qtyValEl = document.getElementById('modal-qty-value');
    const qtyMinusBtn = document.getElementById('modal-qty-minus');
    const qtyPlusBtn = document.getElementById('modal-qty-plus');
    const stockHintEl = document.getElementById('modal-stock-hint');

    if (qtyValEl) qtyValEl.textContent = modalQuantity;
    if (qtyMinusBtn) qtyMinusBtn.disabled = modalQuantity <= 1;
    if (qtyPlusBtn) qtyPlusBtn.disabled = maxUnitsCanAdd <= 0 || modalQuantity >= maxUnitsCanAdd;

    if (stockHintEl) {
        if (cap.isDecant) {
            if (cap.totalMl <= 0) {
                stockHintEl.textContent = 'Sin stock para decants';
                stockHintEl.className = 'text-[10px] font-heading font-bold text-red-600 block';
            } else if (cap.totalMl < cap.reqMl || maxUnitsCanAdd <= 0) {
                stockHintEl.textContent = 'No hay suficientes ml disponibles para esta medida';
                stockHintEl.className = 'text-[10px] font-heading font-bold text-amber-700 block';
            } else if (cap.totalMl < 25) {
                stockHintEl.textContent = 'Stock limitado';
                stockHintEl.className = 'text-[10px] font-heading font-bold text-amber-700 block';
            } else {
                stockHintEl.textContent = 'Stock disponible';
                stockHintEl.className = 'text-[10px] font-heading font-semibold text-emerald-700 block';
            }
        } else {
            if (cap.totalUnits <= 0) {
                stockHintEl.textContent = 'Botella sellada por encargo (consultar)';
                stockHintEl.className = 'text-[10px] font-heading font-semibold text-gray-500 block';
            } else if (maxUnitsCanAdd <= 0) {
                stockHintEl.textContent = 'Ya tenés la botella disponible en tu carrito';
                stockHintEl.className = 'text-[10px] font-heading font-bold text-amber-700 block';
            } else {
                stockHintEl.textContent = 'Botella sellada disponible';
                stockHintEl.className = 'text-[10px] font-heading font-semibold text-emerald-700 block';
            }
        }
    }

    // Resumen de selección y total
    const qtyPrefix = modalQuantity > 1 ? `${modalQuantity}x ` : '';
    document.getElementById('summary-selection').textContent = `${qtyPrefix}${sizeLabel} - ${perfume.name}`;
    document.getElementById('summary-price').textContent = formattedTotal;
    document.getElementById('mp-badge-price').textContent = formattedTotal;

    // Botón principal: Agregar al carrito
    const addBtn = document.getElementById('btn-add-to-cart');
    const addBtnLabel = document.getElementById('btn-add-to-cart-label');
    if (addBtn && addBtnLabel) {
        if (maxUnitsCanAdd > 0) {
            addBtn.disabled = false;
            addBtn.className = 'w-full py-3 px-4 rounded-xl bg-obsidian hover:bg-gold text-gold hover:text-obsidian border border-gold font-heading font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-luxury transition-all duration-200 cursor-pointer';
            addBtnLabel.textContent = `Agregar al carrito · ${formattedTotal}`;
        } else {
            addBtn.disabled = true;
            addBtn.className = 'w-full py-3 px-4 rounded-xl bg-gray-200 text-gray-500 border border-gray-300 font-heading font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed';
            if (cap.isDecant) {
                addBtnLabel.textContent = cap.totalMl <= 0
                    ? 'Sin stock disponible'
                    : 'No hay suficientes ml disponibles';
            } else {
                addBtnLabel.textContent = cap.totalUnits <= 0
                    ? 'Consultar botella sellada por WhatsApp'
                    : 'Máximo disponible en tu carrito';
            }
        }
    }

    // Botón secundario discreto: Compra rápida solo de este producto por WhatsApp
    const waBtn = document.getElementById('btn-whatsapp-order');
    const hasBaseAvailability = cap.isDecant ? (cap.totalMl >= cap.reqMl) : (cap.totalUnits > 0);
    const qtyText = effectiveQty > 1 ? `${effectiveQty} unidades de ` : '';
    const orderMsg = `Hola Golden Club! Quiero pedir ${qtyText}${sizeLabel} de ${perfume.name} (${effectiveQty > 1 ? `${formattedUnit} c/u = ${formattedTotal}` : formattedTotal}).`;
    if (waBtn) {
        if (hasBaseAvailability) {
            waBtn.href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(orderMsg)}`;
            waBtn.classList.remove('opacity-50', 'pointer-events-none');
        } else {
            waBtn.href = '#';
            waBtn.classList.add('opacity-50', 'pointer-events-none');
        }
    }

    const receiptMsg = `Hola Golden Club! Ya transferí ${formattedTotal} al alias ${MP_ALIAS} por ${qtyText}${sizeLabel} de ${perfume.name}. Adjunto mi comprobante:`;
    document.getElementById('mp-send-receipt-link').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(receiptMsg)}`;
}

function applySizeUI(size) {
    if (!AppState.currentPerfume) return;

    const perfume = AppState.currentPerfume;
    AppState.activeSize = size;
    modalQuantity = 1;

    styleSizeOptionButton(
        document.getElementById('btn-size-5ml'),
        document.getElementById('check-icon-5ml'),
        size === '5ml',
        getRemainingCapacityForSize(perfume, '5ml').maxAdditionalUnits > 0,
        false
    );
    styleSizeOptionButton(
        document.getElementById('btn-size-10ml'),
        document.getElementById('check-icon-10ml'),
        size === '10ml',
        getRemainingCapacityForSize(perfume, '10ml').maxAdditionalUnits > 0,
        false
    );
    if (perfume.sealedPrice) {
        styleSizeOptionButton(
            document.getElementById('btn-size-sealed'),
            document.getElementById('check-icon-sealed'),
            size === 'sealed',
            getRemainingCapacityForSize(perfume, 'sealed').maxAdditionalUnits > 0,
            true
        );
    }

    updateModalPricingAndActions();
}

function selectDecantSize(size) {
    if (!AppState.currentPerfume) return;
    const perfume = AppState.currentPerfume;
    const cap = getRemainingCapacityForSize(perfume, size);

    if (cap.maxAdditionalUnits <= 0) {
        if (cap.isDecant) {
            showToast(cap.totalMl <= 0
                ? 'Este perfume se encuentra sin stock para decants.'
                : 'No hay suficientes ml disponibles para esta medida.');
        } else {
            showToast(cap.totalUnits <= 0
                ? 'Botella sellada disponible únicamente por encargo.'
                : 'Ya agregaste las unidades disponibles en tu carrito.');
        }
    } else if (size === '5ml' || size === '10ml') {
        recordSelection(perfume.id, size);
    }

    applySizeUI(size);
}

function changeModalQuantity(delta) {
    const perfume = AppState.currentPerfume;
    if (!perfume) return;
    const cap = getRemainingCapacityForSize(perfume, AppState.activeSize);

    if (cap.maxAdditionalUnits <= 0) {
        showToast(cap.isDecant
            ? 'No hay suficientes ml disponibles para esta medida.'
            : 'No hay unidades disponibles para agregar.');
        return;
    }

    const next = modalQuantity + delta;
    if (next < 1) return;
    if (next > cap.maxAdditionalUnits) {
        showToast(cap.isDecant
            ? 'No hay suficientes ml disponibles para sumar más unidades de esta medida.'
            : 'No hay más unidades de botella sellada disponibles.');
        return;
    }

    modalQuantity = next;
    updateModalPricingAndActions();
}

function addCurrentSelectionToCart() {
    const perfume = AppState.currentPerfume;
    if (!perfume) return;

    const result = addItemToCart(perfume.id, AppState.activeSize, modalQuantity);
    if (!result.ok) {
        showToast(result.reason || 'No hay suficientes ml disponibles para esta medida.');
        updateModalPricingAndActions();
        return;
    }

    closeProductModal();
    showToast(`¡Agregado al carrito: ${result.addedQty}x ${result.sizeLabel} - ${result.perfumeName}!`);
}

function toggleMercadoPagoPanel() {
    const panel = document.getElementById('mp-panel');
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function copyAliasToClipboard() {
    const textToCopy = MP_ALIAS;
    const temp = document.createElement('textarea');
    temp.value = textToCopy;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);

    const btnLabel = document.getElementById('copy-btn-label');
    btnLabel.textContent = '¡Copiado!';
    showToast('¡Alias goldenclubmp copiado al portapapeles!');

    setTimeout(() => {
        btnLabel.textContent = 'Copiar Alias';
    }, 2500);
}
