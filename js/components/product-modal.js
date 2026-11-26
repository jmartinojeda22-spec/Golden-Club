/**
 * Componente visual del modal de detalle de producto, selector de medidas (5ml/10ml),
 * botón de pedido por WhatsApp y panel de pago por Mercado Pago.
 */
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

function openProductModal(perfumeId) {
    AppState.perfumes = loadPerfumesCatalog();
    const perfume = AppState.perfumes.find(p => p.id === perfumeId);
    if (!perfume) return;

    AppState.currentPerfume = perfume;

    document.getElementById('modal-gender-badge').textContent = perfume.genderLabel;
    document.getElementById('modal-brand').textContent = perfume.brand;
    document.getElementById('modal-title').textContent = perfume.name;
    document.getElementById('modal-notes').textContent = perfume.notes;

    const sealedWrapper = document.getElementById('modal-sealed-wrapper');
    if (perfume.sealedPrice) {
        sealedWrapper.classList.remove('hidden');
        document.getElementById('modal-bottle-price').textContent = formatARS(perfume.sealedPrice);
    } else {
        sealedWrapper.classList.add('hidden');
    }

    const directWaMsg = `Hola Golden Club! Me interesa consultar por el perfume ${perfume.name}.`;
    document.getElementById('modal-direct-wa').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(directWaMsg)}`;

    document.getElementById('modal-price-5ml').textContent = formatARS(perfume.price5ml);
    document.getElementById('modal-price-10ml').textContent = formatARS(perfume.price10ml);
    document.getElementById('modal-bottle-container').innerHTML = renderProductVisual(perfume);

    // Oculta panel de Mercado Pago inicialmente
    document.getElementById('mp-panel').classList.add('hidden');

    // Actualiza insignia "Más elegido" según selecciones reales
    updateMostChosenBadge(perfume.id);

    // Preselecciona la medida destacada por el admin o la más elegida sin incrementar contador
    const counts = getSelectionCountsForPerfume(perfume.id);
    const defaultSize = (perfume.popularSize === '5ml' || perfume.popularSize === '10ml')
        ? perfume.popularSize
        : (counts['5ml'] > counts['10ml'] ? '5ml' : '10ml');
    applySizeUI(defaultSize);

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

function applySizeUI(size) {
    if (!AppState.currentPerfume) return;

    AppState.activeSize = size;
    const btn5 = document.getElementById('btn-size-5ml');
    const btn10 = document.getElementById('btn-size-10ml');
    const icon5 = document.getElementById('check-icon-5ml');
    const icon10 = document.getElementById('check-icon-10ml');

    if (size === '5ml') {
        btn5.className = 'relative p-2.5 sm:p-3 rounded-xl border-2 border-gold bg-gold/10 text-left transition-all duration-200 focus:outline-none shadow-sm';
        btn10.className = 'relative p-2.5 sm:p-3 rounded-xl border-2 border-gray-200 bg-white text-left transition-all duration-200 focus:outline-none hover:border-gray-300';
        icon5.className = 'w-4 h-4 rounded-full bg-obsidian text-gold flex items-center justify-center shrink-0';
        icon5.querySelector('i').classList.remove('hidden');
        icon10.className = 'w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center shrink-0';
        icon10.querySelector('i').classList.add('hidden');
    } else {
        btn10.className = 'relative p-2.5 sm:p-3 rounded-xl border-2 border-gold bg-gold/10 text-left transition-all duration-200 focus:outline-none shadow-sm';
        btn5.className = 'relative p-2.5 sm:p-3 rounded-xl border-2 border-gray-200 bg-white text-left transition-all duration-200 focus:outline-none hover:border-gray-300';
        icon10.className = 'w-4 h-4 rounded-full bg-obsidian text-gold flex items-center justify-center shrink-0';
        icon10.querySelector('i').classList.remove('hidden');
        icon5.className = 'w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center shrink-0';
        icon5.querySelector('i').classList.add('hidden');
    }

    const perfume = AppState.currentPerfume;
    const chosenPrice = size === '5ml' ? perfume.price5ml : perfume.price10ml;
    const formattedPrice = formatARS(chosenPrice);

    document.getElementById('summary-selection').textContent = `Decant ${size} - ${perfume.name}`;
    document.getElementById('summary-price').textContent = formattedPrice;
    document.getElementById('mp-badge-price').textContent = formattedPrice;

    const orderMsg = `Hola Golden Club! Quiero pedir el decant de ${size} de ${perfume.name} (${formattedPrice}).`;
    document.getElementById('btn-whatsapp-order').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(orderMsg)}`;

    const receiptMsg = `Hola Golden Club! Ya transferí ${formattedPrice} al alias ${MP_ALIAS} por el decant de ${size} de ${perfume.name}. Adjunto mi comprobante:`;
    document.getElementById('mp-send-receipt-link').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(receiptMsg)}`;
}

function selectDecantSize(size) {
    if (!AppState.currentPerfume) return;
    recordSelection(AppState.currentPerfume.id, size);
    applySizeUI(size);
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
