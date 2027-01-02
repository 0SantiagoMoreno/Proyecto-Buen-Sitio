/* Buen Sitio — fuente única del explorador: lugares del mapa y anuncios de ejemplo (conceptuales) */
'use strict';

// ciudad: [departamento, latitud, longitud]
const listingPlaces = {
  'Medellín': ['Antioquia', 6.2442, -75.5812],
  'Barranquilla': ['Atlántico', 10.9685, -74.7813],
  'Bogotá': ['Bogotá D.C.', 4.711, -74.0721],
  'Cartagena': ['Bolívar', 10.391, -75.4794],
  'Tunja': ['Boyacá', 5.5353, -73.3678],
  'Manizales': ['Caldas', 5.0703, -75.5138],
  'Popayán': ['Cauca', 2.4448, -76.6147],
  'Manaure Balcón del Cesar': ['Cesar', 10.3906, -73.0308],
  'Valledupar': ['Cesar', 10.4631, -73.2532],
  'Montería': ['Córdoba', 8.7479, -75.8814],
  'Neiva': ['Huila', 2.9273, -75.2819],
  'Riohacha': ['La Guajira', 11.5444, -72.9072],
  'Santa Marta': ['Magdalena', 11.2408, -74.199],
  'Villavicencio': ['Meta', 4.142, -73.6266],
  'Pasto': ['Nariño', 1.2136, -77.2811],
  'Cúcuta': ['Norte de Santander', 7.8939, -72.5078],
  'Armenia': ['Quindío', 4.5339, -75.6811],
  'Pereira': ['Risaralda', 4.8087, -75.6906],
  'Bucaramanga': ['Santander', 7.1193, -73.1227],
  'Charta': ['Santander', 7.2808, -72.9689],
  'Floridablanca': ['Santander', 7.0622, -73.0864],
  'Girón': ['Santander', 7.0682, -73.1698],
  'Piedecuesta': ['Santander', 6.9877, -73.0495],
  'Sincelejo': ['Sucre', 9.3047, -75.3978],
  'Ibagué': ['Tolima', 4.4389, -75.2322],
  'Cali': ['Valle del Cauca', 3.4516, -76.532]
};

const demoListings = [
  { id: 'd1', name: 'Casa contemporánea Ruitoque', type: 'Casa', city: 'Floridablanca', sector: 'Ruitoque', lat: 7.0335, lng: -73.103, price: 890000000, area: 240, img: './showroom/assets/ruitoque/fachada-lateral.webp', description: 'Ejemplo conceptual de vivienda contemporánea con pérgola metálica, piedra natural y terraza abierta.', demo: true },
  { id: 'd2', name: 'Apartamento con balcón', type: 'Apartamento', city: 'Valledupar', sector: 'Norte (ejemplo)', lat: 10.492, lng: -73.26, price: 295000000, area: 88, img: './assets/31212.webp', description: 'Ejemplo conceptual de unidad multifamiliar luminosa con celosías para control solar.', demo: true },
  { id: 'd3', name: 'Cabaña mirador en ladera', type: 'Cabaña', city: 'Charta', sector: 'Sector alto (ejemplo)', lat: 7.2835, lng: -72.965, price: 420000000, area: 145, img: './showroom/assets/charta/exterior.webp', description: 'Ejemplo conceptual inspirado en el diseño piramidal elevado con vista panorámica.', demo: true },
  { id: 'd4', name: 'Parcela urbanizada club', type: 'Por construir', city: 'Floridablanca', sector: 'Ruitoque', lat: 7.027, lng: -73.092, price: 260000000, area: 650, img: './showroom/assets/ruitoque/exterior.webp', description: 'Ejemplo conceptual de lote campestre listo para desarrollo residencial sostenible. La casa de la imagen es solo una referencia y no está incluida.', demo: true }
];
