# Reglas permanentes — Proyecto Buen Sitio

Fuente única de instrucciones para cualquier asistente (Antigravity la carga automáticamente y `CLAUDE.md` la referencia mediante `@AGENTS.md`) o colaborador. Léelas antes de cada cambio.
Estado y deuda técnica: `docs/AUDITORIA.md`.

No basta con que una funcionalidad funcione: debe cumplir estándares modernos de experiencia de usuario, rendimiento, accesibilidad, estabilidad visual y calidad de producción, respondiendo adecuadamente ante cualquier estado del sistema.

**Principio de proporcionalidad:** cada nueva funcionalidad debe cumplir estos criterios antes de considerarse terminada, **sin implementar componentes, animaciones, herramientas o mecanismos de carga innecesarios simplemente para marcar esta lista**.

## Arquitectura
- Sitio estático, sin compilación ni backend. Debe funcionar en `file://`, `localhost` y GitHub Pages.
- `index.html`: página principal y marketplace. `showroom/`: recorrido 360° y estudio 3D.
- Recorrido (`showroom/js/core`, `panorama`, `controls`), estudio 3D (`studio3d`, `models`) y `marketplace/` no dependen entre sí.
- Scripts clásicos (no módulos ES), cargados en orden desde el HTML. Ver el mapa en `docs/AUDITORIA.md`.
- Tokens compartidos en `src/styles/tokens.css` y Tailwind precompilado en `src/styles/tailwind.min.css` (sin Play CDN en runtime; para regenerar tras añadir clases: `npx tailwindcss@3.4.17 -c src/config/tailwind.config.js -i src/styles/tailwind.input.css -o src/styles/tailwind.min.css --minify`).
- No crear backend, frameworks ni dependencias sin una necesidad demostrada y autorización.

## Código
- Simple primero (KISS, YAGNI). Una responsabilidad por archivo y por función.
- Antes de crear algo, buscar si ya existe y reutilizarlo. Sin funciones, estados, eventos, componentes de carga ni estilos duplicados.
- No mezclar en un mismo archivo estructura, estilos, datos y lógica nuevos.
- No editar `three.min.js`. Sin código muerto.
- No añadir imágenes ni video en Base64.

## Datos
- `showroom/data/tour.json` es la fuente. No editar `tour-data.js`: se genera con `node tests/validar.mjs --write`.
- Cada escena nueva lleva su miniatura `-thumb.webp` de 480 px de ancho.
- Verificar identificadores, referencias entre escenas y que cada ruta exista.
- No inventar datos de negocio. Lo conceptual se rotula como conceptual.

## Carga, Rendimiento y Core Web Vitals

### 1. Skeleton Loading
- Implementa Skeleton Loaders reutilizables (sin duplicar componentes) donde exista contenido con tiempo de carga: marketplace, tarjetas de proyectos, galerías, imágenes arquitectónicas, planos interactivos, recorridos virtuales, modelos 3D y contenido dinámico.
- Respetar las dimensiones del contenido definitivo para evitar saltos visuales (CLS).
- Prohibido agregar tiempos de espera artificiales.

### 2. Lazy Loading
- Aplicar carga diferida a recursos no necesarios en la carga inicial: imágenes fuera de pantalla, panorámicas 360°, modelos 3D, texturas, videos, módulos JavaScript pesados, galerías y recursos secundarios.
- No descargar elementos que el usuario todavía no necesita.

### 3. Progressive Loading
- Mostrar vistas previas ligeras o miniaturas mientras se cargan los recursos definitivos.
- Priorizar la calidad visual de los renders arquitectónicos sin perjudicar la velocidad inicial.

### 4. Gestión inteligente de carga y optimización de recursos
- Priorizar recursos críticos; usar `preload`, `prefetch` y `preconnect` únicamente cuando aporten una mejora comprobable.
- Evitar descargas simultáneas de todos los recursos pesados; cancelar solicitudes obsoletas (`AbortController` o anulación equivalente) cuando sea técnicamente viable; prevenir solicitudes duplicadas y condiciones de carrera.
- Aplicar cuando corresponda sin sacrificar la calidad arquitectónica: compresión de imágenes, formatos WebP y AVIF organizados por proyecto, imágenes responsive (`srcset`/`sizes`), caché, minificación, code splitting, tree shaking (si existe una herramienta de compilación compatible), eliminación de JavaScript innecesario y CSS sin utilizar.
- Cada imagen existe una sola vez. Las que comparten la página principal y el showroom viven en `showroom/assets/`.

### 5. Core Web Vitals
- Monitorear y optimizar con objetivos medibles:
  - **LCP** <= 2,5 s.
  - **INP** <= 200 ms.
  - **CLS** <= 0,1.
- Medir resultados reales; nunca declarar que se cumplen sin verificarlos.

## Estados obligatorios de interfaz
- Toda funcionalidad asíncrona o dinámica debe contemplar y centralizar en componentes reutilizables:
  - **Loading:** cargando.
  - **Success:** operación exitosa.
  - **Error:** ocurrió un error con mensaje claro.
  - **Empty:** sin resultados.
  - **Offline:** sin conexión, cuando corresponda.
  - **Disabled:** acción temporalmente deshabilitada.
  - **Retry:** posibilidad de reintentar.
- Prohibido dejar pantallas blancas, botones que no responden o errores silenciosos.

## Experiencia profesional 3D y Recorridos
- Aplica a Three.js, WebGL, showroom y recorridos virtuales:
  - Mostrar una vista previa mientras se prepara el modelo o escena.
  - Presentar indicadores de progreso reales cuando sea posible.
  - Inicializar motores 3D únicamente al abrirlos o cuando sean necesarios; nunca bloquear toda la página durante la descarga.
  - Adaptar la resolución (`devicePixelRatio` y calidad) según las capacidades del dispositivo.
  - Controlar el consumo de memoria; detener el motor al salir y liberar (`dispose`) geometrías, materiales y texturas sin utilizar.
  - Pausar animaciones y ciclos `requestAnimationFrame` cuando el visualizador o la pestaña no estén activos.
  - Proporcionar alternativa funcional si WebGL no está disponible o si se pierde el contexto.
- No cambiar modelos arquitectónicos ni dimensiones sin autorización.

## Diseño, Microinteracciones, Responsive y Accesibilidad

### Sistema de diseño e identidad
- Conservar la identidad visual oficial, logotipo y diseño actual de Buen Sitio. No rediseñar sin autorización.
- Centralizar y reutilizar tokens y piezas compartidas: colores, tipografías, espaciados, bordes, sombras, botones, tarjetas, modales, skeleton loaders, indicadores de progreso y notificaciones.

### Microinteracciones
- Implementar estados `hover`, `focus`, transiciones suaves, retroalimentación al pulsar botones, confirmaciones visuales, indicadores de carga y notificaciones discretas.
- Prohibido `transition: all`: animar explícitamente propiedades amigables con el compositor (`transform`, `opacity`).
- Respetar siempre `@media (prefers-reduced-motion: reduce)` y evitar animaciones excesivas que degraden el rendimiento.

### Responsive Design
- Garantizar funcionamiento correcto en celulares, tablets, computadores y monitores grandes, aplicando Mobile First cuando corresponda.
- Probar en 320, 375, 768, 812×375, 1280 y 1920 px sin desbordamientos horizontales, superposiciones, controles diminutos ni textos ilegibles.

### Accesibilidad (WCAG 2.2 AA)
- HTML semántico (`<header>`, `<nav>`, `<main>`, `<footer>`, `<button>` para acciones, `<a>` para navegación, encabezados jerárquicos).
- Navegación completa mediante teclado (`Tab`, `Enter`, `Escape`) e indicadores de foco visibles (`:focus-visible`; prohibido ocultar `outline` sin reemplazo visible).
- Contraste adecuado, etiquetas accesibles (`<label>`, `aria-label`, `aria-live`), textos alternativos (`alt`) y controles táctiles adecuados (mínimo operativo >= 32 px; >= 44 px recomendado en acciones principales).

## SEO y presentación web
- Implementar cuando corresponda: metadatos descriptivos, Open Graph, títulos únicos y claros, HTML semántico, `sitemap.xml`, `robots.txt`, datos estructurados (JSON-LD) fieles al contenido real, favicon y URLs coherentes.

## Seguridad
- Sin claves, tokens ni secretos en el repositorio ni en el historial (`.gitignore` excluye `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `secrets/`).
- **CSP estricta y sin código inline:** `index.html` y `showroom/index.html` mantienen `<meta http-equiv="Content-Security-Policy">` con `script-src 'self'` y `<meta name="referrer" content="strict-origin-when-cross-origin">`. Prohibido usar atributos `onclick`/`onload`/`onerror`/`onchange`/`onsubmit` inline (usar delegación `data-*` y `addEventListener`).
- **Validación en fronteras (las 12 puertas aplicadas):**
  - Validar y acotar toda entrada externa (URL, `postMessage` con verificación de `window.parent !== window.self`, `source` + `origin`, formularios, `localStorage`) con listas blancas explícitas, rangos numéricos positivos y límites de longitud/cantidad (`clampText`, `sanitizeListing`).
  - Validar rutas de imagen/recursos con `isSafeAssetUrl` (sin `javascript:`, `data:`, `vbscript:`, `//`, `..` ni orígenes externos no autorizados).
  - Escapar todo contenido que entre a `innerHTML` (`esc`).
  - Nunca confiar en botones ocultos ni en la validación HTML (`maxlength`/`min`/`max`) como frontera de seguridad: repetirla siempre en JS (y en servidor si en el futuro existe backend).
  - Enlaces externos con `target="_blank"` llevan siempre `rel="noopener noreferrer"`.
  - Si se incorpora backend en el futuro: control de acceso/propiedad por recurso (anti-IDOR), cálculo de precios en servidor, idempotencia, rate limiting y validación de contenido real en subidas de archivos.

## Git
- No hacer force push, borrar ramas, fusionar ni publicar sin autorización.
- No sobrescribir cambios ajenos ni borrar recursos sin confirmarlo.
- Cambios pequeños, verificables y reversibles. Commit o push solo cuando se pida.

## Limpieza permanente (después de cada cambio)
Cero código muerto, duplicados injustificados y archivos innecesarios. Antes de agregar, preferir eliminar, simplificar o reutilizar.
- Buscar y quitar: funciones, variables, clases, componentes, importaciones, estilos, recursos, dependencias y configuraciones sin uso; código comentado sin propósito; scripts de depuración; soluciones provisionales; carpetas vacías.
- Antes de eliminar, comprobar usos indirectos: rutas HTML, selectores, eventos, cargas dinámicas, catálogos JSON, modelos 3D, pruebas, integraciones, despliegue y funciones aprobadas en desarrollo. Si hay duda, anotarlo y pedir confirmación.
- Al reemplazar algo: actualizar referencias, probar y eliminar la versión anterior con sus recursos huérfanos. Nunca dos implementaciones activas.
- Sin copias (`*_old`, `*_backup`, `*_v2`, `temp.*`, `debug.*`): el historial es Git. Borrar los temporales al terminar.
- Un archivo nuevo debe justificar su existencia. Sin carpetas `misc`, `otros`, `temporal` o `varios`, estructuras vacías, archivos gigantes ni fragmentación inútil.
- Dependencias: preferir herramientas nativas; no quitar las que se usen en ejecución, pruebas o despliegue.
- Se conservan aunque no intervengan en la página: pruebas, seguridad, despliegue, compilación, documentación técnica, licencias, configuración y estas reglas.
- Vigilar en especial: `index.html`, `showroom.js`, `studio3d.js`, `tour.json`, `tour-data.js`, imágenes, panorámicas, modelos, materiales, marketplace y bibliotecas externas.
- Una tarea no está terminada si deja desorden.

## Antes de decir «listo» (Verificación profesional)
1. Ejecutar `node tests/validar.mjs`, `python3 tests/monitoreo_qa_seguridad.py` y `git diff --check`.
2. Abrir el sitio en un servidor local y verificar con Lighthouse y DevTools del navegador: rendimiento (LCP, INP, CLS), accesibilidad, buenas prácticas, SEO, consumo de memoria, errores de consola, violaciones CSP, solicitudes fallidas y recursos innecesarios.
3. Probar lo afectado en escritorio y móvil (y sus estados Loading/Success/Error/Empty/Offline/Disabled/Retry). Recorrido: `tests/prueba-recorrido.js`; maquetas: `tests/huella-3d.js`.
4. Corregir únicamente problemas comprobados sin introducir regresiones y actualizar la documentación (`docs/AUDITORIA.md` cuando corresponda).

No declarar exitosa una prueba ni el cumplimiento de una métrica que no se haya ejecutado y verificado realmente.
