# Auditoría — Proyecto Buen Sitio (2026-12-28)

Base: rama `feat/chalet-charta-3d` (9ca919a) con cambios locales.

## 1. Ramas
| Rama | Commit | Contenido |
|---|---|---|
| `main` / `origin/main` | f1649a7 | Solo `index.html` y `BuenSitio Maqueta.html`; no tiene showroom |
| `origin/Showroom-Renders360` | ae5b948 | 4 commits por delante de `main`: versión de trabajo |
| `feat/chalet-charta-3d` | 9ca919a + cambios | Maquetas, pantallas y reorganización |

Si la web publicada sale de `main`, el showroom no está publicado (la configuración de despliegue no se revisó).

## 2. Mapa del proyecto
| Ruta | Responsabilidad |
|---|---|
| `index.html` | Estructura de la página principal (89 KB) |
| `assets/` | Imágenes y video de la página principal |
| `src/` | `config/`, `styles/`, `utils/`, `components/`, `services/` de la página principal |
| `marketplace/` | Explorador de propiedades: `demo-listings.js` (fuente única de lugares y anuncios de ejemplo), `map.js` (Leaflet 1.9.4 por CDN con SRI y teselas de OpenStreetMap, carga diferida), `marketplace.js` (filtros, directorio, fichas y publicación en `localStorage`) y su hoja de estilos. El mapa no carga en `file://` porque OpenStreetMap exige origen; su servicio gratuito es para tráfico moderado. La CSP de `index.html` permite solo `unpkg.com/leaflet@1.9.4/dist/` (script y estilo) y `tile.openstreetmap.org` (imagen) |
| `showroom/index.html` + `styles/` | Estructura y estilos del showroom |
| `showroom/js/core/` | Estado y vistas del recorrido; caché de imágenes |
| `showroom/js/panorama/`, `controls/`, `components/` | Motor 360°, comparación, gestos, plantilla y enlace de la página |
| `showroom/js/studio3d/` | Visor 3D: cámara, materiales, entorno, luces, resplandor, respaldo por CPU |
| `showroom/js/models/` | Una maqueta por archivo |
| `showroom/data/` | `tour.json` (fuente) y `tour-data.js` (generado) |
| `showroom/vendor/` | Three.js r128 |
| `tests/` | Validación de datos y rutas, huella 3D y prueba del recorrido |

Backend, base de datos, autenticación y pagos: **no existen**. El contacto abre WhatsApp.

## 3. Resuelto
| Hallazgo | Resultado |
|---|---|
| Página principal de 12 MB con Base64 | HTML de 89 KB; imágenes y video en `assets/`; el video se descarga al reproducirlo |
| Motor 3D viejo sin uso (~635 KB) | Eliminado |
| 404 en cada visita | Sin 404 |
| Miniaturas = panorámica completa | 18 miniaturas: de 19 MB a 262 KB |
| Render nocturno descargado de día | Solo se descarga al pasar a Noche |
| «Capa BIM» de Ruitoque mostraba un render | Captura de la maqueta en modo BIM, rotulada como conceptual |
| Noche del Cerro = panorámica 360° plana | Versión nocturna del render de día (imagen editada, no un render nuevo) |
| `tour-data.js` editado a mano | Lo genera `node tests/validar.mjs --write` |
| Archivos de 1.700 y 3.300 líneas | Divididos en módulos con scripts clásicos (siguen abriendo con `file://`) |
| Pantalla en blanco si el navegador perdía el 3D | Aviso con botón «Recargar»; se quita solo si el 3D vuelve |
| Nombres insertados con `innerHTML` sin escapar | Se escapan con `BuenSitioTour.esc` |
| `buensitio:selectProject` aceptaba cualquier origen | Solo de la página que incrusta el showroom, mismo origen |
| Tailwind y Phosphor sin versión fija | Ya no se cargan de CDN: CSS precompilado e iconos SVG (ver §6) |
| Un registro dañado en `localStorage` dejaba el catálogo vacío | Se descartan los registros sin nombre o ubicación |
| 16 imágenes repetidas entre `assets/` y `showroom/assets/` | Una sola copia; la página principal apunta a `showroom/assets/` |
| Copia antigua `BuenSitio Maqueta.html` y 5 interiores sin uso | Eliminados (siguen en el historial de Git) |
| Código de diagnóstico, estilos del visor viejo y funciones sin referencias | Eliminados |
| Funciones sin uso en el visor 3D | Eliminadas (`rails`, `deck`, `hedge`, `palm`, `groundBase`) |

También: móvil horizontal, pestaña CAD a 320 px, botones pequeños, doble scroll del showroom incrustado, visor pequeño en pantallas grandes, cruz cortada en vertical, zoom con dos dedos, pérgola de Ruitoque sin GPU y nombres de proyecto inválidos en la URL.

## 4. Pruebas ejecutadas
- `node tests/validar.mjs`: rutas, espejo de datos, escenas, zonas y saltos.
- `tests/huella-3d.js`: las 18 vistas (3 proyectos × 3D/BIM/CAD × día/noche) dan la misma huella antes y después de dividir el visor. La huella cubre objetos, posiciones, materiales y luces; en la primera pasada tras cargar, «Cerro 3D día» puede diferir, así que se compara la segunda.
- `tests/prueba-recorrido.js`: 17 zonas, comparación, capa BIM, hoja de espacios, render día/noche; sin errores ni imágenes rotas.
- Página principal: menú, comparador, visores, filtros, publicar (local), contacto sin enviar, video, preguntas frecuentes.
- Tamaños simulados 375×812, 812×375 y 1920×1080 sin desbordes (320, 768 y 1280 probados antes de la reorganización).
- `file://` en Edge sin ventana: cargan las dos páginas sin errores.
- Modo sin WebGL (respaldo por CPU).
- Pérdida y recuperación forzadas del contexto WebGL en maqueta 3D y recorrido 360°; etiqueta con HTML hostil mostrada como texto; mensaje de una ventana que no es la contenedora, ignorado.

**No probado:** teléfono o tableta reales, Safari/iOS, Firefox (no está instalado), pantalla completa (el panel de vista previa la rechaza; el botón sí llama a la función), envío real por WhatsApp.

## 5. Pendiente
- ESLint y GitHub Actions: requieren autorización para instalar.
- Google Fonts no permite fijar versión en su hoja CSS externa.
- Claves de `tour.json` que ningún script lee: `category`, `compareReady`, `description`, `group`, `hasDayNight`, `spaceId`, `subtitle`, `version`. Confirmar antes de borrar.

## 6. Mejoras de experiencia web profesional — Todas las fases (2026-12-28)
- **Fase 0 — Reglas permanentes:** los 15 estándares de experiencia web profesional quedaron centralizados en `AGENTS.md` (con principio de proporcionalidad).
- **Fase 1 — Rendimiento y carga diferida:** reemplazado **Tailwind Play CDN** por `src/styles/tokens.css` + `src/styles/tailwind.min.css` (`24 KB` minificado); eliminado **Phosphor CDN** (33 iconos SVG inline en `index.html` y 4 en `marketplace/marketplace.js`); Google Fonts no bloqueante; `width`/`height`/`decoding="async"` y `loading="lazy"` en imágenes bajo el pliegue; `fetchpriority="high"` + `srcset`/`sizes` (`720w` / `1400w`) en el héroe LCP; `#showroomEmbedFrame` diferido con `IntersectionObserver`/activación manual, vista previa progresiva, skeleton, error y reintento.
- **Fase 2 — Accesibilidad WCAG 2.2 AA y movimiento:** `role="tablist"` → `role="group"` con `aria-pressed`; contraste corregido (`neutral-400` y `.tagline-word` inicial `rgba(255,255,255,0.56)`); jerarquía de encabezados corregida en footer (`h2`) y showroom (`h1` `sr-only` → `h2` → `h3`); eliminados los 19 `div[onclick]`; `aria-label` en los 17 botones sin nombre; `autocomplete`/`spellcheck`/`aria-describedby`/`aria-invalid`/`role="alert"` y aviso offline en contacto; trampa y restauración de foco en modales (`modals.js`); controles táctiles ≥ 36 px (`small32 = 0`); `@media (prefers-reduced-motion: reduce)` en `src/styles/main.css` y JS; 0 `transition-all`.
- **Fase 3 — Estados, skeletons y resiliencia 3D:** cargador diferido `showroom/js/core/engine-loader.js` para Three.js y los 10 módulos de Estudio 3D/modelos (compatible con `file://`, `localhost` y GitHub Pages); `AbortController` en `showroom/js/core/image-cache.js` para cancelar precargas obsoletas en HTTP/HTTPS; shimmer `.bs-skeleton` en marketplace y overlays de vista previa progresiva/error/reintento en escenas 360° y modo 3D; monitor `online`/`offline` en portada y showroom; liberación real al salir de 3D (`context.dispose()`, `bloom.dispose()`, geometrías/edges y `builtKey = null` — heap **21,84 MB → 10,99 MB**); pausa de `requestAnimationFrame` en `visibilitychange`; sombras adaptativas (`1024` < 768 px / `2048` escritorio); `tests/huella-3d.js` actualizado para invocar `window.__ENSURE_STUDIO3D__()`.
- **Fase 4 — SEO y limpieza de recursos:** tokens centralizados en `src/styles/tokens.css`; logo unificado en `assets/logo-dark.webp` (`640×121`, `15 KB` vs `103 KB` duplicado); eliminados `BuenSitio Maqueta.html` (11,16 MB), los 8 recursos sin referencia (3,97 MB) y duplicados de `showroom/assets/brand/` (**peso total del repo: 63,72 MB → 49,09 MB**); `sitemap.xml`, `robots.txt` con sitemap, `canonical`, `og:url`, URLs absolutas en `og:image`/`twitter:image` y JSON-LD real (`https://0santiagomoreno.github.io/Proyecto-Buen-Sitio/`).
- **Ajuste LCP móvil del showroom:** portada inicial de Cerro de la Cruz pre-renderizada en `showroom/index.html` con `srcset`/`sizes` (`exterior-720.webp` 720×405, ~35 KiB + `exterior.webp` 1280×720), hidratación in-place en `showroom/js/components/tour-template.js` sin recrear `.sr-opening-img`, limpieza de `srcset`/`sizes` al cambiar de proyecto en `showroom/js/core/showroom.js`, y `<script defer>` en los 9 scripts del showroom. `lcp-discovery-insight` pasó a `priorityHinted: true`, `requestDiscoverable: true`, `eagerlyLoaded: true`.

### Comparativa Lighthouse real — Estado inicial (`0ec3430`) vs Final
| Página / Perfil | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | Peso total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `index.html` Móvil (antes) | 41 | 91 | 100 | 100 | 4,8 s | 4,8 s | 2 560 ms | 0 | 6 187 KiB |
| `index.html` Móvil (final) | **99** | **100** | **100** | **100** | **1,7 s** | **1,7 s** | **20 ms** | **0,055** | **1 252 KiB** |
| `index.html` Escritorio (antes) | 83 | 91 | 100 | 100 | 1,1 s | 1,7 s | 230 ms | 0,002 | 6 227 KiB |
| `index.html` Escritorio (final) | **100** | **100** | **100** | **100** | **0,4 s** | **0,7 s** | **0 ms** | **0,026** | **1 339 KiB** |
| `showroom/` Móvil (antes) | 83 | 100 | 100 | 91 | 1,4 s | 4,6 s | 80 ms | 0,003 | 1 150 KiB |
| `showroom/` Móvil (final) | **98** | **100** | **100** | **100** | **1,1 s** | **2,4 s** | **0 ms** | **0,01** | **362 KiB** |
| `showroom/` Escritorio (antes) | 99 | 100 | 100 | 91 | 0,4 s | 0,9 s | 0 ms | 0 | 1 150 KiB |
| `showroom/` Escritorio (final) | **100** | **100** | **100** | **100** | **0,3 s** | **0,5 s** | **0 ms** | **0,001** | **362 KiB** |

**Verificado hoy:** `node tests/validar.mjs` (`OK: 226 rutas, 3 proyectos`), `http://` y `file://` (0 errores de consola/JS), 6 viewports sin desbordamientos (`320, 375, 768, 812×375, 1280, 1920`), `small32 = 0`, flujos de marketplace, contacto, modales, `prefers-reduced-motion`, banner offline, ciclo diferido 3D (`Recorrido` → `3D` → `Recorrido` → `BIM`), cambio responsive de `srcset`/`sizes` en `cerro` → `charta` → `ruitoque` → `cerro` y `?project=charta&embed=1`.
**No re-ejecutado hoy:** `tests/prueba-recorrido.js` (excede 25 s bajo SwiftShader software), `tests/huella-3d.js` (18 vistas 3D bajo SwiftShader), dispositivos físicos, Safari/iOS y Firefox.

## 7. Monitoreo QA y endurecimiento de ciberseguridad (2026-12-31)
- **Baseline detectado antes de endurecer:**
  - `index.html` (37 handlers inline), `showroom/index.html` (1 `onload` inline) y `marketplace/marketplace.js` (1 `onclick` inline + 2 `.onclick =`) carecían de `<meta http-equiv="Content-Security-Policy">` y `<meta name="referrer">`.
  - Un registro corrupto en `localStorage['buensitio-listings']` (`location: null`, precio/área negativos, `img: 'https://tracker.invalid/x.png'`) se renderizaba sin filtrar y provocaba `TypeError: Cannot read properties of null (reading 'toLocaleLowerCase')` al filtrar.
  - En `showroom/js/components/page.js`, un `postMessage` desde la misma ventana cuando estaba abierto fuera de un iframe (`window.parent === window.self`) era aceptado (detectado por la nueva suite automatizada).
- **Endurecimiento aplicado (integrado sobre `origin/main` `c56a064`):**
  - Eliminados el 100 % de `onclick`/`onload` inline en `index.html`, `showroom/index.html` y `marketplace/marketplace.js`, migrados a delegación `data-*`, `data-async-stylesheet` y `addEventListener`.
  - Activada `<meta http-equiv="Content-Security-Policy">` con `script-src 'self'` (sin `'unsafe-inline'` ni `'unsafe-eval'`) y `<meta name="referrer" content="strict-origin-when-cross-origin">` en ambas páginas.
  - Añadidas utilidades `clampText` e `isSafeAssetUrl` en `src/utils/helpers.js`; aplicadas en `modals.js` (`openLightbox`, `openLegalModal` con `hasOwnProperty`), `portfolio.js` (`swapProjectImage`) y `marketplace.js`.
  - `marketplace/marketplace.js`: esquema estricto `sanitizeListing`, tipos permitidos, cotas `price` (`1..50 000 000 000`) y `area` (`1..1 000 000`), techo de `25` propiedades locales, saneado y reescritura al iniciar, prevención de doble envío (`1,5 s`).
  - `src/services/contact.js`: `clampText`, listas blancas explícitas para `profile`/`land`, `maxlength` en HTML y `rel="noopener noreferrer"` (también en los 3 enlaces externos `wa.me`).
  - `showroom/js/components/page.js`: bloquea `postMessage` cuando `window.parent === window.self`.
  - `robots.txt` (`Disallow: /docs/`, `Disallow: /tests/`), `.gitignore` endurecido (`.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `secrets/`, `node_modules/`, `dist/`), guía `docs/LANZAMIENTO_SEO.md`, `<h3 id="legal-title">Información legal</h3>` y reglas permanentes en `AGENTS.md` (conservando la política `Limpieza permanente` de `c56a064`).
- **Guardas y monitoreo permanentes creados:**
  - `tests/validar.mjs`: ampliado con chequeos estáticos de handlers inline, CSP/`referrer`, `rel="noopener noreferrer"`, `transition-all`, patrones de secretos y `robots.txt`.
  - `tests/monitoreo_qa_seguridad.py`: 12 pruebas automatizadas de usuario real + seguridad defensiva (Playwright sobre `http://` y `file://`, CSP efectiva, `localStorage` hostil, manipulación de formularios, `postMessage`/parámetros hostiles en showroom, 6 viewports responsive y modo offline).
- **Lighthouse medido en la pasada previa sobre `fb9dbb4` (tras endurecer CSP):**
  - `index.html` Móvil: Perf **98**, A11y **100**, BP **100**, SEO **100** | FCP `1,8 s`, LCP `1,8 s`, TBT `0 ms`, CLS `0,055` | `console_errs=0`, `csp_xss_score=1`.
  - `index.html` Escritorio: Perf **100**, A11y **100**, BP **100**, SEO **100** | FCP `0,4 s`, LCP `0,7 s`, TBT `0 ms`, CLS `0,026` | `console_errs=0`, `csp_xss_score=1`.
  - `showroom/` Móvil: Perf **99**, A11y **100**, BP **100**, SEO **100** | FCP `1,1 s`, LCP `2,3 s`, TBT `20 ms`, CLS `0,01` | `console_errs=0`, `csp_xss_score=1`.
  - `showroom/` Escritorio: Perf **100**, A11y **100**, BP **100**, SEO **100** | FCP `0,3 s`, LCP `0,6 s`, TBT `0 ms`, CLS `0,001` | `console_errs=0`, `csp_xss_score=1`.
