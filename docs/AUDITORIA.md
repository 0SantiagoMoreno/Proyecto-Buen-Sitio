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
| `marketplace/` | Anuncios de ejemplo y lógica local (`localStorage`) |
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
| Tailwind y Phosphor sin versión fija | Fijados en 3.4.17 y 2.1.2 (lo que ya se estaba cargando) |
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
- Ninguna de las dos páginas define política de seguridad de contenido (CSP).
- ESLint y GitHub Actions: requieren autorización para instalar.
- Google Fonts no permite fijar versión; Tailwind y Phosphor van sin SRI.
- Claves de `tour.json` que ningún script lee: `category`, `compareReady`, `description`, `group`, `hasDayNight`, `spaceId`, `subtitle`, `version`. Confirmar antes de borrar.
