/* Espejo JS de data/tour.json para compatibilidad con file://, localhost y GitHub Pages */
window.__SHOWROOM_DATA__ = {
  "version": "1.0.0",
  "defaultProject": "cerro",
  "projects": {
    "cerro": {
      "id": "cerro",
      "name": "Cerro de la Cruz",
      "subtitle": "Parque temático y mirador · Manaure",
      "category": "Turístico / mirador",
      "description": "Complejo de contemplación en ladera con plataformas cruciformes, plaza exterior, galería de interpretación, cafetería panorámica, tienda de artesanías y cruz monumental.",
      "hasDayNight": true,
      "opening": {
        "image": "./assets/cerro/exterior.webp",
        "mobileImage": "./assets/cerro/exterior-720.webp",
        "eyebrow": "Showroom virtual",
        "title": "Cerro de la Cruz",
        "caption": "Explora la planta aérea y recorre los 7 espacios en 360° (Día y Noche).",
        "nightImage": "./assets/cerro/exterior-noche.webp"
      },
      "renderGalleryImage": "./assets/cerro/exterior.webp",
      "plan": {
        "image": "./assets/cerro/planta-aerea.webp",
        "bimImage": "./assets/cerro/bim-estructura.webp",
        "bimNote": "Referencia visual estructural BIM en cruz (no archivo IFC).",
        "zones": [
          {
            "id": "plaza-exterior",
            "x": 78,
            "y": 67,
            "label": "Plaza exterior"
          },
          {
            "id": "galeria-acceso",
            "x": 50,
            "y": 56,
            "label": "Galería"
          },
          {
            "id": "sala-contemplacion",
            "x": 40,
            "y": 34,
            "label": "Contemplación"
          },
          {
            "id": "cafeteria-mirador",
            "x": 62,
            "y": 33,
            "label": "Cafetería"
          },
          {
            "id": "tienda-artesanias",
            "x": 76,
            "y": 45,
            "label": "Tienda"
          },
          {
            "id": "banos-accesibles",
            "x": 28,
            "y": 45,
            "label": "Baños"
          },
          {
            "id": "mirador-360",
            "x": 66,
            "y": 18,
            "label": "Mirador Cruz"
          }
        ],
        "nightImage": "./assets/cerro/planta-aerea-noche.webp"
      },
      "scenes": [
        {
          "id": "plaza-exterior",
          "name": "Llegada y plaza exterior",
          "shortName": "Plaza",
          "summary": "Acceso principal al complejo en ladera con terrazas voladas y vista directa al eje de la cruz.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/plaza-360.webp",
          "thumb": "./assets/cerro/plaza-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 4,
              "pitch": -10,
              "target": "galeria-acceso",
              "label": "Galería"
            },
            {
              "yaw": -43,
              "pitch": -4,
              "target": "cafeteria-mirador",
              "label": "Cafetería"
            },
            {
              "yaw": 0,
              "pitch": 42,
              "target": "mirador-360",
              "label": "Mirador"
            }
          ],
          "badgeText": "Recorrido 360° conceptual",
          "mobileBadgeText": "360° conceptual",
          "nightSrc": "./assets/cerro/plaza-360-noche.webp",
          "initialYaw": 0,
          "initialPitch": 2,
          "mobileYaw": 0,
          "mobilePitch": 2,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 38,
              "radius": 0.45,
              "color": "#ffe1b0",
              "intensity": 0.72
            },
            {
              "yaw": -42,
              "pitch": -4,
              "radius": 0.4,
              "color": "#ffc27a",
              "intensity": 0.55
            }
          ]
        },
        {
          "id": "galeria-acceso",
          "name": "Galería de acceso y recepción",
          "shortName": "Galería",
          "summary": "Vestíbulo en piedra rústica, concreto visto y cielo raso en listones de roble que articula todos los recorridos.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/galeria-360.webp",
          "thumb": "./assets/cerro/galeria-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 130,
              "pitch": -10,
              "target": "plaza-exterior",
              "label": "Plaza"
            },
            {
              "yaw": 29,
              "pitch": -4,
              "target": "sala-contemplacion",
              "label": "Contemplación"
            },
            {
              "yaw": -86,
              "pitch": -4,
              "target": "tienda-artesanias",
              "label": "Tienda"
            }
          ],
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "nightSrc": "./assets/cerro/galeria-360-noche.webp",
          "initialYaw": 0,
          "initialPitch": 0,
          "mobileYaw": -10,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 30,
              "radius": 0.65,
              "color": "#ffca85",
              "intensity": 0.6
            },
            {
              "yaw": -86,
              "pitch": 2,
              "radius": 0.42,
              "color": "#ffc075",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "sala-contemplacion",
          "name": "Sala de contemplación",
          "shortName": "Contemplación",
          "summary": "Espacio sereno de interpretación con ventanal panorámico hacia el valle y escalera al mirador superior.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/contemplacion-360.webp",
          "thumb": "./assets/cerro/contemplacion-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 122,
              "pitch": -4,
              "target": "galeria-acceso",
              "label": "Galería"
            },
            {
              "yaw": -83,
              "pitch": 4,
              "target": "mirador-360",
              "label": "Mirador"
            },
            {
              "yaw": -126,
              "pitch": -4,
              "target": "cafeteria-mirador",
              "label": "Cafetería"
            }
          ],
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "nightSrc": "./assets/cerro/contemplacion-360-noche.webp",
          "initialYaw": -12,
          "initialPitch": 0,
          "mobileYaw": -18,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 34,
              "radius": 0.6,
              "color": "#ffca82",
              "intensity": 0.6
            },
            {
              "yaw": -83,
              "pitch": 0,
              "radius": 0.4,
              "color": "#ffc27a",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "cafeteria-mirador",
          "name": "Cafetería-mirador",
          "shortName": "Cafetería",
          "summary": "Barra en piedra y roble abierta hacia la terraza panorámica con parasoles y vista a la cruz monumental.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/cafeteria-360.webp",
          "thumb": "./assets/cerro/cafeteria-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 122,
              "pitch": -8,
              "target": "tienda-artesanias",
              "label": "Tienda"
            },
            {
              "yaw": 14,
              "pitch": -6,
              "target": "sala-contemplacion",
              "label": "Contemplación"
            },
            {
              "yaw": -22,
              "pitch": 24,
              "target": "mirador-360",
              "label": "Mirador"
            },
            {
              "yaw": -65,
              "pitch": -16,
              "target": "plaza-exterior",
              "label": "Plaza"
            }
          ],
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "nightSrc": "./assets/cerro/cafeteria-360-noche.webp",
          "initialYaw": -14,
          "initialPitch": 0,
          "mobileYaw": -20,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 50,
              "pitch": 2,
              "radius": 0.5,
              "color": "#ffc980",
              "intensity": 0.6
            },
            {
              "yaw": -22,
              "pitch": 24,
              "radius": 0.35,
              "color": "#ffe1b0",
              "intensity": 0.7
            }
          ]
        },
        {
          "id": "tienda-artesanias",
          "name": "Tienda de artesanías",
          "shortName": "Tienda",
          "summary": "Galería de cerámica y cestería local con luz lateral de montaña y conexión directa a la cafetería.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/tienda-360.webp",
          "thumb": "./assets/cerro/tienda-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 61,
              "pitch": 0,
              "target": "galeria-acceso",
              "label": "Galería"
            },
            {
              "yaw": -68,
              "pitch": -4,
              "target": "cafeteria-mirador",
              "label": "Cafetería"
            },
            {
              "yaw": -112,
              "pitch": -4,
              "target": "banos-accesibles",
              "label": "Baños"
            }
          ],
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "nightSrc": "./assets/cerro/tienda-360-noche.webp",
          "initialYaw": -6,
          "initialPitch": -2,
          "mobileYaw": -8,
          "mobilePitch": -2,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 12,
              "pitch": 4,
              "radius": 0.5,
              "color": "#ffc476",
              "intensity": 0.68
            },
            {
              "yaw": 0,
              "pitch": 34,
              "radius": 0.6,
              "color": "#ffcf8d",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "banos-accesibles",
          "name": "Baños accesibles",
          "shortName": "Baños",
          "summary": "Vestíbulo contemporáneo con iluminación cenital natural, lavamanos flotante y cabina con barras de apoyo.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/banos-360.webp",
          "thumb": "./assets/cerro/banos-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 115,
              "pitch": 0,
              "target": "tienda-artesanias",
              "label": "Tienda"
            }
          ],
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "nightSrc": "./assets/cerro/banos-360-noche.webp",
          "initialYaw": 0,
          "initialPitch": 0,
          "mobileYaw": 4,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 30,
              "pitch": 4,
              "radius": 0.45,
              "color": "#ffd093",
              "intensity": 0.65
            }
          ]
        },
        {
          "id": "mirador-360",
          "name": "Mirador panorámico",
          "shortName": "Mirador",
          "summary": "Plataforma superior al pie de la cruz monumental con visuales despejadas sobre Manaure.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Día / Noche",
          "mode": "panorama360",
          "conceptual": true,
          "image": "./assets/cerro/mirador-360.webp",
          "thumb": "./assets/cerro/mirador-360-thumb.webp",
          "hotspots": [
            {
              "yaw": 72,
              "pitch": -24,
              "target": "sala-contemplacion",
              "label": "Contemplación"
            },
            {
              "yaw": -18,
              "pitch": -28,
              "target": "plaza-exterior",
              "label": "Plaza"
            },
            {
              "yaw": -108,
              "pitch": -22,
              "target": "cafeteria-mirador",
              "label": "Cafetería"
            }
          ],
          "badgeText": "Recorrido 360° conceptual",
          "mobileBadgeText": "360° conceptual",
          "nightSrc": "./assets/cerro/mirador-360-noche.webp",
          "initialYaw": 0,
          "initialPitch": 2,
          "mobileYaw": 0,
          "mobilePitch": 2,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 30,
              "radius": 0.45,
              "color": "#ffe4b8",
              "intensity": 0.78
            }
          ]
        }
      ],
      "renderGalleryNightImage": "./assets/cerro/exterior-noche.webp"
    },
    "charta": {
      "id": "charta",
      "name": "Chalet Charta",
      "subtitle": "Vivienda de autor · Santander",
      "category": "Residencial de montaña",
      "description": "Vivienda campestre elevada en ladera con cubierta piramidal en palma, sala inferior abierta y terraza con jacuzzi.",
      "renderGalleryImage": "./assets/charta/exterior.webp",
      "phase2": false,
      "compareReady": true,
      "opening": {
        "eyebrow": "Vivienda de autor · Santander",
        "title": "Chalet Charta",
        "caption": "Explora los accesos, renders reales e interiores 360° del chalet en Santander.",
        "image": "./assets/charta/exterior.webp",
        "nightImage": "./assets/charta/exterior-noche.webp",
        "nightSrc": "./assets/charta/exterior-noche.webp"
      },
      "plan": {
        "image": "./assets/charta/exterior.webp",
        "backLabel": "Accesos",
        "hint": "Vista exterior / Accesos · Toca un espacio",
        "zones": [
          {
            "id": "terraza-jacuzzi",
            "label": "Terraza con jacuzzi",
            "x": 54,
            "y": 62
          },
          {
            "id": "sala",
            "label": "Sala",
            "x": 49,
            "y": 50
          },
          {
            "id": "cocina-comedor",
            "label": "Cocina-comedor",
            "x": 59,
            "y": 49
          },
          {
            "id": "habitacion-altillo",
            "label": "Habitación altillo",
            "x": 45,
            "y": 28
          }
        ],
        "nightImage": "./assets/charta/exterior-noche.webp",
        "nightSrc": "./assets/charta/exterior-noche.webp"
      },
      "comparePairs": [
        {
          "id": "charta-ext",
          "label": "Exterior mejorado vs. original",
          "mobileLabel": "Exterior vs. original",
          "synced": true,
          "left": {
            "label": "Render mejorado",
            "image": "./assets/charta/exterior.webp"
          },
          "right": {
            "label": "Render original",
            "image": "./assets/charta/exterior-original.webp"
          }
        },
        {
          "id": "charta-esp",
          "label": "Terraza con jacuzzi vs. Sala",
          "mobileLabel": "Terraza / Sala",
          "synced": false,
          "left": {
            "label": "Terraza con jacuzzi",
            "image": "./assets/charta/terraza-jacuzzi.webp"
          },
          "right": {
            "label": "Sala (nivel inferior)",
            "image": "./assets/charta/sala.webp"
          }
        }
      ],
      "scenes": [
        {
          "id": "terraza-jacuzzi",
          "spaceId": "charta-terraza",
          "group": "nivel-1",
          "name": "Terraza con jacuzzi",
          "shortName": "Jacuzzi",
          "summary": "Deck exterior con jacuzzi integrado, hamaca, silla colgante y baranda en madera abierta al valle.",
          "meta": "Render real del proyecto (77776876)",
          "mode": "flat_linked",
          "conceptual": false,
          "image": "./assets/charta/terraza-jacuzzi.webp",
          "thumb": "./assets/charta/terraza-jacuzzi-thumb.webp",
          "hotspots": [
            {
              "x": 36,
              "y": 58,
              "target": "sala",
              "label": "Ir a la sala"
            },
            {
              "x": 67,
              "y": 54,
              "target": "cocina-comedor",
              "label": "Cocina-comedor"
            },
            {
              "x": 85,
              "y": 64,
              "target": "__plan__",
              "label": "Vista exterior"
            }
          ],
          "nightSrc": "./assets/charta/terraza-jacuzzi-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 16,
              "radius": 0.6,
              "color": "#ffc880",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "sala",
          "spaceId": "charta-sala",
          "group": "nivel-1",
          "name": "Sala (nivel inferior)",
          "shortName": "Sala",
          "summary": "Salón semiabierto en madera listonada y cubierta con vigas vistas, conectado a la terraza, la puerta del baño y la escalera flotante abierta en acero oscuro (L/U).",
          "meta": "Render real del proyecto (876876867876)",
          "mode": "flat_linked",
          "conceptual": false,
          "image": "./assets/charta/sala.webp",
          "thumb": "./assets/charta/sala-thumb.webp",
          "hotspots": [
            {
              "x": 44,
              "y": 44,
              "target": "habitacion-altillo",
              "label": "Subir al altillo"
            },
            {
              "x": 68,
              "y": 51,
              "target": "bano",
              "label": "Ir al baño"
            },
            {
              "x": 17,
              "y": 63,
              "target": "terraza-jacuzzi",
              "label": "Terraza con jacuzzi"
            }
          ],
          "nightSrc": "./assets/charta/sala-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 16,
              "radius": 0.6,
              "color": "#ffc880",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "cocina-comedor",
          "spaceId": "charta-cocina",
          "group": "nivel-1",
          "name": "Cocina-comedor",
          "shortName": "Cocina",
          "summary": "Cocina y comedor en madera oscura y piedra mate abiertos directamente a la terraza con jacuzzi y a la escalera flotante L/U.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/charta/cocina-comedor-360.webp",
          "thumb": "./assets/charta/cocina-comedor-360-thumb.webp",
          "initialYaw": 12,
          "initialPitch": -2,
          "mobileYaw": 22,
          "mobilePitch": -4,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": 103,
              "pitch": -14,
              "target": "terraza-jacuzzi",
              "label": "Terraza con jacuzzi"
            },
            {
              "yaw": -103,
              "pitch": -2,
              "target": "habitacion-altillo",
              "label": "Subir al altillo"
            },
            {
              "yaw": 0,
              "pitch": -8,
              "target": "sala",
              "label": "Ir a la sala"
            }
          ],
          "nightSrc": "./assets/charta/cocina-comedor-360-noche.webp",
          "nightLights": [
            {
              "yaw": 103,
              "pitch": -14,
              "radius": 0.38,
              "color": "#1cd2f0",
              "intensity": 0.5
            },
            {
              "yaw": 0,
              "pitch": 18,
              "radius": 0.55,
              "color": "#ffc982",
              "intensity": 0.55
            }
          ]
        },
        {
          "id": "habitacion-altillo",
          "spaceId": "charta-altillo",
          "group": "nivel-2",
          "name": "Habitación en altillo",
          "shortName": "Altillo",
          "summary": "Alcoba principal bajo cubierta A-frame en madera y palma con gran ventanal triangular abierto a las montañas de Santander.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/charta/habitacion-altillo-360.webp",
          "thumb": "./assets/charta/habitacion-altillo-360-thumb.webp",
          "initialYaw": 0,
          "initialPitch": 0,
          "mobileYaw": -4,
          "mobilePitch": -2,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": -95,
              "pitch": -20,
              "target": "cocina-comedor",
              "label": "Bajar por la escalera"
            }
          ],
          "nightSrc": "./assets/charta/habitacion-altillo-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 16,
              "radius": 0.6,
              "color": "#ffc880",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "bano",
          "spaceId": "charta-bano",
          "group": "nivel-1",
          "name": "Baño (acceso desde Sala)",
          "shortName": "Baño",
          "summary": "Baño tipo spa en piedra natural y madera sellada, lavamanos escultórico, espejo retroiluminado cálido y ducha con visual privada a la montaña. Conectado únicamente con la Sala.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/charta/bano-360.webp",
          "thumb": "./assets/charta/bano-360-thumb.webp",
          "initialYaw": -6,
          "initialPitch": 0,
          "mobileYaw": -6,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": 122,
              "pitch": -2,
              "target": "sala",
              "label": "Volver a la sala"
            }
          ],
          "nightSrc": "./assets/charta/bano-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 16,
              "radius": 0.6,
              "color": "#ffc880",
              "intensity": 0.5
            }
          ]
        }
      ],
      "hasDayNight": true,
      "renderGalleryNightImage": "./assets/charta/exterior-noche.webp"
    },
    "ruitoque": {
      "id": "ruitoque",
      "name": "Ruitoque Ocean House",
      "subtitle": "Residencial y club · Santander",
      "category": "Residencial · Recorrido 360°",
      "description": "Residencia contemporánea en piedra, madera y ventanales corridos con terraza y piscina.",
      "renderGalleryImage": "./assets/ruitoque/exterior.webp",
      "phase2": false,
      "compareReady": true,
      "comparePairs": [
        {
          "id": "ruitoque-int",
          "label": "Sala 360° vs. Interior real",
          "mobileLabel": "Sala 360° / Real",
          "synced": false,
          "left": {
            "label": "Propuesta Sala 360°",
            "image": "./assets/ruitoque/sala-360-prueba.webp"
          },
          "right": {
            "label": "Interior real (archivo)",
            "image": "./assets/ruitoque/interior-real.webp"
          }
        },
        {
          "id": "ruitoque-fach",
          "label": "Fachada principal vs. lateral",
          "mobileLabel": "Fachadas",
          "synced": false,
          "left": {
            "label": "Fachada principal",
            "image": "./assets/ruitoque/exterior.webp"
          },
          "right": {
            "label": "Fachada lateral (pérgola)",
            "image": "./assets/ruitoque/fachada-lateral.webp"
          }
        }
      ],
      "opening": {
        "eyebrow": "Residencial y club · Santander",
        "title": "Ruitoque Ocean House",
        "caption": "Explora la planta aérea y recorre los espacios en 360° de la residencia.",
        "image": "./assets/ruitoque/exterior.webp",
        "nightImage": "./assets/ruitoque/exterior-noche.webp"
      },
      "plan": {
        "image": "./assets/ruitoque/planta-aerea.webp",
        "bimImage": "./assets/ruitoque/bim-maqueta.webp",
        "bimNote": "Maqueta 3D conceptual en modo BIM (no es un archivo IFC).",
        "zones": [
          {
            "id": "habitacion-principal",
            "label": "Habitación N2",
            "x": 33,
            "y": 46
          },
          {
            "id": "bano",
            "label": "Baño N2",
            "x": 47,
            "y": 41
          },
          {
            "id": "cocina",
            "label": "Cocina",
            "x": 59,
            "y": 43
          },
          {
            "id": "comedor",
            "label": "Comedor",
            "x": 54,
            "y": 53
          },
          {
            "id": "sala",
            "label": "Sala",
            "x": 67,
            "y": 54
          },
          {
            "id": "terraza-piscina",
            "label": "Terraza / Piscina",
            "x": 78,
            "y": 45
          }
        ],
        "nightImage": "./assets/ruitoque/planta-aerea-noche.webp"
      },
      "scenes": [
        {
          "id": "sala",
          "spaceId": "ruitoque-sala",
          "group": "nivel-1",
          "name": "Sala · Nivel 1",
          "shortName": "Sala",
          "summary": "Zona social principal abierta hacia la piscina con agua cristalina, comedor de 6 puestos, cocina en isla y muro en piedra laja natural.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/sala-360-prueba.webp",
          "thumb": "./assets/ruitoque/sala-360-prueba-thumb.webp",
          "initialYaw": -10,
          "initialPitch": -2,
          "mobileYaw": -26,
          "mobilePitch": -4,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -1.05,
          "maxPitch": 1.05,
          "hotspots": [
            {
              "yaw": -50,
              "pitch": -6,
              "target": "terraza-piscina",
              "label": "Terraza con piscina"
            },
            {
              "yaw": 28,
              "pitch": -7,
              "target": "comedor",
              "label": "Comedor"
            }
          ],
          "nightSrc": "./assets/ruitoque/sala-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 20,
              "radius": 0.65,
              "color": "#ffc985",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "comedor",
          "spaceId": "ruitoque-comedor",
          "group": "nivel-1",
          "name": "Comedor (6 puestos)",
          "shortName": "Comedor",
          "summary": "Comedor en roble natural para exactamente 6 personas con espejo horizontal, láminas costeras y visual directa a la piscina, la cocina en isla y la sala.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/comedor-360.webp",
          "thumb": "./assets/ruitoque/comedor-360-thumb.webp",
          "initialYaw": 4,
          "initialPitch": -2,
          "mobileYaw": 18,
          "mobilePitch": -3,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.92,
          "maxPitch": 0.92,
          "hotspots": [
            {
              "yaw": 104,
              "pitch": -16,
              "target": "terraza-piscina",
              "label": "Salir a la piscina"
            },
            {
              "yaw": -97,
              "pitch": -7,
              "target": "cocina",
              "label": "Ir a la cocina"
            },
            {
              "yaw": -144,
              "pitch": -10,
              "target": "sala",
              "label": "Ir a la sala"
            }
          ],
          "nightSrc": "./assets/ruitoque/comedor-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 20,
              "radius": 0.65,
              "color": "#ffc985",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "cocina",
          "spaceId": "ruitoque-cocina",
          "group": "nivel-1",
          "name": "Cocina en isla",
          "shortName": "Cocina",
          "summary": "Isla de mármol blanco en cascada con gabinetes en roble claro e iluminación cálida integrada, conectada al comedor de 6 puestos, la sala y la piscina.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/cocina-360.webp",
          "thumb": "./assets/ruitoque/cocina-360-thumb.webp",
          "initialYaw": 0,
          "initialPitch": -2,
          "mobileYaw": 6,
          "mobilePitch": -3,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.92,
          "maxPitch": 0.92,
          "hotspots": [
            {
              "yaw": 90,
              "pitch": -7,
              "target": "comedor",
              "label": "Ir al comedor"
            },
            {
              "yaw": 122,
              "pitch": -11,
              "target": "terraza-piscina",
              "label": "Salir a la piscina"
            },
            {
              "yaw": -112,
              "pitch": -8,
              "target": "sala",
              "label": "Ir a la sala"
            }
          ],
          "nightSrc": "./assets/ruitoque/cocina-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 20,
              "radius": 0.65,
              "color": "#ffc985",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "terraza-piscina",
          "spaceId": "ruitoque-terraza",
          "group": "nivel-1",
          "name": "Terraza con piscina",
          "shortName": "Piscina",
          "summary": "Deck de madera continua bajo pérgola listonada con piscina de agua cristalina, asoleadoras con toallas dobladas, ducha exterior en piedra y acceso directo a la zona social.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/terraza-piscina-360.webp",
          "thumb": "./assets/ruitoque/terraza-piscina-360-thumb.webp",
          "initialYaw": 28,
          "initialPitch": -2,
          "mobileYaw": 20,
          "mobilePitch": -2,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": 94,
              "pitch": -7,
              "target": "sala",
              "label": "Entrar a la sala"
            },
            {
              "yaw": 58,
              "pitch": -6,
              "target": "comedor",
              "label": "Entrar al comedor"
            },
            {
              "yaw": 4,
              "pitch": 13,
              "target": "habitacion-principal",
              "label": "Subir a habitación (nivel 2)"
            }
          ],
          "nightSrc": "./assets/ruitoque/terraza-piscina-360-noche.webp",
          "nightLights": [
            {
              "yaw": -10,
              "pitch": -16,
              "radius": 0.45,
              "color": "#1cd2f0",
              "intensity": 0.55
            },
            {
              "yaw": 75,
              "pitch": 2,
              "radius": 0.55,
              "color": "#ffc27a",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "habitacion-principal",
          "spaceId": "ruitoque-habitacion",
          "group": "nivel-2",
          "name": "Habitación principal (nivel 2)",
          "shortName": "Habitación N2",
          "summary": "Suite en nivel superior con techo listonado en madera, balcón hacia las palmeras y colinas de Ruitoque, espejo de cuerpo entero, baño privado y acceso a la escalera hacia el nivel 1.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/habitacion-principal-360.webp",
          "thumb": "./assets/ruitoque/habitacion-principal-360-thumb.webp",
          "initialYaw": 4,
          "initialPitch": 0,
          "mobileYaw": 12,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": -110,
              "pitch": -2,
              "target": "bano",
              "label": "Entrar al baño"
            },
            {
              "yaw": -144,
              "pitch": -2,
              "target": "sala",
              "label": "Bajar a la sala (nivel 1)"
            }
          ],
          "nightSrc": "./assets/ruitoque/habitacion-principal-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 20,
              "radius": 0.65,
              "color": "#ffc985",
              "intensity": 0.5
            }
          ]
        },
        {
          "id": "bano",
          "spaceId": "ruitoque-bano",
          "group": "nivel-2",
          "name": "Baño suite (nivel 2)",
          "shortName": "Baño N2",
          "summary": "Baño de la suite principal en piedra caliza mate antideslizante, techo listonado en madera sellada, doble lavamanos, espejo retroiluminado cálido, ducha tipo lluvia y visual privada a vegetación tropical.",
          "meta": "Panorama 360° conceptual · 4096×2048 (2:1) · Real-ESRGAN IA",
          "mode": "panorama360",
          "conceptual": true,
          "badgeText": "Propuesta conceptual de interior · 360° conceptual",
          "mobileBadgeText": "Propuesta conceptual · 360°",
          "image": "./assets/ruitoque/bano-360.webp",
          "thumb": "./assets/ruitoque/bano-360-thumb.webp",
          "initialYaw": 0,
          "initialPitch": 0,
          "mobileYaw": 10,
          "mobilePitch": 0,
          "mobileFov": 84,
          "fov": 76,
          "minFov": 54,
          "maxFov": 86,
          "minPitch": -0.88,
          "maxPitch": 0.88,
          "hotspots": [
            {
              "yaw": 77,
              "pitch": -2,
              "target": "habitacion-principal",
              "label": "Volver a habitación principal"
            }
          ],
          "nightSrc": "./assets/ruitoque/bano-360-noche.webp",
          "nightLights": [
            {
              "yaw": 0,
              "pitch": 20,
              "radius": 0.65,
              "color": "#ffc985",
              "intensity": 0.5
            }
          ]
        }
      ],
      "hasDayNight": true,
      "renderGalleryNightImage": "./assets/ruitoque/exterior-noche.webp"
    }
  }
};
