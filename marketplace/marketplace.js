/* Buen Sitio — marketplace local (sin backend ni pagos) */
'use strict';

// -----------------------------------------------------------------
// 5. INTERACTIVE MARKETPLACE (SEARCH + FILTERS + LOCAL PUBLISH)
// -----------------------------------------------------------------
window.demoListings = demoListings;

const MKT_ICONS = {
  buildings: '<svg aria-hidden="true" class="w-8 h-8 mx-auto text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="10" height="18" rx="1"/><path d="M14 9h6v12h-6M8 7h2M8 11h2M8 15h2M17 13h1M17 17h1"/></svg>',
  image: '<svg aria-hidden="true" class="w-6 h-6 mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/></svg>',
  x: '<svg aria-hidden="true" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  arrowRight: '<svg aria-hidden="true" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};

const NO_IMG_HTML = `<div class="w-full h-full flex flex-col items-center justify-center bg-graphite text-neutral-400">${MKT_ICONS.image}<span class="font-mono text-xs">Sin fotografía</span></div>`;

const ALLOWED_TYPES = new Set(['Casa', 'Apartamento', 'Cabaña', 'Lote']);
const MAX_SAVED_LISTINGS = 25;
const MIN_PRICE = 1;
const MAX_PRICE = 50_000_000_000;
const MIN_AREA = 1;
const MAX_AREA = 1_000_000;
const MAX_NAME_LEN = 80;
const MAX_LOCATION_LEN = 80;
const MAX_DESC_LEN = 320;
const LISTING_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;

function sanitizeListing(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleanText = typeof window.clampText === 'function' ? window.clampText : (v, n) => String(v ?? '').trim().slice(0, n);
  const name = cleanText(raw.name, MAX_NAME_LEN);
  const location = cleanText(raw.location, MAX_LOCATION_LEN);
  const type = String(raw.type || '');
  const price = Number(raw.price);
  const area = Number(raw.area);
  if (!name || !location || !ALLOWED_TYPES.has(type)) return null;
  if (!Number.isFinite(price) || price < MIN_PRICE || price > MAX_PRICE) return null;
  if (!Number.isFinite(area) || area < MIN_AREA || area > MAX_AREA) return null;
  const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const id = LISTING_ID_RE.test(rawId) ? rawId : ('p' + Date.now() + Math.floor(Math.random() * 1000));
  const safeImg = (typeof raw.img === 'string' && typeof window.isSafeAssetUrl === 'function' && window.isSafeAssetUrl(raw.img))
    ? raw.img.trim()
    : '';
  return {
    id,
    name,
    type,
    location,
    price: Math.round(price),
    area: Math.round(area),
    description: cleanText(raw.description, MAX_DESC_LEN),
    img: safeImg,
    demo: false
  };
}

let savedListings = [];
let storageWarned = false;
let lastPublishSignature = '';
let lastPublishAt = 0;

function persistListings() {
  try {
    localStorage.setItem('buensitio-listings', JSON.stringify(savedListings));
    return true;
  } catch {
    showToast('No se pudo guardar en el almacenamiento local de este navegador.');
    return false;
  }
}

try {
  const rawText = localStorage.getItem('buensitio-listings');
  if (rawText) {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) {
      const cleaned = parsed.map(sanitizeListing).filter(Boolean).slice(0, MAX_SAVED_LISTINGS);
      savedListings = cleaned;
      if (cleaned.length !== parsed.length || JSON.stringify(cleaned) !== rawText) {
        persistListings();
      }
    } else {
      persistListings();
    }
  }
} catch {
  storageWarned = true;
}

let marketFilter = 'Todos';
let marketLocation = '';
let marketPrice = 'all';

function renderListings() {
  const rows = [...savedListings, ...demoListings].filter(x => {
    const typeOk = marketFilter === 'Todos' || x.type === marketFilter;
    const locOk = !marketLocation || String(x.location || '').toLocaleLowerCase().includes(marketLocation.toLocaleLowerCase());
    const priceOk = marketPrice === 'all' || x.price <= Number(marketPrice) * 1e6;
    return typeOk && locOk && priceOk;
  });

  document.getElementById('listingCount').textContent = rows.length + (rows.length === 1 ? ' propiedad' : ' propiedades');
  document.getElementById('clearMarketFilters').classList.toggle('hidden', marketFilter === 'Todos' && !marketLocation && marketPrice === 'all');

  document.querySelectorAll('.market-filter-btn').forEach(b => {
    const active = b.dataset.marketFilter === marketFilter;
    b.classList.toggle('bg-white', active);
    b.classList.toggle('text-obsidian', active);
    b.classList.toggle('hover:text-obsidian', active);
    b.classList.toggle('font-semibold', active);
    b.classList.toggle('bg-charcoal', !active);
    b.classList.toggle('text-neutral-300', !active);
    b.classList.toggle('hover:text-white', !active);
    b.classList.toggle('border', !active);
    b.classList.toggle('border-white/10', !active);
    b.setAttribute('aria-pressed', String(active));
  });

  const grid = document.getElementById('listingGrid');
  if (!rows.length) {
    grid.innerHTML = `
      <div class="col-span-full rounded-2xl bg-charcoal border border-white/10 p-10 text-center space-y-3">
        ${MKT_ICONS.buildings}
        <p class="text-base font-medium text-white">No encontramos propiedades con esos filtros</p>
        <p class="text-sm text-neutral-400">Prueba otra ciudad, aumenta el rango de presupuesto o limpia los filtros.</p>
      </div>`;
    return;
  }

  grid.innerHTML = rows.map(x => {
    const imgUrl = (x.img && (typeof window.isSafeAssetUrl !== 'function' || window.isSafeAssetUrl(x.img))) ? x.img : '';
    const imgHtml = imgUrl
      ? `<img src="${esc(imgUrl)}" alt="${esc(x.name)}" width="1280" height="720" loading="lazy" decoding="async" data-market-img class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-fluid">`
      : NO_IMG_HTML;
    return `
      <article class="group rounded-2xl bg-charcoal border border-white/10 p-2 flex flex-col transition-[border-color,transform] duration-300 ease-fluid hover:border-white/25">
        <div class="relative rounded-lg overflow-hidden aspect-[16/10] bg-obsidian ${imgUrl ? 'bs-skeleton' : ''}">
          ${imgHtml}
          <span class="absolute top-3 left-3 rounded-full bg-obsidian/80 backdrop-blur-md border border-white/15 px-2.5 py-0.5 font-mono text-xs text-white">${esc(x.type)}</span>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-4">
          <div>
            <p class="text-lg font-semibold text-accent">${money(x.price)}</p>
            <h3 class="text-base font-semibold text-white mt-0.5">${esc(x.name)}</h3>
            <p class="text-xs text-neutral-400 mt-1">${esc(x.location)} · ${esc(x.area)} m²</p>
          </div>
          <div class="pt-3 border-t border-white/10 flex items-center justify-between">
            <span class="font-mono text-xs text-neutral-400">${x.demo ? 'Ejemplo' : 'Local'}</span>
            <button type="button" data-listing="${esc(x.id)}" class="min-h-[36px] inline-flex items-center text-xs font-semibold text-white hover:text-accent transition-colors">Ver detalle →</button>
          </div>
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('img[data-market-img]').forEach(img => {
    const clearSkel = () => { if (img.parentElement) img.parentElement.classList.remove('bs-skeleton'); };
    if (img.complete && img.naturalWidth > 0) clearSkel();
    else img.addEventListener('load', clearSkel, { once: true });
    img.addEventListener('error', () => {
      clearSkel();
      const box = img.parentElement;
      if (box) {
        const fallback = document.createElement('div');
        fallback.className = 'w-full h-full flex flex-col items-center justify-center bg-graphite text-neutral-400';
        fallback.innerHTML = `${MKT_ICONS.image}<span class="font-mono text-xs">Sin fotografía</span>`;
        img.replaceWith(fallback);
      }
    }, { once: true });
  });
}
window.renderListings = renderListings;

document.querySelectorAll('.market-filter-btn').forEach(b => b.addEventListener('click', () => {
  marketFilter = b.dataset.marketFilter;
  renderListings();
}));

document.getElementById('quickSearch').addEventListener('submit', e => {
  e.preventDefault();
  const nextType = document.getElementById('quickType').value;
  marketFilter = (nextType === 'Todos' || ALLOWED_TYPES.has(nextType)) ? nextType : 'Todos';
  marketLocation = (typeof window.clampText === 'function' ? window.clampText(document.getElementById('quickLocation').value, MAX_LOCATION_LEN) : document.getElementById('quickLocation').value.trim());
  const nextPrice = document.getElementById('quickPrice').value;
  marketPrice = (nextPrice === 'all' || (Number.isFinite(Number(nextPrice)) && Number(nextPrice) > 0)) ? nextPrice : 'all';
  renderListings();
});

document.getElementById('clearMarketFilters').addEventListener('click', () => {
  marketFilter = 'Todos';
  marketLocation = '';
  marketPrice = 'all';
  document.getElementById('quickSearch').reset();
  renderListings();
});

document.addEventListener('click', e => {
  if (e.target.closest('[data-publish]')) {
    const pm = document.getElementById('publish-modal');
    if (window.openModalDialog) window.openModalDialog(pm);
    else { pm.classList.remove('hidden'); pm.classList.add('flex'); }
  }
  const listBtn = e.target.closest('[data-listing]');
  if (listBtn) openListingModal(listBtn.dataset.listing);
});

function closePublishModal() {
  const pm = document.getElementById('publish-modal');
  if (window.closeModalDialog) window.closeModalDialog(pm);
  else { pm.classList.add('hidden'); pm.classList.remove('flex'); }
}
window.closePublishModal = closePublishModal;

function openListingModal(id) {
  const x = [...savedListings, ...demoListings].find(v => v.id === id);
  if (!x) return;
  const body = document.getElementById('listing-modal-body');
  const imgUrl = (x.img && (typeof window.isSafeAssetUrl !== 'function' || window.isSafeAssetUrl(x.img))) ? x.img : '';
  const imgBlock = imgUrl
    ? `<img src="${esc(imgUrl)}" alt="${esc(x.name)}" width="1280" height="720" decoding="async" class="w-full h-52 object-cover rounded-2xl border border-white/10 mb-5">`
    : '';
  body.innerHTML = `
    <div class="flex items-start justify-between gap-4 mb-4">
      <div>
        <span class="font-mono text-xs text-accent">${esc(x.type)} · ${x.demo ? 'Ejemplo conceptual' : 'Publicación local'}</span>
        <h3 class="text-2xl font-semibold text-white mt-1">${esc(x.name)}</h3>
      </div>
      <button type="button" data-close-modal="listing" aria-label="Cerrar" class="w-9 h-9 rounded-full bg-graphite text-neutral-300 hover:text-white flex items-center justify-center shrink-0">
        ${MKT_ICONS.x}
      </button>
    </div>
    ${imgBlock}
    <p class="text-2xl font-semibold text-accent mb-1">${money(x.price)}</p>
    <p class="font-mono text-xs text-neutral-400 mb-4">${esc(x.location)} · ${esc(x.area)} m²</p>
    <p class="text-sm text-neutral-300 leading-relaxed mb-6">${esc(x.description || 'Sin descripción adicional.')}</p>
    <div class="flex flex-wrap gap-3">
      <button type="button" id="askListingBtn" class="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-accent text-obsidian px-5 py-3 text-sm font-semibold hover:brightness-110 transition-[filter,transform]">
        <span>Consultar propiedad</span>
        ${MKT_ICONS.arrowRight}
      </button>
      ${x.demo ? '' : `<button type="button" id="delListingBtn" class="rounded-xl bg-graphite border border-white/10 text-neutral-300 hover:text-white px-4 py-3 text-sm font-medium">Eliminar</button>`}
    </div>`;

  const modalImg = body.querySelector('img');
  if (modalImg) modalImg.addEventListener('error', () => modalImg.remove(), { once: true });

  document.getElementById('askListingBtn').addEventListener('click', () => {
    closeListingModal();
    document.getElementById('c-message').value = `Me interesa información sobre la propiedad: ${x.name} (${x.location}, ${x.area} m²).`.slice(0, 800);
    const behavior = (typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion()) ? 'auto' : 'smooth';
    document.getElementById('contacto').scrollIntoView({ behavior });
    document.getElementById('c-name').focus();
  });
  const delBtn = document.getElementById('delListingBtn');
  if (delBtn) {
    delBtn.addEventListener('click', () => {
      savedListings = savedListings.filter(v => v.id !== x.id);
      const ok = persistListings();
      closeListingModal();
      renderListings();
      if (ok) showToast('Publicación local eliminada.');
    });
  }

  const lm = document.getElementById('listing-modal');
  if (window.openModalDialog) window.openModalDialog(lm);
  else { lm.classList.remove('hidden'); lm.classList.add('flex'); }
}

function closeListingModal() {
  const lm = document.getElementById('listing-modal');
  if (window.closeModalDialog) window.closeModalDialog(lm);
  else { lm.classList.add('hidden'); lm.classList.remove('flex'); }
}
window.closeListingModal = closeListingModal;

document.getElementById('publishForm').addEventListener('submit', e => {
  e.preventDefault();
  if (savedListings.length >= MAX_SAVED_LISTINGS) {
    showToast('Alcanzaste el límite de 25 propiedades locales de prueba. Elimina una para agregar otra.');
    return;
  }
  const fd = new FormData(e.currentTarget);
  const item = sanitizeListing({
    id: 'p' + Date.now(),
    name: fd.get('name'),
    type: fd.get('type'),
    location: fd.get('location'),
    price: fd.get('price'),
    area: fd.get('area'),
    description: fd.get('description'),
    img: '',
    demo: false
  });
  if (!item) {
    showToast('Completa los campos con valores válidos (tipo permitido, precio y área positivos dentro del rango).');
    return;
  }
  const sig = `${item.name}|${item.type}|${item.location}|${item.price}|${item.area}`;
  const now = Date.now();
  if (sig === lastPublishSignature && now - lastPublishAt < 1500) return;
  lastPublishSignature = sig;
  lastPublishAt = now;

  savedListings.unshift(item);
  const persisted = persistListings();
  e.currentTarget.reset();
  closePublishModal();
  marketFilter = 'Todos';
  marketLocation = '';
  marketPrice = 'all';
  document.getElementById('quickSearch').reset();
  renderListings();
  if (persisted) showToast('Propiedad añadida al catálogo local.');
});

if (storageWarned) showToast('El almacenamiento local no está disponible; se mostrarán solo ejemplos.');
renderListings();
