# Reglas permanentes — Proyecto Buen Sitio

Fuente única de instrucciones para cualquier asistente o colaborador. Léelas antes de cada cambio.
Estado y deuda técnica: `docs/AUDITORIA.md`.

## Arquitectura
- Sitio estático, sin compilación ni backend. Debe funcionar en `file://`, `localhost` y GitHub Pages.
- `index.html`: página principal y marketplace. `showroom/`: recorrido 360° y estudio 3D.
- Recorrido (`showroom/js/core`, `panorama`, `controls`), estudio 3D (`studio3d`, `models`) y `marketplace/` no dependen entre sí.
- Scripts clásicos (no módulos ES), cargados en orden desde el HTML. Ver el mapa en `docs/AUDITORIA.md`.
- No crear backend, frameworks ni dependencias sin una necesidad demostrada y autorización.

## Código
- Simple primero (KISS, YAGNI). Una responsabilidad por archivo y por función.
- Antes de crear algo, buscar si ya existe y reutilizarlo. Sin funciones, estados, eventos ni estilos duplicados.
- No mezclar en un mismo archivo estructura, estilos, datos y lógica nuevos.
- No editar `three.min.js`. Sin código muerto.
- No añadir imágenes ni video en Base64.

## Datos
- `showroom/data/tour.json` es la fuente. No editar `tour-data.js`: se genera con `node tests/validar.mjs --write`.
- Cada escena nueva lleva su miniatura `-thumb.webp` de 480 px de ancho.
- Verificar identificadores, referencias entre escenas y que cada ruta exista.
- No inventar datos de negocio. Lo conceptual se rotula como conceptual.

## Recursos y 3D
- WebP o AVIF, organizados por proyecto. Miniaturas pequeñas; carga diferida.
- Cada imagen existe una sola vez. Las que comparten la página principal y el showroom viven en `showroom/assets/`.
- El motor 3D solo se inicia al abrirlo y se detiene al salir; liberar geometrías, materiales y texturas.
- No cambiar modelos arquitectónicos ni dimensiones sin autorización.

## Diseño
- Conservar identidad, logotipo y diseño actual. No rediseñar sin autorización.
- Probar a 320, 375, 768, 812×375, 1280 y 1920 px. Controles táctiles de al menos 32 px.

## Seguridad
- Sin claves, tokens ni secretos en el repositorio.
- Validar toda entrada externa (URL, mensajes, formularios, `localStorage`) y escapar lo que vaya a `innerHTML`.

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

## Antes de decir «listo»
1. `node tests/validar.mjs` y `git diff --check`.
2. Abrir el sitio con un servidor local y revisar la consola.
3. Probar lo afectado en escritorio y móvil. Recorrido: `tests/prueba-recorrido.js`; maquetas: `tests/huella-3d.js`.
4. Actualizar la documentación.

No declarar exitosa una prueba que no se ejecutó.
