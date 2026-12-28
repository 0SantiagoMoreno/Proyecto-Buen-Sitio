/* Buen Sitio — visor de imágenes y ventanas legales */
'use strict';

// -----------------------------------------------------------------
// 6. LIGHTBOX & LEGAL MODALS
// -----------------------------------------------------------------
function openLightbox(src, caption) {
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox-caption').textContent = caption || 'Buen Sitio Arquitectura';
  const lb = document.getElementById('lightbox');
  lb.classList.remove('hidden'); lb.classList.add('flex');
}
window.openLightbox = openLightbox;

function closeLightbox() {
  const lb = document.getElementById('lightbox');
  lb.classList.add('hidden'); lb.classList.remove('flex');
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
  document.getElementById('legal-title').textContent = legalCopy[type].title;
  document.getElementById('legal-body').textContent = legalCopy[type].body;
  const m = document.getElementById('legal-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
}
window.openLegalModal = openLegalModal;

function closeLegalModal() {
  const m = document.getElementById('legal-modal');
  m.classList.add('hidden'); m.classList.remove('flex');
}
window.closeLegalModal = closeLegalModal;

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeLightbox();
    closeLegalModal();
    closePublishModal();
    closeListingModal();
    if (menuOpen) setMenuState(false);
  }
});
