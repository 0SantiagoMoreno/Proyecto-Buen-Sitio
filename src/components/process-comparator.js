/* Buen Sitio — comparador del proceso */
'use strict';

// -----------------------------------------------------------------
// 3. PROCESS COMPARATOR (SLIDER + SIDE-BY-SIDE + ENHANCED TOGGLE)
// -----------------------------------------------------------------
const processCases = {
  charta: {
    tag: 'Vivienda de autor · Santander',
    model: 'charta',
    before: './assets/img_2026-11-06_at_05.19.04.webp',
    after: './showroom/assets/charta/exterior-original.webp',
    enhancedAfter: './showroom/assets/charta/exterior.webp',
    labelBefore: '01 Modelo CAD geométrico',
    labelAfter: '02 Render 3D original',
    labelAfterEnhanced: '02 Render 3D mejorado',
    steps: [
      { n: '01', title: 'Trazo y geometría CAD', desc: 'Definición de la cubierta piramidal y pilotes sobre terreno inclinado.' },
      { n: '02', title: 'Volumetría y materiales', desc: 'Integración de madera natural, terrazas abiertas y vistas panorámicas.' },
      { n: '03', title: 'Parcelación derivada', desc: 'El éxito del chalet dio origen a un desarrollo campestre completo en Charta.' }
    ]
  },
  cerro: {
    tag: 'Parque temático · Manaure, Cesar',
    model: 'cerro',
    before: './showroom/assets/cerro/bim-estructura.webp',
    after: './showroom/assets/cerro/planta-aerea.webp',
    labelBefore: '01 Esqueleto estructural BIM',
    labelAfter: '02 Parque temático 3D',
    steps: [
      { n: '01', title: 'Ingeniería BIM en cruz', desc: 'Cálculo exacto de columnas, losas y voladizos en la cumbre montañosa.' },
      { n: '02', title: 'Cerramiento y circulaciones', desc: 'Diseño de rampas, escalinatas y plazoletas contemplativas de 1.600 m².' },
      { n: '03', title: 'Hito de turismo religioso', desc: 'Proyección fotorrealista integrada a la Serranía del Perijá en Manaure.' }
    ]
  },
  ruitoque: {
    tag: 'Proceso constructivo · Ruitoque',
    model: 'ruitoque',
    before: './assets/23523523523235.webp',
    after: './showroom/assets/ruitoque/planta-aerea.webp',
    labelBefore: '01 Proceso en obra real',
    labelAfter: '02 Obra terminada aérea',
    steps: [
      { n: '01', title: 'Estructura metálica y piedra', desc: 'Montaje preciso en obra con mínima alteración del bosque existente.' },
      { n: '02', title: 'Integración paisajística', desc: 'Viviendas autosostenibles rodeadas de vegetación nativa en Ruitoque.' },
      { n: '03', title: 'Entrega llave en mano', desc: 'Materialización fiel al diseño arquitectónico y comercialización exitosa.' }
    ]
  },
  torre: {
    tag: 'Conceptualización · Lápiz a 3D',
    model: 'cerro',
    before: './assets/131232132131232.webp',
    after: './assets/123123213123.webp',
    labelBefore: '01 Boceto real a lápiz',
    labelAfter: '02 Modelo 3D volumétrico',
    steps: [
      { n: '01', title: 'Dibujo a mano alzada', desc: 'Primer concepto libre sobre papel para resolver altura y miradores.' },
      { n: '02', title: 'Digitalización en 3D', desc: 'Traslado inmediato del croquis a volumen tridimensional proporcional.' },
      { n: '03', title: 'Validación con el cliente', desc: 'Ajustes interactivos rápidos antes de pasar a planos constructivos.' }
    ]
  }
};
window.processCases = processCases;

let activeCaseKey = 'charta';
let useEnhancedRender = true;
let sideBySide = false;

const compareStage = document.getElementById('compare-stage');
const compareBefore = document.getElementById('compare-before');
const compareLine = document.getElementById('compare-line');
const imgBefore = document.getElementById('img-before');
const imgAfter = document.getElementById('img-after');
const sideBefore = document.getElementById('side-before');
const sideAfter = document.getElementById('side-after');
const labelBefore = document.getElementById('label-before');
const labelAfter = document.getElementById('label-after');
const sideBeforeLabel = document.getElementById('side-before-label');
const sideAfterLabel = document.getElementById('side-after-label');
const renderChoiceWrap = document.getElementById('renderChoice');
const stepsGrid = document.getElementById('process-steps-grid');

function syncBeforeImageWidth() {
  if (compareStage.clientWidth > 0) imgBefore.style.width = compareStage.clientWidth + 'px';
}
window.addEventListener('resize', syncBeforeImageWidth);

function loadProcessCase(key) {
  activeCaseKey = key;
  const data = processCases[key];
  const hasEnhanced = Boolean(data.enhancedAfter);
  renderChoiceWrap.classList.toggle('hidden', !hasEnhanced);

  const afterSrc = hasEnhanced && useEnhancedRender ? data.enhancedAfter : data.after;
  const beforeSrc = data.before;
  const afterTxt = hasEnhanced && useEnhancedRender ? data.labelAfterEnhanced : data.labelAfter;

  imgBefore.src = beforeSrc;
  imgAfter.src = afterSrc;
  sideBefore.src = beforeSrc;
  sideAfter.src = afterSrc;
  labelBefore.textContent = data.labelBefore;
  labelAfter.textContent = afterTxt;
  sideBeforeLabel.textContent = data.labelBefore;
  sideAfterLabel.textContent = afterTxt;
  document.getElementById('caseTagLabel').textContent = data.tag;

  stepsGrid.innerHTML = data.steps.map(s => `
    <div class="rounded-xl bg-charcoal border border-white/10 p-5">
      <span class="font-mono text-xs text-accent">${esc(s.n)}</span>
      <h3 class="text-base font-semibold text-white mt-1">${esc(s.title)}</h3>
      <p class="text-sm text-neutral-400 mt-1">${esc(s.desc)}</p>
    </div>
  `).join('');

  document.querySelectorAll('.case-tab').forEach(btn => {
    const active = btn.dataset.case === key;
    btn.classList.toggle('bg-white', active);
    btn.classList.toggle('text-obsidian', active);
    btn.classList.toggle('hover:text-obsidian', active);
    btn.classList.toggle('font-semibold', active);
    btn.classList.toggle('bg-graphite', !active);
    btn.classList.toggle('text-neutral-300', !active);
    btn.classList.toggle('hover:text-white', !active);
    btn.classList.toggle('border', !active);
    btn.classList.toggle('border-white/10', !active);
  });

  document.querySelectorAll('[data-render-choice]').forEach(btn => {
    const active = (btn.dataset.renderChoice === 'enhanced') === useEnhancedRender;
    btn.classList.toggle('bg-white', active);
    btn.classList.toggle('text-obsidian', active);
    btn.classList.toggle('hover:text-obsidian', active);
    btn.classList.toggle('text-neutral-400', !active);
    btn.classList.toggle('hover:text-white', !active);
  });

  syncBeforeImageWidth();
}
window.loadProcessCase = loadProcessCase;

document.querySelectorAll('.case-tab').forEach(btn => btn.addEventListener('click', () => loadProcessCase(btn.dataset.case)));
document.querySelectorAll('[data-render-choice]').forEach(btn => {
  btn.addEventListener('click', () => {
    useEnhancedRender = btn.dataset.renderChoice === 'enhanced';
    loadProcessCase(activeCaseKey);
  });
});

document.getElementById('compareViewToggle').addEventListener('click', e => {
  sideBySide = !sideBySide;
  const btn = e.currentTarget;
  btn.setAttribute('aria-pressed', String(sideBySide));
  document.getElementById('caseSliderPanel').hidden = sideBySide;
  document.getElementById('caseSideBySide').hidden = !sideBySide;
  btn.querySelector('span').textContent = sideBySide ? 'Ver con deslizador' : 'Ver lado a lado';
  if (!sideBySide) syncBeforeImageWidth();
});

document.getElementById('caseStudioBtn').addEventListener('click', () => jumpToStudio(processCases[activeCaseKey].model));
document.getElementById('openSideBefore').addEventListener('click', () => openLightbox(sideBefore.src, sideBeforeLabel.textContent));
document.getElementById('openSideAfter').addEventListener('click', () => openLightbox(sideAfter.src, sideAfterLabel.textContent));

let sliding = false;
function moveSlider(clientX) {
  const rect = compareStage.getBoundingClientRect();
  const pct = (Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * 100).toFixed(2) + '%';
  compareBefore.style.width = pct;
  compareLine.style.left = pct;
}
compareStage.addEventListener('pointerdown', e => { sliding = true; moveSlider(e.clientX); compareStage.setPointerCapture(e.pointerId); });
compareStage.addEventListener('pointermove', e => { if (sliding) moveSlider(e.clientX); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => compareStage.addEventListener(ev, () => { sliding = false; }));

loadProcessCase('charta');
