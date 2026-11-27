/**
 * Componente visual del modal de detalle de producto:
 * - Selector de medida (Decant 5ml, Decant 10ml y Botella Sellada) con validación de stock real.
 * - Selector de cantidad con tope según stock disponible (descontando unidades ya en el carrito).
 * - Botón principal "Agregar al carrito" y opción secundaria de compra rápida por WhatsApp / Mercado Pago.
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

function renderOptionStockBadge(elId, stockCount) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (stockCount > 0) {
        el.textContent = `Disp.: ${stockCount}`;
        el.className = 'text-[9px] font-heading font-semibold text-emerald-700';
    } else {
        el.textContent = 'Sin stock';
        el.className = 'text-[9px] font-heading font-bold text-red-600';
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
        if (getStockForSize(perfume, candidate) > 0) return candidate;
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

    // Stock visual en cada opción
    renderOptionStockBadge('modal-stock-5ml', getStockForSize(perfume, '5ml'));
    renderOptionStockBadge('modal-stock-10ml', getStockForSize(perfume, '10ml'));

    // Opción Botella Sellada (si tiene precio cargado)
    const sealedBtn = document.getElementById('btn-size-sealed');
    if (sealedBtn) {
        if (perfume.sealedPrice) {
            sealedBtn.classList.remove('hidden');
            document.getElementById('modal-price-sealed').textContent = formatARS(perfume.sealedPrice);
            renderOptionStockBadge('modal-stock-sealed', getStockForSize(perfume, 'sealed'));
        } else {
            sealedBtn.classList.add('hidden');
        }
    }

    // Oculta panel de Mercado Pago inicialmente
    document.getElementById('mp-panel').classList.add('hidden');

    // Actualiza insignia "Más elegido"
    updateMostChosenBadge(perfume.id);

    // Preselecciona la medida más elegida que tenga stock disponible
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

function getModalRemainingStock(perfume, size) {
    const totalStock = getStockForSize(perfume, size);
    const alreadyInCart = typeof getCartItemQuantity === 'function'
        ? getCartItemQuantity(perfume.id, size)
        : 0;
    return {
        totalStock,
        alreadyInCart,
        remaining: Math.max(0, totalStock - alreadyInCart)
    };
}

function styleSizeOptionButton(btn, icon, isSelected, hasStock, isFullWidth) {
    if (!btn || !icon) return;
    const widthAndPadding = isFullWidth ? 'w-full px-3 py-2 rounded-xl' : 'p-2.5 sm:p-3 rounded-xl';

    if (!hasStock) {
        btn.className = `relative ${widthAndPadding} border-2 ${isSelected ? 'border-red-300 bg-red-50/40' : 'border-gray-200 bg-gray-50/80'} text-left transition-all duration-200 focus:outline-none opacity-75`;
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

    const size = AppState.activeSize;
    const sizeLabel = getSizeLabel(size);
    const unitPrice = getPriceForSize(perfume, size);
    const { totalStock, alreadyInCart, remaining } = getModalRemainingStock(perfume, size);

    if (remaining <= 0) {
        modalQuantity = 0;
    } else {
        modalQuantity = Math.min(Math.max(1, modalQuantity), remaining);
    }

    const effectiveQty = modalQuantity > 0 ? modalQuantity : 1;
    const totalPrice = unitPrice * effectiveQty;
    const formattedUnit = formatARS(unitPrice);
    const formattedTotal = formatARS(totalPrice);

    // Controles de cantidad y texto de stock disponible
    const qtyValEl = document.getElementById('modal-qty-value');
    const qtyMinusBtn = document.getElementById('modal-qty-minus');
    const qtyPlusBtn = document.getElementById('modal-qty-plus');
    const stockHintEl = document.getElementById('modal-stock-hint');

    if (qtyValEl) qtyValEl.textContent = modalQuantity;
    if (qtyMinusBtn) qtyMinusBtn.disabled = modalQuantity <= 1;
    if (qtyPlusBtn) qtyPlusBtn.disabled = remaining <= 0 || modalQuantity >= remaining;

    if (stockHintEl) {
        if (totalStock <= 0) {
            stockHintEl.textContent = `Sin stock en ${sizeLabel}`;
            stockHintEl.className = 'text-[10px] font-heading font-bold text-red-600';
        } else if (remaining <= 0) {
            stockHintEl.textContent = `Ya tenés el máximo (${totalStock}) en tu carrito`;
            stockHintEl.className = 'text-[10px] font-heading font-bold text-amber-600';
        } else if (alreadyInCart > 0) {
            stockHintEl.textContent = `Disp.: ${remaining} (${alreadyInCart} en carrito)`;
            stockHintEl.className = 'text-[10px] font-heading font-semibold text-emerald-700';
        } else {
            stockHintEl.textContent = `Stock disponible: ${totalStock}`;
            stockHintEl.className = 'text-[10px] font-heading font-semibold text-gray-500';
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
        if (remaining > 0) {
            addBtn.disabled = false;
            addBtn.className = 'w-full py-3 px-4 rounded-xl bg-obsidian hover:bg-gold text-gold hover:text-obsidian border border-gold font-heading font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-luxury transition-all duration-200 cursor-pointer';
            addBtnLabel.textContent = `Agregar al carrito · ${formattedTotal}`;
        } else {
            addBtn.disabled = true;
            addBtn.className = 'w-full py-3 px-4 rounded-xl bg-gray-200 text-gray-500 border border-gray-300 font-heading font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed';
            addBtnLabel.textContent = totalStock <= 0 ? 'Sin stock en esta medida' : 'Máximo stock ya en carrito';
        }
    }

    // Botón secundario discreto: Compra rápida solo de este producto por WhatsApp
    const waBtn = document.getElementById('btn-whatsapp-order');
    const qtyText = effectiveQty > 1 ? `${effectiveQty} unidades de ` : '';
    const orderMsg = `Hola Golden Club! Quiero pedir ${qtyText}${sizeLabel} de ${perfume.name} (${effectiveQty > 1 ? `${formattedUnit} c/u = ${formattedTotal}` : formattedTotal}).`;
    if (waBtn) {
        if (totalStock > 0) {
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
        getStockForSize(perfume, '5ml') > 0,
        false
    );
    styleSizeOptionButton(
        document.getElementById('btn-size-10ml'),
        document.getElementById('check-icon-10ml'),
        size === '10ml',
        getStockForSize(perfume, '10ml') > 0,
        false
    );
    if (perfume.sealedPrice) {
        styleSizeOptionButton(
            document.getElementById('btn-size-sealed'),
            document.getElementById('check-icon-sealed'),
            size === 'sealed',
            getStockForSize(perfume, 'sealed') > 0,
            true
        );
    }

    updateModalPricingAndActions();
}

function selectDecantSize(size) {
    if (!AppState.currentPerfume) return;
    if (size === '5ml' || size === '10ml') {
        recordSelection(AppState.currentPerfume.id, size);
    }
    applySizeUI(size);
}

function changeModalQuantity(delta) {
    const perfume = AppState.currentPerfume;
    if (!perfume) return;
    const { remaining, totalStock } = getModalRemainingStock(perfume, AppState.activeSize);
    if (remaining <= 0) {
        showToast(totalStock <= 0 ? 'Sin stock en esta medida.' : `Ya alcanzaste el stock máximo (${totalStock}) en tu carrito.`);
        return;
    }

    const next = modalQuantity + delta;
    if (next < 1) return;
    if (next > remaining) {
        showToast(`Solo quedan ${remaining} unidades disponibles para agregar.`);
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
        showToast(result.reason || 'No se pudo agregar al carrito.');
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
