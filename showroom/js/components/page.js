/* Buen Sitio — página del showroom: proyecto, pestañas, día/noche y enlaces */
(function () {
  'use strict';
  const data = window.__SHOWROOM_DATA__;
  let currentTab = 'Recorrido';
  let currentProject = 'cerro';
  let isNight = false;

  const studio3d = window.initBuenSitioStudio3D({ canvasId: 'studioCanvas' });
  const showroom = window.initBuenSitioShowroom({
    rootId: 'showroomRoot',
    onRequestProject(id) { selectProject(id); },
    onRequestRender() { selectTab('Render'); }
  });

  function syncRenderNight() {
    const p = data.projects[currentProject];
    const pane = document.getElementById('paneRender');
    const nightEl = document.getElementById('renderImgNight');
    const nightSrc = p.renderGalleryNightImage || (p.opening && (p.opening.nightSrc || p.opening.nightImage)) || '';
    const hasNight = !!nightSrc;
    // La imagen nocturna solo se descarga al pasar a Noche; al cambiar de proyecto se descarta la anterior
    if (hasNight && isNight) {
      if (nightEl.getAttribute('src') !== nightSrc) nightEl.src = nightSrc;
    } else if (nightEl.getAttribute('src') !== nightSrc) {
      nightEl.removeAttribute('src');
    }
    pane.classList.toggle('is-night-mode', isNight && hasNight);
    pane.classList.toggle('is-night-fallback', isNight && !hasNight);
  }

  function setNightMode(flag) {
    isNight = !!flag;
    const btn = document.getElementById('btnDayNight');
    btn.classList.toggle('is-night', isNight);
    btn.setAttribute('aria-pressed', String(isNight));
    btn.querySelector('.dn-label').textContent = isNight ? 'Noche' : 'Día';
    syncRenderNight();
    if (showroom.setNightMode) showroom.setNightMode(isNight);
    if (studio3d.setNightMode) studio3d.setNightMode(isNight);
  }

  function selectProject(id) {
    currentProject = id;
    const p = data.projects[id];
    document.querySelectorAll('.proj-btn').forEach(b => {
      const act = b.dataset.project === id;
      b.classList.toggle('is-active', act);
      if (act && window.innerWidth <= 768 && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
    document.getElementById('renderImg').src = p.renderGalleryImage;
    // En pantallas verticales el recorte centrado parte la cruz del Cerro
    document.getElementById('paneRender').classList.toggle('is-cerro', currentProject === 'cerro');
    document.getElementById('renderCaption').textContent = p.name + ' · Render del portafolio';
    syncRenderNight();
    studio3d.setModel(id);
    showroom.setProject(id);
    // Always open straight into Recorrido when switching projects
    selectTab('Recorrido');
  }

  function selectTab(tab) {
    currentTab = tab;
    const p = data.projects[currentProject];
    document.querySelectorAll('.mode-tab').forEach(b => {
      const act = b.dataset.tab === tab;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', String(act));
    });

    const is3d = tab === '3D' || tab === 'BIM' || tab === 'CAD';
    document.getElementById('pane3d').hidden = !is3d;
    document.getElementById('paneRender').hidden = tab !== 'Render';
    document.getElementById('showroomRoot').hidden = tab !== 'Recorrido';
    document.getElementById('studioStatusLabel').textContent = (tab === 'Recorrido' ? 'SHOWROOM ACTIVO · ' : tab + ' · ') + p.name.toUpperCase();
    document.getElementById('btnVerMaqueta').textContent = is3d ? 'Volver al Recorrido' : 'Ver maqueta 3D';

    // Strict WebGL lifecycle separation (no competing contexts!)
    if (is3d) {
      showroom.setActive(false);
      studio3d.setMode(tab);
      studio3d.setActive(true);
    } else if (tab === 'Recorrido') {
      studio3d.setActive(false);
      showroom.setActive(true);
    } else {
      studio3d.setActive(false);
      showroom.setActive(false);
    }
  }

  document.querySelectorAll('.proj-btn').forEach(b => b.addEventListener('click', () => selectProject(b.dataset.project)));
  document.querySelectorAll('.mode-tab').forEach(b => b.addEventListener('click', () => selectTab(b.dataset.tab)));
  document.getElementById('btnDayNight').addEventListener('click', () => setNightMode(!isNight));
  document.getElementById('btnOpenTourFromRender').addEventListener('click', () => selectTab('Recorrido'));
  document.getElementById('btnVerMaqueta').addEventListener('click', () => {
    const is3d = currentTab === '3D' || currentTab === 'BIM' || currentTab === 'CAD';
    selectTab(is3d ? 'Recorrido' : '3D');
  });

  document.querySelectorAll('[data-layer]').forEach(ch => ch.addEventListener('change', () => studio3d.setLayer(ch.dataset.layer, ch.checked)));
  document.getElementById('btnRotL').addEventListener('click', () => studio3d.rotate(-0.25));
  document.getElementById('btnRotR').addEventListener('click', () => studio3d.rotate(0.25));
  document.getElementById('btnZoomIn').addEventListener('click', () => studio3d.zoom(0.86));
  document.getElementById('btnZoomOut').addEventListener('click', () => studio3d.zoom(1.16));
  document.getElementById('btnReset3d').addEventListener('click', () => studio3d.reset());

  // Aviso si el navegador pierde el 3D (recorrido 360° o maqueta). En captura porque el evento no burbujea.
  // El CSS lo muestra solo mientras el lienzo que va justo antes siga perdido y visible.
  document.addEventListener('webglcontextlost', e => {
    const canvas = e.target;
    canvas.classList.add('is-gl-lost');
    if (canvas.nextElementSibling && canvas.nextElementSibling.classList.contains('gl-lost')) return;
    const notice = document.createElement('div');
    notice.className = 'gl-lost';
    notice.setAttribute('role', 'alert');
    notice.innerHTML = '<p>Se interrumpió la vista 3D. Si no vuelve sola, recarga la página.</p><button type="button" class="sr-btn-primary">Recargar</button>';
    notice.querySelector('button').addEventListener('click', () => window.location.reload());
    canvas.after(notice);
  }, true);
  document.addEventListener('webglcontextrestored', e => e.target.classList.remove('is-gl-lost'), true);

  // Deep-linking (?project=cerro|ruitoque|charta, ?embed=1, ?mode=night, ?tab=3D|BIM|CAD|Render|Recorrido)
  window.__STUDIO3D_API__ = studio3d;
  window.__SHOWROOM_API__ = showroom;
  const params = new URLSearchParams(window.location.search);
  let isEmbedded = params.get('embed') === '1';
  try { if (window.self !== window.top) isEmbedded = true; } catch (e) { isEmbedded = true; }
  document.body.classList.toggle('is-embedded', isEmbedded);

  // hasOwnProperty: "__proto__" o "constructor" en la URL o en un mensaje no son proyectos
  const isProject = key => Object.prototype.hasOwnProperty.call(data.projects, key);
  const pParam = (params.get('project') || '').toLowerCase();
  const initialProject = isProject(pParam) ? pParam : 'cerro';
  const tabParam = params.get('tab') || '';
  const validTabs = ['Recorrido', 'Render', '3D', 'BIM', 'CAD'];
  const initialTab = validTabs.includes(tabParam) ? tabParam : 'Recorrido';
  const initialNight = params.get('mode') === 'night';

  syncRenderNight();
  if (initialNight) setNightMode(true);
  if (initialProject !== 'cerro') {
    selectProject(initialProject);
    if (initialTab !== 'Recorrido') selectTab(initialTab);
  } else {
    selectTab(initialTab);
  }

  window.addEventListener('message', function (e) {
    // Solo la página que incrusta el showroom, y desde el mismo origen
    if (e.source !== window.parent || e.origin !== window.location.origin) return;
    if (!e.data || e.data.type !== 'buensitio:selectProject') return;
    const target = String(e.data.project || '').toLowerCase();
    if (isProject(target)) selectProject(target);
  });
})();
