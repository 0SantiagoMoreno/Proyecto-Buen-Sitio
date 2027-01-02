/* Buen Sitio — apariciones al hacer scroll */
'use strict';

// -----------------------------------------------------------------
// 2. SCROLL REVEALS & WORD-BY-WORD TAGLINE
// -----------------------------------------------------------------
const reducedScroll = typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion();

const revealObs = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObs.unobserve(entry.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
document.querySelectorAll('.reveal').forEach(el => {
  if (reducedScroll) el.classList.add('is-visible');
  else revealObs.observe(el);
});

const taglineEl = document.getElementById('tagline-reveal');
const wordSpans = taglineEl.textContent.trim().split(/\s+/).map(w => {
  const span = document.createElement('span');
  span.className = 'tagline-word';
  span.textContent = w;
  return span;
});
taglineEl.textContent = '';
wordSpans.forEach(s => taglineEl.appendChild(s));

let taglineTicking = false;
function updateTaglineReveal() {
  taglineTicking = false;
  if (typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion()) {
    wordSpans.forEach(span => span.classList.add('is-lit'));
    return;
  }
  const rect = taglineEl.getBoundingClientRect();
  const vh = window.innerHeight;
  const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.55)));
  const litCount = Math.floor(progress * (wordSpans.length + 1));
  wordSpans.forEach((span, idx) => span.classList.toggle('is-lit', idx < litCount));
}
if (!reducedScroll) {
  window.addEventListener('scroll', () => {
    if (!taglineTicking) {
      taglineTicking = true;
      requestAnimationFrame(updateTaglineReveal);
    }
  }, { passive: true });
}
updateTaglineReveal();

// Jump helper from Hero / Obras / Comparator to Estudio 3D
function jumpToStudio(modelKey) {
  if (typeof window.selectSiteModel === 'function') {
    window.selectSiteModel(modelKey);
  }
  const behavior = (typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion()) ? 'auto' : 'smooth';
  document.getElementById('estudio').scrollIntoView({ behavior });
}
window.jumpToStudio = jumpToStudio;

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-jump-studio]');
  if (btn) jumpToStudio(btn.dataset.jumpStudio);
});
