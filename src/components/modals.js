/* Buen Sitio — visor de imágenes y ventanas legales con trampa de foco */
'use strict';

// -----------------------------------------------------------------
// 6. LIGHTBOX, LEGAL & ACCESSIBLE MODAL FOCUS MANAGEMENT
// -----------------------------------------------------------------
const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const modalLastFocus = new Map();
let activeModal = null;

function openModalDialog(modal) {
  if (!modal) return;
  modalLastFocus.set(modal, document.activeElement);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  activeModal = modal;
  const first = modal.querySelector(FOCUSABLE_SEL);
  if (first) first.focus();
}
window.openModalDialog = openModalDialog;

function closeModalDialog(modal) {
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (activeModal === modal) activeModal = null;
  const prev = modalLastFocus.get(modal);
  modalLastFocus.delete(modal);
  if (prev && typeof prev.focus === 'function' && document.contains(prev)) prev.focus();
}
window.closeModalDialog = closeModalDialog;

function openLightbox(src, caption) {
  if (typeof window.isSafeAssetUrl === 'function' && !window.isSafeAssetUrl(src)) return;
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox-caption').textContent = caption || 'Buen Sitio Arquitectura';
  openModalDialog(document.getElementById('lightbox'));
}
window.openLightbox = openLightbox;

function closeLightbox() {
  closeModalDialog(document.getElementById('lightbox'));
}
window.closeLightbox = closeLightbox;

const legalCopy = {
  privacidad: {
    title: 'Política de privacidad',
    body: 'Los datos suministrados en el formulario de contacto se utilizan únicamente para coordinar asesorías arquitectónicas, propuestas BIM o información comercial de proyectos desarrollados por Buen Sitio Arquitectura y Comercialización. Tratamiento conforme a la Ley 1581 de 2012.'
  },
  terminos: {
    title: 'Términos de uso',
    body: 'Las imágenes, maquetas 3D, renders y planos exhibidos en este portal pertenecen a Buen Sitio Arquitectura y Comercialización. Las especificaciones definitivas de cada obra se formalizan mediante contrato técnico y licenciamiento vigente.'
  }
};
function openLegalModal(type) {
  if (!Object.prototype.hasOwnProperty.call(legalCopy, type)) return;
  document.getElementById('legal-title').textContent = legalCopy[type].title;
  document.getElementById('legal-body').textContent = legalCopy[type].body;
  openModalDialog(document.getElementById('legal-modal'));
}
window.openLegalModal = openLegalModal;

function closeLegalModal() {
  closeModalDialog(document.getElementById('legal-modal'));
}
window.closeLegalModal = closeLegalModal;

const modalClosers = {
  lightbox: closeLightbox,
  legal: closeLegalModal,
  publish: () => { if (window.closePublishModal) window.closePublishModal(); },
  listing: () => { if (window.closeListingModal) window.closeListingModal(); }
};

document.addEventListener('click', e => {
  const lbSrcBtn = e.target.closest('[data-lightbox-src]');
  if (lbSrcBtn) {
    openLightbox(lbSrcBtn.dataset.lightboxSrc, lbSrcBtn.dataset.lightboxCaption);
    return;
  }
  const lbTargetBtn = e.target.closest('[data-lightbox-target]');
  if (lbTargetBtn) {
    const targetImg = document.getElementById(lbTargetBtn.dataset.lightboxTarget);
    if (targetImg) openLightbox(targetImg.getAttribute('src') || targetImg.src, lbTargetBtn.dataset.lightboxCaption);
    return;
  }
  const legalBtn = e.target.closest('[data-legal-modal]');
  if (legalBtn) {
    openLegalModal(legalBtn.dataset.legalModal);
    return;
  }
  const closeBtn = e.target.closest('[data-close-modal]');
  if (closeBtn && Object.prototype.hasOwnProperty.call(modalClosers, closeBtn.dataset.closeModal)) {
    modalClosers[closeBtn.dataset.closeModal]();
  }
});

[
  ['lightbox', closeLightbox],
  ['legal-modal', closeLegalModal],
  ['publish-modal', modalClosers.publish],
  ['listing-modal', modalClosers.listing]
].forEach(([id, closeFn]) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', e => { if (e.target === el) closeFn(); });
});

window.addEventListener('keydown', e => {
  if (e.key === 'Tab' && activeModal && !activeModal.classList.contains('hidden')) {
    const items = [...activeModal.querySelectorAll(FOCUSABLE_SEL)].filter(el => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
    return;
  }
  if (e.key === 'Escape') {
    closeLightbox();
    closeLegalModal();
    if (window.closePublishModal) window.closePublishModal();
    if (window.closeListingModal) window.closeListingModal();
    if (typeof menuOpen !== 'undefined' && menuOpen) setMenuState(false);
  }
});
