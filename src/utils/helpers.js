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

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const SAFE_ASSET_EXT_RE = /^(?:\.\/)?(?:showroom\/)?assets\/[a-zA-Z0-9._/-]+\.(?:webp|png|jpe?g|gif|avif)$/i;
const SAFE_ASSET_PATH_RE = /(?:^|\/)(?:showroom\/)?assets\/[a-zA-Z0-9._/-]+\.(?:webp|png|jpe?g|gif|avif)$/i;

function clampText(value, maxLen) {
  const cleaned = String(value ?? '').replace(CONTROL_CHARS_RE, ' ').trim();
  return typeof maxLen === 'number' && maxLen > 0 ? cleaned.slice(0, maxLen) : cleaned;
}
window.clampText = clampText;

function isSafeAssetUrl(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return false;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('//')) return false;
  if (/^(?:javascript|data|vbscript|blob):/i.test(trimmed)) return false;
  if (SAFE_ASSET_EXT_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed, window.location.href);
    if (parsed.search || parsed.hash) return false;
    if (parsed.pathname.includes('..')) return false;
    if (window.location.protocol === 'file:') {
      if (parsed.protocol !== 'file:') return false;
      const baseDir = window.location.pathname.slice(0, window.location.pathname.lastIndexOf('/') + 1);
      if (!parsed.pathname.startsWith(baseDir)) return false;
    } else if (parsed.origin !== window.location.origin) {
      return false;
    }
    return SAFE_ASSET_PATH_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}
window.isSafeAssetUrl = isSafeAssetUrl;

(function initAsyncStylesheets() {
  document.querySelectorAll('link[data-async-stylesheet]').forEach(link => {
    const activate = () => { link.media = 'all'; };
    if (link.sheet) activate();
    else {
      link.addEventListener('load', activate, { once: true });
      link.addEventListener('error', activate, { once: true });
    }
  });
})();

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
