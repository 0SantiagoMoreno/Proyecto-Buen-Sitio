/* Buen Sitio — luces nocturnas y emisivos por proyecto */
(function (BS) {
  'use strict';
  BS.createNightLights = function (host) {
    let nightGroup = null;
    const origEmissive = {};

    function clearNightLights() {
      const straw = host.mats.thatchStraw;
      if (straw && straw.userData.dayColor) straw.color.copy(straw.userData.dayColor);
      if (nightGroup && host.scene) {
        host.scene.remove(nightGroup);
        nightGroup = null;
      }
      ['cross', 'glass', 'darkGlass', 'domeGlass', 'window', 'water', 'waterWall', 'interior', 'cream', 'ledWarm', 'carHeadlight', 'carTaillight', 'warmWall'].forEach(k => {
        const m = host.mats[k];
        if (!m || !m.emissive) return;
        const orig = origEmissive[k];
        if (orig) {
          m.emissive.copy(orig.c);
          m.emissiveIntensity = orig.i;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      });
    }

    function buildNightLightsFor(key) {
      clearNightLights();
      if (!host.scene) return;
      nightGroup = new THREE.Group();
      const addPt = (hex, intensity, dist, x, y, z) => {
        const l = new THREE.PointLight(hex, intensity, dist, 1.5);
        l.position.set(x, y, z);
        nightGroup.add(l);
      };
      const setEm = (k, hex, intensity) => {
        const m = host.mats[k];
        if (!m || !m.emissive) return;
        if (!origEmissive[k]) origEmissive[k] = { c: m.emissive.clone(), i: m.emissiveIntensity || 0 };
        m.emissive.setHex(hex);
        m.emissiveIntensity = intensity;
      };

      if (key === 'cerro') {
        const warm = hex => new THREE.Color(hex).convertSRGBToLinear().getHex();
        // Gentle warm glow on Christ/Cross (never blows out Bloom), dome, galleries & café parasols
        setEm('cross', warm(0xffe8cb), 0.75);
        setEm('crossShaft', warm(0xc9b89a), 0.3);
        setEm('domeGlass', warm(0xffbe6b), 0.48);
        setEm('darkGlass', warm(0xffa040), 0.9);
        setEm('waterWall', warm(0x1ea7c8), 0.44);
        setEm('ledWarm', warm(0xffc878), 1.6);
        // Dedicated upward warm spotlights washing the sculpted Christ & monumental Cross
        for (const [x, i] of [[-2.6, 6.0], [1.6, 4.5]]) {
          const spot = new THREE.SpotLight(0xffe0b2, i, 20, Math.PI / 6, 0.55, 1.3);
          spot.position.set(x, 6.8, 3.0);
          spot.target.position.set(-0.55, 10.8, 0.3);
          nightGroup.add(spot);
          nightGroup.add(spot.target);
        }
        addPt(warm(0xffc67d), 3.2, 9, -0.35, 5.8, -2.4);
        addPt(warm(0xffb86c), 2.9, 10, 1.55, 4.4, 0.7);
        addPt(warm(0xffb86c), 2.6, 11, 5.5, 4.4, 1.9);
        addPt(warm(0xffb86c), 2.2, 9, 0.8, 3.1, 5.0);
        addPt(warm(0x28b8db), 2.2, 8, -2.2, 4.1, 1.3);
        addPt(warm(0xffc27a), 1.6, 6, -5.2, 1.4, 4.8);
      } else if (key === 'charta') {
        // Los colores van convertidos a lineal: sin eso las luces cálidas se ven blancas
        const lin = hex => new THREE.Color(hex).convertSRGBToLinear().getHex();
        setEm('glass', lin(0xffd695), 0.55);
        setEm('window', lin(0xff9c2e), 0.65);
        setEm('warmWall', lin(0xffdcaa), 0.95);
        setEm('ledWarm', lin(0xffd58c), 1.0);
        setEm('water', lin(0x2cc8e4), 0.8);
        // Las puntuales no proyectan sombra y atravesaban el techo: se oscurecen las pajas sueltas
        const straw = host.mats.thatchStraw;
        if (!straw.userData.dayColor) straw.userData.dayColor = straw.color.clone();
        straw.color.setHex(0x1c160c);
        addPt(lin(0xffdfb0), 3.6, 7, -1.15, 5.5, 0.0);     // loft
        addPt(lin(0xffdcaa), 3.8, 7.5, -0.2, 3.4, -0.55);  // sala-comedor
        addPt(lin(0xffe0b0), 3.0, 7, -0.8, 3.65, 2.5);     // alero sobre la terraza
        addPt(lin(0xffe0b0), 2.2, 6, 2.2, 3.2, 3.0);       // alero derecho
        addPt(lin(0xffe0b0), 1.6, 6, -1.5, 6.6, 2.9);      // frente de la cubierta
        addPt(lin(0x3ad2f0), 1.6, 3.5, -2.75, 2.55, 2.3);  // jacuzzi
        addPt(lin(0xffdfb0), 1.4, 5, -1.3, 1.9, -3.0);     // escalera
        addPt(lin(0xffdcaa), 1.8, 6.5, -0.3, 1.2, 1.2);    // bajo la plataforma
      } else if (key === 'ruitoque') {
        const warm = hex => new THREE.Color(hex).convertSRGBToLinear().getHex();
        // Warm 2700K interiors, glowing pergola LED slats, green-wall uplights & turquoise underwater pool glow
        setEm('ledWarm', warm(0xffc878), 1.85);
        setEm('glass', warm(0xff9a35), 0.7);
        setEm('darkGlass', warm(0xff9228), 0.8);
        setEm('interior', warm(0xffb860), 0.9);
        setEm('water', warm(0x16c6e0), 0.92);
        setEm('carHeadlight', 0xfff0d4, 1.45);
        setEm('carTaillight', 0xff2820, 1.55);
        addPt(0xffc67d, 3.0, 13, 0.2, 2.0, 0.2);       // Level 1 social interior
        addPt(0xffc070, 2.8, 12, -1.8, 2.05, -0.95);  // Warm rear living/dining glowing out open sliding doors
        addPt(0xffbe74, 2.6, 12, -3.5, 4.7, 0.2);     // Level 2 master cantilever interior
        addPt(0xffc878, 3.0, 11.5, 0.8, 2.5, 3.4);
        addPt(0xffc878, 2.4, 8, -3.8, 2.8, 3.9);       // Bajo la pérgola, sobre el acceso del carro  // Strong warm glow under front pergola slats
        addPt(0xffb866, 2.1, 9.5, -3.5, 2.7, 0.4);    // Carport ceiling glow under cantilever
        addPt(0xffc272, 2.5, 8.5, 2.9, 1.25, 2.45);   // Green wall Block 1 uplight
        addPt(0xffc272, 2.2, 8.0, 5.1, 1.15, 1.65);   // Green wall Block 2 uplight
        addPt(0xffc272, 2.0, 7.5, 6.75, 1.15, -0.7);  // Green wall Block 2 side uplight
        addPt(0xffbc70, 1.8, 8.5, -1.9, 1.6, 2.5);    // Stone wall & driveway grazing glow
        addPt(0x1cd2f0, 3.2, 12, 2.0, 1.35, -4.62);   // Underwater turquoise pool glow
        addPt(0xffba6c, 2.4, 10, -1.7, 2.9, -3.2);    // Rear terrace pergola warm wash
      }
      host.scene.add(nightGroup);
    }

    return { clear: clearNightLights, build: buildNightLightsFor };
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
