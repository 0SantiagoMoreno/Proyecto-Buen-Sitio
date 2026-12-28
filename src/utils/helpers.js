/* Buen Sitio — utilidades compartidas */
'use strict';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

let toastTimer;
function showToast(text) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = text;
  t.classList.remove('opacity-0', 'pointer-events-none');
  t.classList.add('opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.add('opacity-0', 'pointer-events-none');
    t.classList.remove('opacity-100');
  }, 3200);
}

const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
window.prefersReducedMotion = prefersReducedMotion;

(function initConnectivityMonitor() {
  const banner = document.getElementById('offline-banner');
  if (!banner) return;
  let wasOffline = false;
  function sync() {
    const offline = navigator.onLine === false;
    banner.hidden = !offline;
    if (offline) {
      wasOffline = true;
    } else if (wasOffline) {
      wasOffline = false;
      showToast('Conexión restablecida.');
    }
  }
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
})();
