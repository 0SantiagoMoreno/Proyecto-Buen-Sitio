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

  let valid = true;
  if (!name.value.trim()) { errName.classList.remove('hidden'); valid = false; } else errName.classList.add('hidden');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { errEmail.classList.remove('hidden'); valid = false; } else errEmail.classList.add('hidden');
  if (!message.value.trim()) { errMsg.classList.remove('hidden'); valid = false; } else errMsg.classList.add('hidden');
  if (!valid) return;

  const text = `Hola Buen Sitio, deseo contactar y agendar una cita.%0A%0A` +
    `Nombre: ${encodeURIComponent(name.value.trim())}%0A` +
    `Correo: ${encodeURIComponent(email.value.trim())}%0A` +
    `Perfil: ${encodeURIComponent(profile)}%0A` +
    `Terreno: ${encodeURIComponent(land)}%0A` +
    `Proyecto: ${encodeURIComponent(message.value.trim())}`;

  window.open(`https://wa.me/573103553572?text=${text}`, '_blank', 'noopener');
});
