# Buen Sitio

Sitio estático de Buen Sitio Arquitectura y Comercialización (Jean-Pierre): página principal con marketplace de ejemplo y showroom virtual 360° / 3D.

Se abre con doble clic en `index.html`, o con un servidor local:

```
python -m http.server 8780
```

Comprobar rutas y datos:

```
node tests/validar.mjs
```

## Carpetas

| Ruta | Contenido |
|---|---|
| `index.html` | Página principal |
| `assets/` | Marca e imágenes propias de la página principal |
| `src/` | Componentes, servicios y estilos de la página principal |
| `marketplace/` | Explorador de propiedades con mapa y anuncios de ejemplo |
| `showroom/` | Recorrido 360° y estudio 3D: código, datos, imágenes y `vendor/` |
| `tests/` | Validación de rutas, recorrido y maquetas |
| `docs/` | Auditoría técnica y mapa de archivos |

Estructura y estado: [docs/AUDITORIA.md](docs/AUDITORIA.md). Reglas de trabajo: [AGENTS.md](AGENTS.md).
