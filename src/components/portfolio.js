/* Buen Sitio — miniaturas y filtros del portafolio */
'use strict';

// -----------------------------------------------------------------
// 4. FLAGSHIP THUMBNAIL SWAPPER & PORTFOLIO FILTERS
// -----------------------------------------------------------------
function swapProjectImage(targetImgId, src, btn) {
  const target = document.getElementById(targetImgId);
  if (!target || !btn) return;
  if (typeof window.isSafeAssetUrl === 'function' && !window.isSafeAssetUrl(src)) return;
  const resolved = src;
  if (typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion()) {
    target.src = resolved;
    target.style.opacity = '1';
  } else {
    target.style.opacity = '0.35';
    setTimeout(() => { target.src = resolved; target.style.opacity = '1'; }, 140);
  }
  btn.parentElement.querySelectorAll('.thumb-btn').forEach(s => {
    s.classList.remove('ring-2', 'ring-accent');
    s.classList.add('opacity-60');
  });
  btn.classList.add('ring-2', 'ring-accent');
  btn.classList.remove('opacity-60');
}
window.swapProjectImage = swapProjectImage;

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-swap-target][data-swap-src]');
  if (!btn) return;
  swapProjectImage(btn.dataset.swapTarget, btn.dataset.swapSrc, btn);
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(b => {
      const active = b === btn;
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
    document.querySelectorAll('.portfolio-item').forEach(item => {
      const show = filter === 'all' || item.dataset.category.split(' ').includes(filter);
      item.style.display = show ? 'block' : 'none';
    });
  });
});

document.querySelectorAll('.card-3d').forEach(card => {
  card.addEventListener('mousemove', e => {
    if (typeof window.prefersReducedMotion === 'function' && window.prefersReducedMotion()) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `rotateY(${x * 5}deg) rotateX(${-y * 5}deg)`;
  });
  card.addEventListener('mouseleave', () => { card.style.transform = 'rotateY(0deg) rotateX(0deg)'; });
});
