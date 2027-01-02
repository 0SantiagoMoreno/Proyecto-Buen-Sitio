/* Buen Sitio — explorador de propiedades: filtros, directorio, fichas y publicación local (sin backend ni pagos) */
'use strict';

const MKT_ICONS = {
  image: '<svg aria-hidden="true" class="w-6 h-6 mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/></svg>',
  x: '<svg aria-hidden="true" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
};
const NO_IMG_HTML = `<div class="w-full h-full flex flex-col items-center justify-center bg-graphite text-neutral-400">${MKT_ICONS.image}<span class="font-mono text-xs">Sin fotografía</span></div>`;
const LISTING_TYPES = ['Todos', 'Casa', 'Apartamento', 'Cabaña', 'Lote', 'Por construir'];
const PLACE_LEVELS = ['dep', 'city', 'sector'];
const ALLOWED_TYPES = new Set(LISTING_TYPES.slice(1));
const MAX_SAVED_LISTINGS = 25;
const MAX_PRICE = 50_000_000_000;
const MAX_AREA = 1_000_000;
const MAX_NAME_LEN = 80;
const MAX_LOCATION_LEN = 80;
const MAX_DESC_LEN = 320;
const LISTING_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
// La foto de un proyecto por construir muestra una casa que no se vende con el terreno
const photoNote = x => x.type === 'Por construir' && x.img ? '<span class="gx-note">Casa de referencia, no incluida</span>' : '';

// Frontera de todo anuncio local (formulario y almacenamiento): lista blanca, rangos y longitudes
function sanitizeListing(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = clampText(raw.name, MAX_NAME_LEN);
  // Los registros anteriores al mapa solo guardaban «location»
  const city = clampText(raw.city ?? raw.location, MAX_LOCATION_LEN);
  const type = String(raw.type || '');
  const price = Math.round(Number(raw.price));
  const area = Math.round(Number(raw.area));
  if (!name || !city || !ALLOWED_TYPES.has(type)) return null;
  if (!(price >= 1 && price <= MAX_PRICE) || !(area >= 1 && area <= MAX_AREA)) return null;
  const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const id = LISTING_ID_RE.test(rawId) ? rawId : 'p' + Date.now() + Math.floor(Math.random() * 1000);
  return { id, name, type, city, sector: clampText(raw.sector, MAX_LOCATION_LEN), price, area, description: clampText(raw.description, MAX_DESC_LEN) };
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
    if (Array.isArray(parsed)) savedListings = parsed.map(sanitizeListing).filter(Boolean).slice(0, MAX_SAVED_LISTINGS);
    if (JSON.stringify(savedListings) !== rawText) persistListings();
  }
} catch {
  storageWarned = true;
}

// Departamento y coordenadas salen del catálogo de lugares, nunca de lo guardado en el navegador
function locateListing(x, demo) {
  const place = Object.hasOwn(listingPlaces, x.city) ? listingPlaces[x.city] : null;
  const sector = x.sector || 'Sin sector';
  if (!place) return { ...x, demo, dep: 'Sin ubicar', sector, lat: null, lng: null };
  const [dep, lat, lng] = place;
  return { ...x, demo, dep, sector, lat: demo ? x.lat : lat, lng: demo ? x.lng : lng };
}
const allListings = () => [...savedListings.map(x => locateListing(x, false)), ...demoListings.map(x => locateListing(x, true))];

const selection = { dep: null, city: null, sector: null };
const filters = { type: 'Todos', price: 'all', text: '' };
const plain = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
const matches = (x, type = filters.type) =>
  (type === 'Todos' || x.type === type) &&
  (filters.price === 'all' || x.price <= Number(filters.price) * 1e6) &&
  (!filters.text || plain(`${x.name} ${x.dep} ${x.city} ${x.sector}`).includes(plain(filters.text)));
const inSelection = x => PLACE_LEVELS.every(k => !selection[k] || x[k] === selection[k]);
const visibleListings = () => allListings().filter(x => matches(x) && inSelection(x));
const byId = id => allListings().find(x => x.id === id);
const goAttr = path => `data-go="${esc(JSON.stringify(path))}"`;
const countLabel = n => `${n} ${n === 1 ? 'propiedad' : 'propiedades'}`;

const listingsMap = createListingsMap({
  el: document.getElementById('gxMap'),
  stateEl: document.getElementById('gxMapState'),
  onSelect: selectPlace,
  onOpen: openListingModal
});

function renderFilters(all) {
  document.getElementById('gxTypes').innerHTML = LISTING_TYPES.map(t => {
    const n = all.filter(x => matches(x, t) && inSelection(x)).length;
    return `<button type="button" data-type="${t}" aria-pressed="${filters.type === t}" ${n || filters.type === t ? '' : 'disabled'}>${t}<small>${n}</small></button>`;
  }).join('');
  const path = PLACE_LEVELS.map(k => selection[k]).filter(Boolean);
  document.getElementById('gxCrumbs').innerHTML = ['Colombia', ...path].map((label, i) =>
    `<button type="button" ${goAttr(path.slice(0, i))} ${i === path.length ? 'aria-current="location"' : ''}>${esc(label)}</button>`).join('<span aria-hidden="true">›</span>');
  const untouched = !path.length && filters.type === 'Todos' && filters.price === 'all' && !filters.text;
  document.getElementById('gxClear').classList.toggle('hidden', untouched);
}

function renderDirectory(all) {
  const level = (items, [key, ...rest], path) => {
    const groups = new Map();
    items.forEach(x => groups.set(x[key], [...(groups.get(x[key]) || []), x]));
    return `<ul>${[...groups].map(([name, list]) => {
      const next = [...path, name];
      const open = next.every((v, i) => selection[PLACE_LEVELS[i]] === v);
      const current = open && (!rest.length || !selection[rest[0]]);
      // Departamentos y ciudades siempre a la vista; los sectores al abrir su ciudad
      const children = rest.length && (key === 'dep' || open) ? level(list, rest, next) : '';
      return `<li><button type="button" ${goAttr(next)} aria-current="${current}"><span>${esc(name)}</span><b>${list.length}</b></button>${children}</li>`;
    }).join('')}</ul>`;
  };
  const rows = all.filter(x => matches(x));
  document.getElementById('gxDir').innerHTML = rows.length ? level(rows, PLACE_LEVELS, []) : '<p class="gx-empty">Sin resultados</p>';
}

function renderCards(rows) {
  document.getElementById('gxTitle').textContent = selection.sector || selection.city || selection.dep || 'Todas las propiedades';
  document.getElementById('gxCount').textContent = countLabel(rows.length);
  const grid = document.getElementById('listingGrid');
  grid.innerHTML = rows.length ? rows.map(x => `
    <article class="gx-card">
      <div class="gx-photo ${x.img ? 'bs-skeleton' : ''}">
        <span class="gx-tag">${esc(x.type)}</span>
        ${x.img ? `<img src="${esc(x.img)}" alt="${esc(x.name)}" width="1280" height="720" loading="lazy" decoding="async">` : NO_IMG_HTML}
        ${photoNote(x)}
      </div>
      <div class="gx-info">
        <span class="gx-price">${money(x.price)}</span>
        <h4>${esc(x.name)}</h4>
        <p>${esc(x.sector)}, ${esc(x.city)} · ${esc(x.area)} m² · ${x.demo ? 'Ejemplo' : 'Local'}</p>
        <button type="button" class="gx-btn" data-listing="${esc(x.id)}">Ver ficha</button>
      </div>
    </article>`).join('') : '<p class="gx-empty">No hay propiedades con esos filtros. Cambia el presupuesto, el tipo o la ubicación.</p>';

  grid.querySelectorAll('img').forEach(img => {
    const box = img.parentElement;
    const done = () => box.classList.remove('bs-skeleton');
    if (img.complete && img.naturalWidth > 0) return done();
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', () => {
      done();
      img.insertAdjacentHTML('afterend', NO_IMG_HTML);
      img.remove();
    }, { once: true });
  });
}

function renderListings() {
  const all = allListings();
  const rows = all.filter(x => matches(x) && inSelection(x));
  // Al redibujar se conserva el foco del teclado en el mismo control
  const active = document.activeElement;
  const box = active && active.closest('#gxTypes, #gxCrumbs, #gxDir');
  renderFilters(all);
  renderDirectory(all);
  renderCards(rows);
  if (box) {
    const same = [...box.querySelectorAll('button')].find(b => b.dataset.go === active.dataset.go && b.dataset.type === active.dataset.type);
    (same || box.querySelector('[aria-current="location"]'))?.focus({ preventScroll: true });
  }
  listingsMap.render(rows, selection);
}

function selectPlace(dep = null, city = null, sector = null) {
  Object.assign(selection, { dep, city, sector });
  renderListings();
  listingsMap.focus();
}

function resetFilters() {
  Object.assign(filters, { type: 'Todos', price: 'all', text: '' });
  document.getElementById('gxText').value = '';
  document.getElementById('gxPrice').value = 'all';
}

function closePublishModal() {
  closeModalDialog(document.getElementById('publish-modal'));
}
window.closePublishModal = closePublishModal;

function closeListingModal() {
  closeModalDialog(document.getElementById('listing-modal'));
}
window.closeListingModal = closeListingModal;

function openListingModal(id) {
  const x = byId(id);
  if (!x) return;
  const body = document.getElementById('listing-modal-body');
  body.innerHTML = `
    <div class="gx-ficha">
      <div class="flex items-start justify-between gap-4 mb-4">
        <div>
          <span class="font-mono text-xs text-accent">${esc(x.type)} · ${x.demo ? 'Ejemplo conceptual' : 'Publicación local'}</span>
          <h3 class="text-2xl font-semibold text-white mt-1">${esc(x.name)}</h3>
          <p class="font-mono text-xs text-neutral-400 mt-1">${[x.dep, x.city, x.sector].map(esc).join(' › ')}</p>
        </div>
        <button type="button" data-close-modal="listing" aria-label="Cerrar" class="w-9 h-9 rounded-full bg-graphite text-neutral-300 hover:text-white flex items-center justify-center shrink-0">${MKT_ICONS.x}</button>
      </div>
      ${x.img ? `<img src="${esc(x.img)}" alt="${esc(x.name)}" width="1280" height="720" decoding="async">` : ''}
      ${photoNote(x)}
      <div class="gx-facts">
        <div><small>Precio</small>${money(x.price)}</div>
        <div><small>Área</small>${esc(x.area)} m²</div>
        <div><small>Por m²</small>${x.area > 0 ? money(Math.round(x.price / x.area)) : '—'}</div>
      </div>
      <p class="text-sm text-neutral-300 leading-relaxed">${esc(x.description || 'Sin descripción adicional.')}</p>
      <div class="gx-actions">
        <button type="button" id="askListingBtn" class="gx-btn gx-btn-accent">Consultar propiedad</button>
        ${x.lat === null ? '' : '<button type="button" id="locateListingBtn" class="gx-btn">Ver en el mapa</button>'}
        ${x.demo ? '' : '<button type="button" id="delListingBtn" class="gx-btn">Eliminar</button>'}
      </div>
    </div>`;

  const modalImg = body.querySelector('img');
  if (modalImg) modalImg.addEventListener('error', () => modalImg.remove(), { once: true });
  const behavior = prefersReducedMotion() ? 'auto' : 'smooth';

  document.getElementById('askListingBtn').addEventListener('click', () => {
    closeListingModal();
    document.getElementById('c-message').value = `Me interesa información sobre la propiedad: ${x.name} (${x.sector}, ${x.city}, ${x.area} m²).`.slice(0, 800);
    document.getElementById('contacto').scrollIntoView({ behavior });
    document.getElementById('c-name').focus();
  });
  const locateBtn = document.getElementById('locateListingBtn');
  if (locateBtn) {
    locateBtn.addEventListener('click', () => {
      closeListingModal();
      selectPlace(x.dep, x.city, x.sector);
      document.getElementById('gxMap').scrollIntoView({ behavior, block: 'center' });
    });
  }
  const delBtn = document.getElementById('delListingBtn');
  if (delBtn) {
    delBtn.addEventListener('click', () => {
      savedListings = savedListings.filter(v => v.id !== x.id);
      const ok = persistListings();
      closeListingModal();
      selectPlace();
      if (ok) showToast('Publicación local eliminada.');
    });
  }
  openModalDialog(document.getElementById('listing-modal'));
}

document.getElementById('publishCity').insertAdjacentHTML('beforeend', [...new Set(Object.values(listingPlaces).map(p => p[0]))].map(dep =>
  `<optgroup label="${esc(dep)}">${Object.keys(listingPlaces).filter(c => listingPlaces[c][0] === dep).map(c => `<option>${esc(c)}</option>`).join('')}</optgroup>`).join(''));

document.addEventListener('click', e => {
  if (e.target.closest('[data-publish]')) openModalDialog(document.getElementById('publish-modal'));
  const listBtn = e.target.closest('[data-listing]');
  if (listBtn) openListingModal(listBtn.dataset.listing);
  const goBtn = e.target.closest('[data-go]');
  if (goBtn) selectPlace(...JSON.parse(goBtn.dataset.go));
  const typeBtn = e.target.closest('#gxTypes [data-type]');
  if (typeBtn) {
    filters.type = LISTING_TYPES.includes(typeBtn.dataset.type) ? typeBtn.dataset.type : 'Todos';
    renderListings();
  }
});

document.getElementById('gxText').addEventListener('input', e => {
  filters.text = clampText(e.target.value, MAX_LOCATION_LEN);
  renderListings();
});
document.getElementById('gxPrice').addEventListener('change', e => {
  filters.price = Number(e.target.value) > 0 ? e.target.value : 'all';
  renderListings();
});
document.getElementById('gxClear').addEventListener('click', () => {
  resetFilters();
  selectPlace();
});

document.getElementById('publishForm').addEventListener('submit', e => {
  e.preventDefault();
  if (savedListings.length >= MAX_SAVED_LISTINGS) {
    showToast(`Alcanzaste el límite de ${MAX_SAVED_LISTINGS} propiedades locales de prueba. Elimina una para agregar otra.`);
    return;
  }
  const item = sanitizeListing({ ...Object.fromEntries(new FormData(e.currentTarget)), id: 'p' + Date.now() });
  if (!item || !item.sector || !Object.hasOwn(listingPlaces, item.city)) {
    showToast('Completa los campos con valores válidos (tipo permitido, precio y área positivos dentro del rango).');
    return;
  }
  const signature = JSON.stringify({ ...item, id: '' });
  if (signature === lastPublishSignature && Date.now() - lastPublishAt < 1500) return;
  lastPublishSignature = signature;
  lastPublishAt = Date.now();

  savedListings.unshift(item);
  const persisted = persistListings();
  e.currentTarget.reset();
  closePublishModal();
  resetFilters();
  selectPlace(listingPlaces[item.city][0], item.city);
  if (persisted) showToast('Propiedad añadida al catálogo local.');
});

if (storageWarned) showToast('El almacenamiento local no está disponible; se mostrarán solo ejemplos.');
renderListings();
