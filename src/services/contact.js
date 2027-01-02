/* Buen Sitio — formulario de contacto a WhatsApp */
'use strict';

// -----------------------------------------------------------------
// 7. CONTACT FORM VALIDATION -> WHATSAPP
// -----------------------------------------------------------------
const ALLOWED_PROFILES = [
  'Vivienda campestre o residencia exclusiva',
  'Inversionista o parcelación a gran escala',
  'Constructora o desarrollo BIM',
  'Municipio o proyecto turístico público'
];
const ALLOWED_LAND_STATES = [
  'Cuento con lote propio',
  'Busco terreno o lote en Ruitoque',
  'Terreno disponible para parcelación'
];

document.getElementById('contact-form').addEventListener('submit', e => {
  e.preventDefault();
  const cleanText = typeof window.clampText === 'function' ? window.clampText : (v, n) => String(v ?? '').trim().slice(0, n);
  const name = document.getElementById('c-name');
  const email = document.getElementById('c-email');
  const rawProfile = document.getElementById('c-profile').value;
  const rawLand = document.getElementById('c-land').value;
  const message = document.getElementById('c-message');

  const nameVal = cleanText(name.value, 100);
  const emailVal = cleanText(email.value, 160);
  const profile = ALLOWED_PROFILES.includes(rawProfile) ? rawProfile : ALLOWED_PROFILES[0];
  const land = ALLOWED_LAND_STATES.includes(rawLand) ? rawLand : ALLOWED_LAND_STATES[0];
  const msgVal = cleanText(message.value, 800);

  const errName = document.getElementById('err-name');
  const errEmail = document.getElementById('err-email');
  const errMsg = document.getElementById('err-message');

  const nameBad = nameVal.length < 2;
  const emailBad = emailVal.length < 5 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
  const msgBad = msgVal.length < 5;

  errName.classList.toggle('hidden', !nameBad);
  name.setAttribute('aria-invalid', String(nameBad));
  errEmail.classList.toggle('hidden', !emailBad);
  email.setAttribute('aria-invalid', String(emailBad));
  errMsg.classList.toggle('hidden', !msgBad);
  message.setAttribute('aria-invalid', String(msgBad));

  const firstInvalid = nameBad ? name : emailBad ? email : msgBad ? message : null;
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  if (navigator.onLine === false) {
    showToast('Sin conexión: conéctate a internet para enviar por WhatsApp.');
    return;
  }

  const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
    }, 1200);
  }

  const text = `Hola Buen Sitio, deseo contactar y agendar una cita.%0A%0A` +
    `Nombre: ${encodeURIComponent(nameVal)}%0A` +
    `Correo: ${encodeURIComponent(emailVal)}%0A` +
    `Perfil: ${encodeURIComponent(profile)}%0A` +
    `Terreno: ${encodeURIComponent(land)}%0A` +
    `Proyecto: ${encodeURIComponent(msgVal)}`;

  showToast('Abriendo conversación en WhatsApp…');
  window.open(`https://wa.me/573103553572?text=${text}`, '_blank', 'noopener,noreferrer');
});
