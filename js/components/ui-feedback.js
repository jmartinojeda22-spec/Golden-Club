/**
 * Componentes de feedback e interacción general de la interfaz:
 * Toast de notificaciones, menú móvil y copiado de enlace para Instagram.
 */
function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    document.getElementById('toast-text').textContent = msg;
    toast.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => {
        toast.classList.add('translate-y-20', 'opacity-0');
    }, 3000);
}

function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu');
    const icon = document.getElementById('mobile-menu-icon');
    if (!menu || !icon) return;
    menu.classList.toggle('hidden');
    icon.className = menu.classList.contains('hidden') ? 'fa-solid fa-bars text-lg' : 'fa-solid fa-xmark text-lg';
}

function copyIgBioLink() {
    const currentUrl = window.location.href.startsWith('http') ? window.location.href : IG_PROFILE_URL;
    const temp = document.createElement('textarea');
    temp.value = currentUrl;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);
    showToast('¡Link copiado para pegar en tu Bio de Instagram!');
}
