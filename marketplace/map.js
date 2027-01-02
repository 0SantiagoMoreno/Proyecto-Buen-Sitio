/* Buen Sitio — mapa del explorador: carga diferida de Leaflet, marcadores y agrupación */
'use strict';

const LEAFLET_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.';
const MAP_COLOMBIA = [[-4.2, -79], [12.5, -67]];

function createListingsMap({ el, stateEl, onSelect, onOpen }) {
  let map = null;
  let layer = null;
  let rows = [];
  let sel = {};

  const average = (list, key) => list.reduce((sum, x) => sum + x[key], 0) / list.length;

  function showLoading() {
    stateEl.hidden = false;
    stateEl.classList.add('bs-skeleton');
    stateEl.innerHTML = '<span>Cargando mapa…</span>';
  }

  function showError(message, retry) {
    stateEl.hidden = false;
    stateEl.classList.remove('bs-skeleton');
    stateEl.innerHTML = `<span>${esc(message)} El directorio y las fichas siguen disponibles.</span>`;
    if (!retry) return;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'gx-btn', textContent: 'Reintentar' });
    button.addEventListener('click', () => { showLoading(); retry(); });
    stateEl.append(button);
  }

  function pin(point, label, badge, description, onClick) {
    const icon = L.divIcon({ className: 'gx-marker', iconSize: [0, 0], html: `<span class="gx-pin"><b>${esc(badge)}</b>${esc(label)}</span>` });
    // Leaflet no activa los marcadores con el teclado por sí solo
    const onKey = ({ originalEvent: e }) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onClick();
    };
    L.marker(point, { icon, title: description, riseOnHover: true }).on('click', onClick).on('keydown', onKey).addTo(layer);
  }

  // Solo se agrupa lo que caería encima: por ciudad, por sector dentro de una ciudad y por inmueble dentro de un sector
  function draw() {
    if (!map) return;
    layer.clearLayers();
    const located = rows.filter(x => x.lat !== null);
    if (sel.sector) {
      located.forEach(x => pin([x.lat, x.lng], money(x.price), x.type, `${x.name}, ${money(x.price)}`, () => onOpen(x.id)));
      return;
    }
    const key = sel.city ? 'sector' : 'city';
    const groups = new Map();
    located.forEach(x => groups.set(`${x.city}|${x[key]}`, [...(groups.get(`${x.city}|${x[key]}`) || []), x]));
    const clusters = [];
    groups.forEach(list => {
      const at = map.project([average(list, 'lat'), average(list, 'lng')], map.getZoom());
      const near = clusters.find(c => c.at.distanceTo(at) < 56);
      if (near) near.list.push(...list);
      else clusters.push({ at, list: [...list] });
    });
    clusters.forEach(({ list }) => {
      const names = new Set(list.map(x => x[key]));
      const deps = new Set(list.map(x => x.dep)).size;
      const first = list[0];
      const label = names.size === 1 ? first[key] : deps === 1 ? first.dep : `${deps} departamentos`;
      const point = [average(list, 'lat'), average(list, 'lng')];
      pin(point, label, list.length, `${label}: ${list.length} ${list.length === 1 ? 'propiedad' : 'propiedades'}`, () => {
        if (deps > 1) map.setView(point, map.getZoom() + 1.5);
        else if (names.size > 1) onSelect(first.dep);
        else if (key === 'city') onSelect(first.dep, first.city);
        else onSelect(first.dep, first.city, first.sector);
      });
    });
  }

  function focus() {
    if (!map) return;
    const located = rows.filter(x => x.lat !== null);
    const animate = !prefersReducedMotion();
    if (!sel.dep || !located.length) map.fitBounds(MAP_COLOMBIA, { animate });
    else map.fitBounds(located.map(x => [x.lat, x.lng]), { maxZoom: sel.sector ? 15 : sel.city ? 13 : 10, padding: [70, 70], animate });
  }

  function start() {
    let painted = false;
    map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 4 });
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
    tiles.on('tileload', () => { painted = true; stateEl.hidden = true; });
    tiles.on('load', () => { if (!painted) showError('No se pudo cargar el mapa. Revisa tu conexión.', () => tiles.redraw()); });
    tiles.addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on('zoomend', draw);
    focus();
    draw();
  }

  function load() {
    // OpenStreetMap rechaza páginas abiertas como archivo porque no envían su origen
    if (location.protocol === 'file:') return showError('El mapa necesita abrir el sitio desde internet o desde un servidor local.');
    const style = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LEAFLET_URL}css`, integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=', crossOrigin: '' });
    const script = Object.assign(document.createElement('script'), { src: `${LEAFLET_URL}js`, integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', crossOrigin: '' });
    script.addEventListener('load', start);
    script.addEventListener('error', () => {
      style.remove();
      script.remove();
      showError('No se pudo cargar el mapa. Revisa tu conexión.', load);
    });
    document.head.append(style, script);
  }

  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries, observer) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      load();
    }, { rootMargin: '400px' }).observe(el);
  } else load();

  return {
    render(nextRows, nextSel) { rows = nextRows; sel = { ...nextSel }; draw(); },
    focus
  };
}
