/* Prueba de humo del recorrido virtual. Uso: abrir showroom/index.html y, en la consola:
 *   await fetch('../tests/prueba-recorrido.js').then(r => r.text()).then(eval)
 * Recorre los 3 proyectos, todas las zonas y los controles. `errores` debe quedar vacío
 * y `rotas` sin imágenes que no carguen. */
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const errors = [];
  const onError = e => errors.push(e.message || String(e.reason));
  addEventListener('error', onError);
  addEventListener('unhandledrejection', onError);
  const click = s => { const el = $(s); if (el) el.click(); return !!el; };
  const state = () => window.__SHOWROOM_API__.getState();
  const result = {};

  const pointer = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y
  }));

  async function drag(selector) {
    const el = $(selector);
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    pointer(el, 'pointerdown', x, y);
    pointer(el, 'pointermove', x - 80, y - 20);
    pointer(el, 'pointerup', x - 80, y - 20);
    el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -120, clientX: x, clientY: y }));
    await wait(250);
  }

  for (const id of ['cerro', 'charta', 'ruitoque']) {
    click(`.proj-btn[data-project="${id}"]`);
    await wait(400);
    const project = window.__SHOWROOM_DATA__.projects[id];
    const info = result[id] = { zonas: 0, total: project.plan.zones.length, vistas: {} };
    click('.sr-enter-plan');
    await wait(300);
    if (click('.sr-toggle-bim') && !$('.sr-toggle-bim').hidden) {
      await wait(400);
      const img = $('.sr-plan-img');
      info.bim = img.getAttribute('src').split('/').pop() + ' ' + img.naturalWidth;
      click('.sr-toggle-bim');
    }
    for (let z = 0; z < project.plan.zones.length; z++) {
      click('.sr-scene .sr-to-plan') || click('.sr-to-plan');
      await wait(200);
      const pin = $$('.sr-zone-pin')[z];
      if (!pin) continue;
      pin.click();
      await wait(150);
      click('.sr-zone-enter');
      await wait(900);
      const now = state();
      if (now.viewState !== 'scene') continue;
      info.zonas++;
      const mode = project.scenes.find(s => s.id === now.currentSceneId).mode;
      info.vistas[mode] = (info.vistas[mode] || 0) + 1;
      await drag(mode === 'panorama360' ? '.sr-pano-canvas' : '.sr-scene');
      if (mode === 'panorama360') {
        const diag = window.__SHOWROOM_API__.getRenderDiagnostics();
        info.pano = `${diag.bufW}x${diag.bufH}`;
      }
    }
    for (const s of ['.sr-toggle-mini', '.sr-toggle-strip', '.sr-toggle-info', '.sr-info-close', '.sr-open-sheet']) {
      click(s);
      await wait(150);
    }
    info.hoja = $$('.sr-sheet-item').length;
    click('.sr-sheet-close');
    click('.sr-open-menu');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if ((project.comparePairs || project.compare || []).length && click('.sr-open-compare')) {
      await wait(500);
      await drag('.sr-cmp-grid');
      info.comparar = $$('.sr-cmp-grid img').map(i => i.naturalWidth > 0).join(',');
      click('.sr-cmp-reset');
      click('.sr-cmp-close');
    }
    click('#btnDayNight');
    await wait(1200);
    info.noche = state().isNightMode;
    click('#btnDayNight');
    click('.sr-back-opening') || click('.sr-to-plan');
    click('.mode-tab[data-tab="Render"]');
    await wait(500);
    info.render = [$('#renderImg'), $('#renderImgNight')].map(i => i.getAttribute('src')?.split('/').pop() + ':' + i.naturalWidth);
    click('.mode-tab[data-tab="Recorrido"]');
    await wait(300);
  }
  result.rotas = $$('img').filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth).map(i => i.getAttribute('src'));
  result.errores = errors;
  removeEventListener('error', onError);
  removeEventListener('unhandledrejection', onError);
  return result;
})();
