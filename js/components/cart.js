/**
 * Sistema completo de Carrito de Compras — Golden Club
 * - Persistencia en localStorage (ítems y forma de entrega).
 * - Validación estricta contra el stock real por medida (5ml, 10ml, Sellado).
 * - Botón flotante negro/dorado + panel lateral con pedido unificado por WhatsApp.
 */
const CART_STORAGE_KEY = (window.STORE_CONFIG && window.STORE_CONFIG.storageKeys && window.STORE_CONFIG.storageKeys.cart)
    || 'golden_club_cart_v1';
const CART_DELIVERY_KEY = (window.STORE_CONFIG && window.STORE_CONFIG.storageKeys && window.STORE_CONFIG.storageKeys.cartDelivery)
    || 'golden_club_cart_delivery_v1';

const DELIVERY_OPTIONS = {
    villaAngela: 'Retiro / Entrega en Villa Ángela',
    correoArgentino: 'Envío por Correo Argentino'
};

let cartItems = [];
let cartDeliveryMethod = DELIVERY_OPTIONS.villaAngela;

function getSizeLabel(size) {
    if (size === '5ml') return 'Decant 5ml';
    if (size === '10ml') return 'Decant 10ml';
    if (size === 'sealed') return 'Botella Sellada';
    return size;
}

function getSizeMlRequirement(size) {
    if (size === '5ml') return 5;
    if (size === '10ml') return 10;
    return 0;
}

function getStockForSize(perfume, size) {
    if (!perfume) return 0;
    if (size === '5ml') return Math.floor(getPerfumeStockMl(perfume) / 5);
    if (size === '10ml') return Math.floor(getPerfumeStockMl(perfume) / 10);
    if (size === 'sealed') return getPerfumeStockSellado(perfume);
    return 0;
}

function getCartMlUsedForPerfume(perfumeId, excludeSize) {
    return cartItems.reduce((sum, item) => {
        if (item.perfumeId !== perfumeId) return sum;
        if (excludeSize && item.size === excludeSize) return sum;
        return sum + ((item.quantity || 0) * getSizeMlRequirement(item.size));
    }, 0);
}

// Calcula cuántos decants o botellas adicionales de esta medida caben según los ml/unidades restantes
function getRemainingCapacityForSize(perfume, size) {
    if (!perfume) {
        return { isDecant: size !== 'sealed', reqMl: getSizeMlRequirement(size), totalMl: 0, usedMlInCart: 0, remainingMl: 0, totalUnits: 0, usedUnits: 0, remainingUnits: 0, maxAdditionalUnits: 0 };
    }

    if (size === '5ml' || size === '10ml') {
        const reqMl = getSizeMlRequirement(size);
        const totalMl = getPerfumeStockMl(perfume);
        const usedMlInCart = getCartMlUsedForPerfume(perfume.id);
        const remainingMl = Math.max(0, totalMl - usedMlInCart);
        const maxAdditionalUnits = Math.floor(remainingMl / reqMl);
        return {
            isDecant: true,
            reqMl,
            totalMl,
            usedMlInCart,
            remainingMl,
            maxAdditionalUnits
        };
    }

    const totalUnits = getPerfumeStockSellado(perfume);
    const usedUnits = getCartItemQuantity(perfume.id, 'sealed');
    const remainingUnits = Math.max(0, totalUnits - usedUnits);
    return {
        isDecant: false,
        reqMl: 0,
        totalUnits,
        usedUnits,
        remainingUnits,
        maxAdditionalUnits: remainingUnits
    };
}

function getPriceForSize(perfume, size) {
    if (!perfume) return 0;
    if (size === '5ml') return Number(perfume.price5ml) || 0;
    if (size === '10ml') return Number(perfume.price10ml) || 0;
    if (size === 'sealed') return Number(perfume.sealedPrice) || 0;
    return 0;
}

function loadCartFromStorage() {
    try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter(item => item && item.perfumeId && (item.size === '5ml' || item.size === '10ml' || item.size === 'sealed'))
            .map(item => ({
                perfumeId: item.perfumeId,
                size: item.size,
                quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
                unitPrice: typeof item.unitPrice === 'number' && !isNaN(item.unitPrice) ? item.unitPrice : null
            }));
    } catch (e) {
        return [];
    }
}

function loadCartDeliveryFromStorage() {
    try {
        const saved = localStorage.getItem(CART_DELIVERY_KEY);
        if (saved === DELIVERY_OPTIONS.correoArgentino) return DELIVERY_OPTIONS.correoArgentino;
    } catch (e) {}
    return DELIVERY_OPTIONS.villaAngela;
}

function saveCartToStorage() {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
        localStorage.setItem(CART_DELIVERY_KEY, cartDeliveryMethod);
    } catch (e) {}
}

// Sincroniza el carrito con el catálogo vigente evaluando el pozo compartido de mililitros (stockMl) y stockSellado
function syncCartWithLiveCatalog(options) {
    const opts = options || {};
    const catalog = loadPerfumesCatalog();
    const map = {};
    catalog.forEach(p => { map[p.id] = p; });

    let changed = false;
    let removedCount = 0;
    let adjustedStockCount = 0;
    let priceChangedCount = 0;
    const usedMlByPerfume = {};
    const usedSealedByPerfume = {};
    const synced = [];

    cartItems.forEach(item => {
        const perfume = map[item.perfumeId];
        if (!perfume) {
            changed = true;
            removedCount += 1;
            return;
        }
        const livePrice = getPriceForSize(perfume, item.size);
        if (livePrice <= 0) {
            changed = true;
            removedCount += 1;
            return;
        }

        let maxUnitsForRow = 0;
        if (item.size === '5ml' || item.size === '10ml') {
            const reqMl = getSizeMlRequirement(item.size);
            const alreadyUsedMl = usedMlByPerfume[perfume.id] || 0;
            const availMl = Math.max(0, getPerfumeStockMl(perfume) - alreadyUsedMl);
            maxUnitsForRow = Math.floor(availMl / reqMl);
        } else if (item.size === 'sealed') {
            const alreadyUsedSealed = usedSealedByPerfume[perfume.id] || 0;
            maxUnitsForRow = Math.max(0, getPerfumeStockSellado(perfume) - alreadyUsedSealed);
        }

        if (maxUnitsForRow <= 0) {
            changed = true;
            removedCount += 1;
            return;
        }

        const clampedQty = Math.min(item.quantity, maxUnitsForRow);
        if (clampedQty !== item.quantity) {
            changed = true;
            adjustedStockCount += 1;
        }
        if (item.unitPrice !== null && item.unitPrice !== livePrice) {
            changed = true;
            priceChangedCount += 1;
        } else if (item.unitPrice === null) {
            changed = true;
        }

        if (item.size === '5ml' || item.size === '10ml') {
            usedMlByPerfume[perfume.id] = (usedMlByPerfume[perfume.id] || 0) + (clampedQty * getSizeMlRequirement(item.size));
        } else if (item.size === 'sealed') {
            usedSealedByPerfume[perfume.id] = (usedSealedByPerfume[perfume.id] || 0) + clampedQty;
        }

        synced.push({
            perfumeId: item.perfumeId,
            size: item.size,
            quantity: clampedQty,
            unitPrice: livePrice
        });
    });

    cartItems = synced;
    if (changed) {
        saveCartToStorage();
        updateFloatingCartBadge(false);
    }

    if (opts.notify && (removedCount > 0 || adjustedStockCount > 0 || priceChangedCount > 0)) {
        const notices = [];
        if (priceChangedCount > 0) notices.push('precios actualizados');
        if (adjustedStockCount > 0 || removedCount > 0) notices.push('disponibilidad actual');
        if (typeof showToast === 'function') {
            showToast(`Actualizamos tu carrito según ${notices.join(' y ')}.`);
        }
    }

    return {
        catalogMap: map,
        changed,
        removedCount,
        adjustedStockCount,
        priceChangedCount
    };
}

function resyncCartAfterCatalogRefresh() {
    syncCartWithLiveCatalog({ notify: true });
    updateFloatingCartBadge(false);
    renderCartDrawer();
}

function getCartItemQuantity(perfumeId, size) {
    const found = cartItems.find(item => item.perfumeId === perfumeId && item.size === size);
    return found ? found.quantity : 0;
}

function getTotalCartUnits() {
    return cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
}

function addItemToCart(perfumeId, size, quantity) {
    const catalog = loadPerfumesCatalog();
    const perfume = catalog.find(p => p.id === perfumeId);
    if (!perfume) return { ok: false, reason: 'Producto no encontrado.' };

    const unitPrice = getPriceForSize(perfume, size);
    if (unitPrice <= 0) {
        return { ok: false, reason: `Medida no disponible en ${getSizeLabel(size)}.` };
    }

    const cap = getRemainingCapacityForSize(perfume, size);
    if (cap.isDecant) {
        if (cap.totalMl <= 0) {
            return { ok: false, reason: 'Sin stock disponible para decants de este perfume.' };
        }
        if (cap.totalMl < cap.reqMl) {
            return { ok: false, reason: 'No hay suficientes ml disponibles para esta medida.' };
        }
        if (cap.maxAdditionalUnits <= 0) {
            return { ok: false, reason: 'No hay suficientes ml disponibles para sumar esta medida (revisá tu carrito).' };
        }
    } else {
        if (cap.totalUnits <= 0) {
            return { ok: false, reason: 'Botella sellada sin stock inmediato.' };
        }
        if (cap.maxAdditionalUnits <= 0) {
            return { ok: false, reason: 'Ya agregaste el máximo disponible de botella sellada en tu carrito.' };
        }
    }

    const qtyToAdd = Math.max(1, parseInt(quantity, 10) || 1);
    const existing = cartItems.find(item => item.perfumeId === perfumeId && item.size === size);
    const finalAdd = Math.min(qtyToAdd, cap.maxAdditionalUnits);

    if (existing) {
        existing.quantity += finalAdd;
        existing.unitPrice = unitPrice;
    } else {
        cartItems.push({
            perfumeId,
            size,
            quantity: finalAdd,
            unitPrice
        });
    }

    saveCartToStorage();
    updateFloatingCartBadge(true);
    renderCartDrawer();

    return {
        ok: true,
        addedQty: finalAdd,
        perfumeName: perfume.name,
        sizeLabel: getSizeLabel(size)
    };
}

function updateCartItemQuantity(perfumeId, size, delta) {
    const catalog = loadPerfumesCatalog();
    const perfume = catalog.find(p => p.id === perfumeId);
    const idx = cartItems.findIndex(item => item.perfumeId === perfumeId && item.size === size);
    if (idx === -1) return;

    const current = cartItems[idx].quantity;
    const next = current + delta;

    if (next <= 0) {
        removeCartItem(perfumeId, size);
        return;
    }

    if (delta > 0) {
        const cap = getRemainingCapacityForSize(perfume, size);
        if (cap.maxAdditionalUnits < delta) {
            showToast(cap.isDecant
                ? 'No hay suficientes ml disponibles para sumar otra unidad de esta medida.'
                : 'No hay más unidades de botella sellada disponibles.');
            return;
        }
    }

    cartItems[idx].quantity = next;
    saveCartToStorage();
    updateFloatingCartBadge(false);
    renderCartDrawer();
}

function removeCartItem(perfumeId, size) {
    cartItems = cartItems.filter(item => !(item.perfumeId === perfumeId && item.size === size));
    saveCartToStorage();
    updateFloatingCartBadge(false);
    renderCartDrawer();
}

function clearCart() {
    if (cartItems.length === 0) return;
    cartItems = [];
    saveCartToStorage();
    updateFloatingCartBadge(false);
    renderCartDrawer();
    showToast('Carrito vaciado.');
}

function setCartDeliveryMethod(method) {
    cartDeliveryMethod = method === DELIVERY_OPTIONS.correoArgentino
        ? DELIVERY_OPTIONS.correoArgentino
        : DELIVERY_OPTIONS.villaAngela;
    saveCartToStorage();
    renderCartDrawer();
}

function updateFloatingCartBadge(animate) {
    const countEl = document.getElementById('floating-cart-count');
    const btn = document.getElementById('floating-cart-btn');
    const totalUnits = getTotalCartUnits();

    if (countEl) {
        countEl.textContent = totalUnits;
        countEl.classList.toggle('hidden', totalUnits === 0);
    }

    if (btn && animate) {
        btn.classList.add('scale-110');
        setTimeout(() => btn.classList.remove('scale-110'), 220);
    }
}

function buildCartWhatsAppUrl(catalogMap, totalAmount) {
    if (cartItems.length === 0) return '#';

    const lines = [
        'Hola Golden Club! Quiero realizar el siguiente pedido:',
        ''
    ];

    cartItems.forEach(item => {
        const perfume = catalogMap[item.perfumeId];
        if (!perfume) return;
        const unitPrice = getPriceForSize(perfume, item.size);
        const subtotal = unitPrice * item.quantity;
        const sizeLabel = getSizeLabel(item.size);
        const priceDetail = item.quantity > 1
            ? `(${formatARS(unitPrice)} c/u = ${formatARS(subtotal)})`
            : `(${formatARS(subtotal)})`;
        lines.push(`• ${item.quantity}x ${perfume.name} — ${sizeLabel} ${priceDetail}`);
    });

    lines.push('');
    lines.push(`📦 Entrega: ${cartDeliveryMethod}`);
    lines.push(`💰 Total: ${formatARS(totalAmount)}`);

    return `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function renderCartDrawer() {
    const { catalogMap } = syncCartWithLiveCatalog();
    const listEl = document.getElementById('cart-items-list');
    const headerCountEl = document.getElementById('cart-drawer-count');
    const clearBtn = document.getElementById('btn-clear-cart');
    const footerEl = document.getElementById('cart-drawer-footer');
    const totalEl = document.getElementById('cart-total-price');
    const waBtn = document.getElementById('btn-cart-whatsapp-checkout');
    const deliveryVA = document.getElementById('delivery-opt-va');
    const deliveryCorreo = document.getElementById('delivery-opt-correo');

    const totalUnits = getTotalCartUnits();
    if (headerCountEl) {
        headerCountEl.textContent = `${totalUnits} ${totalUnits === 1 ? 'producto' : 'productos'}`;
    }
    if (clearBtn) {
        clearBtn.classList.toggle('hidden', cartItems.length === 0);
    }

    // Actualiza estilos de selector de entrega
    const activeDeliveryCls = 'w-full p-2.5 rounded-xl border-2 border-gold bg-gold/10 text-left transition-all flex items-center gap-2.5';
    const inactiveDeliveryCls = 'w-full p-2.5 rounded-xl border border-gray-200 bg-white hover:border-gold/60 text-left transition-all flex items-center gap-2.5';
    if (deliveryVA) {
        deliveryVA.className = cartDeliveryMethod === DELIVERY_OPTIONS.villaAngela ? activeDeliveryCls : inactiveDeliveryCls;
    }
    if (deliveryCorreo) {
        deliveryCorreo.className = cartDeliveryMethod === DELIVERY_OPTIONS.correoArgentino ? activeDeliveryCls : inactiveDeliveryCls;
    }

    if (!listEl) return;

    if (cartItems.length === 0) {
        listEl.innerHTML = `
            <div class="h-full flex flex-col items-center justify-center text-center py-12 px-4 space-y-3">
                <div class="w-16 h-16 rounded-full bg-alabaster border border-gold/30 flex items-center justify-center text-gold">
                    <i class="fa-solid fa-bag-shopping text-2xl"></i>
                </div>
                <div class="space-y-1">
                    <p class="font-heading font-extrabold text-base text-obsidian">Tu carrito está vacío</p>
                    <p class="text-xs text-gray-500 max-w-xs">Explorá el catálogo y agregá los decants o botellas que quieras pedir juntos.</p>
                </div>
                <button type="button" onclick="closeCartDrawer()" class="mt-2 px-5 py-2.5 rounded-xl bg-obsidian text-gold font-heading font-bold text-xs uppercase tracking-wider hover:bg-gold hover:text-obsidian transition-colors">
                    Ver Catálogo
                </button>
            </div>
        `;
        if (footerEl) footerEl.classList.add('hidden');
        return;
    }

    if (footerEl) footerEl.classList.remove('hidden');

    let grandTotal = 0;

    listEl.innerHTML = cartItems.map(item => {
        const perfume = catalogMap[item.perfumeId];
        if (!perfume) return '';

        const unitPrice = getPriceForSize(perfume, item.size);
        const subtotal = unitPrice * item.quantity;
        const cap = getRemainingCapacityForSize(perfume, item.size);
        const atMaxStock = cap.maxAdditionalUnits <= 0;
        grandTotal += subtotal;

        return `
            <div class="bg-white border border-gray-200 rounded-2xl p-3 shadow-sm flex items-center gap-3">
                <div class="w-14 h-14 rounded-xl bg-white border border-gray-100 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                    ${renderProductVisual(perfume)}
                </div>

                <div class="flex-1 min-w-0 space-y-1">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <span class="text-[9px] font-heading font-bold uppercase tracking-widest text-gold-dark block">${extractBrandFromPerfume(perfume)}</span>
                            <h4 class="font-heading font-extrabold text-xs sm:text-sm text-obsidian leading-snug truncate">${perfume.name}</h4>
                        </div>
                        <button type="button"
                                onclick="removeCartItem('${item.perfumeId}', '${item.size}')"
                                aria-label="Eliminar ${perfume.name}"
                                class="w-7 h-7 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
                                title="Eliminar del carrito">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </div>

                    <div class="flex items-center gap-2 text-[11px]">
                        <span class="px-2 py-0.5 rounded-full bg-gold/15 text-gold-dark border border-gold/30 font-heading font-bold text-[10px]">
                            ${getSizeLabel(item.size)}
                        </span>
                        <span class="text-gray-500">${formatARS(unitPrice)} c/u</span>
                    </div>

                    <div class="pt-1 flex items-center justify-between gap-2">
                        <div class="inline-flex items-center gap-1 bg-alabaster border border-gray-200 rounded-lg p-0.5">
                            <button type="button"
                                    onclick="updateCartItemQuantity('${item.perfumeId}', '${item.size}', -1)"
                                    aria-label="Restar cantidad"
                                    class="w-6 h-6 rounded-md bg-white hover:bg-obsidian hover:text-gold text-obsidian font-heading font-extrabold text-xs flex items-center justify-center border border-gray-200 transition-colors">
                                -
                            </button>
                            <span class="min-w-[24px] text-center font-heading font-extrabold text-xs text-obsidian">${item.quantity}</span>
                            <button type="button"
                                    onclick="updateCartItemQuantity('${item.perfumeId}', '${item.size}', 1)"
                                    aria-label="Sumar cantidad"
                                    ${atMaxStock ? 'disabled' : ''}
                                    class="w-6 h-6 rounded-md ${atMaxStock ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white hover:bg-obsidian hover:text-gold text-obsidian'} font-heading font-extrabold text-xs flex items-center justify-center border border-gray-200 transition-colors">
                                +
                            </button>
                        </div>

                        <div class="text-right">
                            <span class="font-heading font-black text-sm text-obsidian">${formatARS(subtotal)}</span>
                            ${atMaxStock ? `<span class="block text-[9px] text-amber-600 font-heading font-semibold">Máx. disponible</span>` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    if (totalEl) totalEl.textContent = formatARS(grandTotal);
    if (waBtn) waBtn.href = buildCartWhatsAppUrl(catalogMap, grandTotal);
}

// Al confirmar el pedido por WhatsApp, descuenta 5ml por cada 5ml, 10ml por cada 10ml y 1 unidad por cada sellado
function handleCartWhatsAppCheckout() {
    if (!cartItems || cartItems.length === 0) return;
    const orderedSnapshot = cartItems.map(item => ({ ...item }));

    setTimeout(() => {
        if (typeof deductOrderItemsFromCatalog === 'function') {
            deductOrderItemsFromCatalog(orderedSnapshot);
        }
        cartItems = [];
        saveCartToStorage();
        updateFloatingCartBadge(false);
        renderCartDrawer();
        closeCartDrawer();
        renderCatalog();
        if (typeof refreshAdminDraftFromStorage === 'function' && typeof isAdminAuthenticated === 'function' && isAdminAuthenticated()) {
            refreshAdminDraftFromStorage();
        }
        showToast('¡Pedido generado en WhatsApp!');
    }, 180);
}

function openCartDrawer() {
    const backdrop = document.getElementById('cart-drawer-backdrop');
    const drawer = document.getElementById('cart-drawer');
    if (!backdrop || !drawer) return;

    renderCartDrawer();
    backdrop.classList.remove('hidden');
    requestAnimationFrame(() => {
        drawer.classList.remove('translate-x-full');
    });
    document.body.style.overflow = 'hidden';
}

function closeCartDrawer() {
    const backdrop = document.getElementById('cart-drawer-backdrop');
    const drawer = document.getElementById('cart-drawer');
    if (!backdrop || !drawer) return;

    drawer.classList.add('translate-x-full');
    setTimeout(() => {
        backdrop.classList.add('hidden');
        // Restaura el scroll solo si no hay otro modal abierto
        const modal = document.getElementById('product-modal');
        const adminDash = document.getElementById('admin-dashboard');
        const modalOpen = modal && !modal.classList.contains('hidden');
        const adminOpen = adminDash && !adminDash.classList.contains('hidden');
        if (!modalOpen && !adminOpen) {
            document.body.style.overflow = '';
        }
    }, 250);
}

function handleCartBackdropClick(event) {
    if (event.target.id === 'cart-drawer-backdrop') {
        closeCartDrawer();
    }
}

function copyCartAliasToClipboard() {
    const temp = document.createElement('textarea');
    temp.value = MP_ALIAS;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);

    const label = document.getElementById('cart-copy-alias-label');
    if (label) {
        label.textContent = '¡Copiado!';
        setTimeout(() => {
            label.textContent = 'Copiar';
        }, 2500);
    }
    showToast(`¡Alias ${MP_ALIAS} copiado al portapapeles!`);
}

function initCart() {
    cartItems = loadCartFromStorage();
    cartDeliveryMethod = loadCartDeliveryFromStorage();
    syncCartWithLiveCatalog({ notify: true });
    updateFloatingCartBadge(false);
    renderCartDrawer();

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const backdrop = document.getElementById('cart-drawer-backdrop');
            if (backdrop && !backdrop.classList.contains('hidden')) {
                closeCartDrawer();
            }
        }
    });
}
