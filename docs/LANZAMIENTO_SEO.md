# Lista de lanzamiento SEO — Proyecto Buen Sitio

Guía rápida para completar los servicios externos una vez se fusione `main` y se publique en `https://0santiagomoreno.github.io/Proyecto-Buen-Sitio/`. No se inventan IDs ni códigos en el repositorio.

## 1. Google Search Console e indexación
1. Crear la propiedad tipo **Prefijo de URL** para `https://0santiagomoreno.github.io/Proyecto-Buen-Sitio/`.
2. Verificar la propiedad (etiqueta meta o archivo HTML en la raíz, solo cuando tengas tu token real).
3. En **Sitemaps**, enviar `https://0santiagomoreno.github.io/Proyecto-Buen-Sitio/sitemap.xml`.
4. Usar **Inspección de URLs** para solicitar indexación de `/` y `/showroom/`.

## 2. Perfil de Negocio (Google Business Profile)
- Registrar la ficha real del estudio (nombre comercial exacto, zona de servicio en Colombia, horario, teléfono y enlace oficial).
- Verificar coherencia con los datos estructurados `ArchitecturalFirm` en `index.html`.

## 3. Analítica web (opcional)
- Si decides medir visitas y conversiones hacia WhatsApp, elegir una herramienta respetuosa con la privacidad (o GA4 con aviso de privacidad conforme a la Ley 1581 de 2012).
- Si se agrega un script externo de analítica, **actualizar explícitamente la CSP** (`script-src` y `connect-src`) en `index.html` y `showroom/index.html` — nunca debilitar `script-src 'self'` con `'unsafe-inline'`.

## 4. Verificación en vivo de `robots.txt` y rastreo
- Confirmar que `https://0santiagomoreno.github.io/Proyecto-Buen-Sitio/robots.txt` responde HTTP 200.
- Verificar que permite `/`, `/showroom/`, CSS, JS e imágenes y excluye `/docs/` y `/tests/`.

## 5. Encabezados y contenido
- Revisar periódicamente que `<h1>` y `<h2>` reflejen los servicios reales (arquitectura, diseño BIM, visualización 3D y comercialización inmobiliaria).
