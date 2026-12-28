/* Buen Sitio — formulario de contacto a WhatsApp */
'use strict';

// -----------------------------------------------------------------
// 7. CONTACT FORM VALIDATION -> WHATSAPP
// -----------------------------------------------------------------
document.getElementById('contact-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('c-name');
  const email = document.getElementById('c-email');
  const profile = document.getElementById('c-profile').value;
  const land = document.getElementById('c-land').value;
  const message = document.getElementById('c-message');

  const errName = document.getElementById('err-name');
  const errEmail = document.getElementById('err-email');
  const errMsg = document.getElementById('err-message');

  const nameBad = !name.value.trim();
  const emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
  const msgBad = !message.value.trim();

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
    `Nombre: ${encodeURIComponent(name.value.trim())}%0A` +
    `Correo: ${encodeURIComponent(email.value.trim())}%0A` +
    `Perfil: ${encodeURIComponent(profile)}%0A` +
    `Terreno: ${encodeURIComponent(land)}%0A` +
    `Proyecto: ${encodeURIComponent(message.value.trim())}`;

  showToast('Abriendo conversación en WhatsApp…');
  window.open(`https://wa.me/573103553572?text=${text}`, '_blank', 'noopener');
});
