/* Buen Sitio — menú y cabecera */
'use strict';

// -----------------------------------------------------------------
// 1. FLUID ISLAND MENU + SMART AUTO-HIDING HEADER
// -----------------------------------------------------------------
const siteNav = document.getElementById('site-nav');
const navRevealBtn = document.getElementById('nav-reveal-btn');
const navDismissBtn = document.getElementById('nav-dismiss-btn');
const menuToggle = document.getElementById('menu-toggle');
const fullscreenMenu = document.getElementById('fullscreen-menu');
const ham1 = document.getElementById('ham-line-1');
const ham2 = document.getElementById('ham-line-2');
const staggerLinks = document.querySelectorAll('.menu-stagger');
let menuOpen = false;
let navForcedVisible = false;
let revealScrollY = 0;

function syncSmartHeader() {
  if (!siteNav || !navRevealBtn) return;
  const scrolled = window.scrollY >= 60;
  if (!scrolled || menuOpen) {
    siteNav.classList.remove('is-auto-hidden', 'is-revealed');
    navRevealBtn.classList.remove('is-visible');
    navRevealBtn.setAttribute('aria-expanded', 'false');
    if (!scrolled) navForcedVisible = false;
  } else if (navForcedVisible) {
    siteNav.classList.remove('is-auto-hidden');
    siteNav.classList.add('is-revealed');
    navRevealBtn.classList.remove('is-visible');
    navRevealBtn.setAttribute('aria-expanded', 'true');
  } else {
    siteNav.classList.add('is-auto-hidden');
    siteNav.classList.remove('is-revealed');
    navRevealBtn.classList.add('is-visible');
    navRevealBtn.setAttribute('aria-expanded', 'false');
  }
}

function setMenuState(open) {
  menuOpen = open;
  menuToggle.setAttribute('aria-expanded', String(open));
  fullscreenMenu.classList.toggle('opacity-0', !open);
  fullscreenMenu.classList.toggle('pointer-events-none', !open);
  fullscreenMenu.classList.toggle('opacity-100', open);
  fullscreenMenu.classList.toggle('pointer-events-auto', open);
  ham1.classList.toggle('-translate-y-1', !open);
  ham1.classList.toggle('rotate-45', open);
  ham2.classList.toggle('translate-y-1', !open);
  ham2.classList.toggle('-rotate-45', open);
  staggerLinks.forEach(el => {
    el.classList.toggle('translate-y-12', !open);
    el.classList.toggle('opacity-0', !open);
    el.classList.toggle('translate-y-0', open);
    el.classList.toggle('opacity-100', open);
  });
  if (!open && window.scrollY >= 60) navForcedVisible = false;
  syncSmartHeader();
}
menuToggle.addEventListener('click', () => setMenuState(!menuOpen));
staggerLinks.forEach(l => l.addEventListener('click', () => setMenuState(false)));

if (navRevealBtn) {
  navRevealBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navForcedVisible = true;
    revealScrollY = window.scrollY;
    syncSmartHeader();
  });
}
if (navDismissBtn) {
  navDismissBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navForcedVisible = false;
    syncSmartHeader();
  });
}
if (siteNav) {
  siteNav.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      if (window.scrollY >= 60) {
        navForcedVisible = false;
        syncSmartHeader();
      }
    });
  });
}
document.addEventListener('pointerdown', (e) => {
  if (!navForcedVisible || menuOpen || window.scrollY < 60) return;
  if (siteNav && siteNav.contains(e.target)) return;
  if (navRevealBtn && navRevealBtn.contains(e.target)) return;
  if (fullscreenMenu && fullscreenMenu.contains(e.target)) return;
  navForcedVisible = false;
  syncSmartHeader();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (navForcedVisible || menuOpen)) {
    if (menuOpen) setMenuState(false);
    navForcedVisible = false;
    syncSmartHeader();
  }
});
let headerTicking = false;
window.addEventListener('scroll', () => {
  if (headerTicking) return;
  headerTicking = true;
  requestAnimationFrame(() => {
    headerTicking = false;
    if (navForcedVisible && !menuOpen && window.scrollY >= 60 && (window.scrollY - revealScrollY) >= 40) {
      navForcedVisible = false;
    }
    syncSmartHeader();
  });
}, { passive: true });
syncSmartHeader();
