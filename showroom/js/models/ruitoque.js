/* Buen Sitio — Ruitoque Ocean House */
(function (BS) {
  'use strict';
  BS.models.ruitoque = function (kit) {
    const { part, box, cylinder, addInstancedPart, makeArchedPalmFrondGeo, addScalePerson, addVColumn, beam, bush, makeLeafClumpGeo } = kit;

    const dummy = new THREE.Object3D();
    const compose = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    };
    // Deterministic PRNG so layout & foliage are identical every load
    let rSeed = 8821;
    const rr = () => { rSeed = (rSeed * 1664525 + 1013904223) >>> 0; return rSeed / 4294967296; };

    // Helper for watertight angled sloped prism slabs (driveway, triangular landing)
    function addPrismSlab(ptsTop, thick, matKey, layer = 'site', uvScale = 0.25) {
      const n = ptsTop.length;
      const pos = [], uvs = [], idx = [];
      for (let i = 0; i < n; i++) {
        const [x, y, z] = ptsTop[i];
        pos.push(x, y, z);
        uvs.push(x * uvScale, z * uvScale);
      }
      for (let i = 0; i < n; i++) {
        const [x, y, z] = ptsTop[i];
        pos.push(x, y - thick, z);
        uvs.push(x * uvScale, z * uvScale);
      }
      // Top fan (CCW looking from +Y)
      for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i);
      // Bottom fan
      for (let i = 1; i < n - 1; i++) idx.push(n, n + i, n + i + 1);
      // Side quads
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        idx.push(i, j, n + j, i, n + j, n + i);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return part(g, matKey, [0, 0, 0], layer);
    }

    // ---- 1. Topografía real, calle frontal en adoquín rojo y calzada diagonal ----
    // Main landscaped lot pad (top y = 0.24 so driveway from 0.25 -> 0.36 stays 100% unclipped!)
    box(15.6, 0.30, 13.15, -0.1, 0.09, -0.325, 'ruitoqueGrass', 'site');
    // Soft blended perimeter skirt on left/right/rear edges down to organic context ground
    const skirtPts = [
      [-7.9, 0.22, -6.9, -10.8, -0.22, -9.8],
      [7.7, 0.22, -6.9, 10.6, -0.22, -9.8],
      [7.7, 0.22, 6.25, 10.5, -0.16, 6.25],
      [-7.9, 0.22, 6.25, -10.7, -0.16, 6.25]
    ];
    for (let i = 0; i < 3; i++) {
      const a = skirtPts[i], b = skirtPts[i + 1];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([
        a[0], a[1], a[2], b[0], b[1], b[2], b[3], b[4], b[5], a[3], a[4], a[5]
      ], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 4, 0, 4, 1, 0, 1], 2));
      g.setIndex([0, 2, 1, 0, 3, 2]);
      g.computeVertexNormals();
      part(g, 'ruitoqueGrass', [0, 0, 0], 'site', null, false, { cadQuiet: true });
    }
    // Red terracotta herringbone cobblestone street (front z = +6.25..+8.45, top y = 0.18)
    box(16.4, 0.20, 2.24, -0.1, 0.08, 7.35, 'redHerringbone', 'site');
    box(16.4, 0.20, 0.22, -0.1, 0.16, 6.18, 'concrete', 'site');
    box(16.4, 0.18, 0.22, -0.1, 0.15, 8.52, 'concrete', 'site');

    // Diagonal rustic stone driveway rising cleanly above lawn (0.27 -> 0.36) with zero grass clipping
    addPrismSlab([
      [1.55, 0.27, 6.22],
      [4.55, 0.27, 6.22],
      [-1.80, 0.36, 1.98],
      [-5.25, 0.36, 1.98]
    ], 0.28, 'rusticPave', 'site', 0.26);
    // Apron pad extending straight into the carport
    addPrismSlab([
      [-5.65, 0.36, -2.05],
      [-1.65, 0.36, -2.05],
      [-1.80, 0.36, 2.02],
      [-5.65, 0.36, 2.02]
    ], 0.28, 'rusticPave', 'site', 0.26);
    // Low stone retaining curbs removed (prism slab driveway already carries crisp clean edges without stray sticks on deck/landing)
    // Retaining planter cube in stacked stone flanking driveway/entry transition
    box(1.15, 0.66, 0.92, -1.95, 0.61, 4.18, 'lajaStone', 'site');
    box(1.02, 0.08, 0.78, -1.95, 0.96, 4.18, 'soil', 'site');

    // ---- 2. Nivel 1 — Garaje bajo voladizo (SUV arquitectónica), columnas en V, muro piedra laja y vestíbulo ----
    // Left stacked stone wing wall (runs seamlessly from ground up through Level 2)
    box(0.42, 5.44, 4.48, -5.62, 3.04, -0.05, 'lajaStone', 'structure');
    // Short left service return wall behind carport + glass transom window strip (zero blank white rear wall)
    box(1.12, 2.86, 0.24, -4.96, 1.77, -1.98, 'lajaStone', 'structure');
    box(1.52, 0.72, 0.24, -3.66, 0.70, -1.98, 'lajaStone', 'structure');
    box(1.48, 2.02, 0.045, -3.66, 2.08, -1.98, 'darkGlass', 'glass');
    box(1.52, 0.10, 0.14, -3.66, 3.12, -1.98, 'darkMetal', 'structure');
    box(0.32, 2.86, 1.25, -5.38, 1.77, 1.32, 'lajaStone', 'structure');
    // Interior stone divider cleanly separating carport (left) from open social living/dining (right)
    box(0.20, 2.86, 2.88, -2.92, 1.77, -0.58, 'lajaStone', 'structure');

    // Architectural modern SUV inside carport (ExtrudeGeometry w/ bevel, wheel-arch cutouts, 4 tires flush at y=0.36)
    function addArchitecturalSUV(cx, floorY, cz) {
      const ex = { cadQuiet: true, edgeAngle: 35 };
      const rTire = 0.285;
      const rArch = 0.33;
      const axR = -1.16, axF = 1.18;
      // Side silhouette in (sx = car Z rear->front, sy = height above floor)
      const s = new THREE.Shape();
      s.moveTo(-1.86, 0.24);
      s.lineTo(axR - rArch, 0.24);
      s.absarc(axR, rTire, rArch, Math.PI, 0, true);
      s.lineTo(axF - rArch, 0.24);
      s.absarc(axF, rTire, rArch, Math.PI, 0, true);
      s.lineTo(1.86, 0.24);
      s.quadraticCurveTo(1.94, 0.44, 1.88, 0.64);   // front bumper -> grille
      s.quadraticCurveTo(1.76, 0.78, 1.24, 0.84);   // sloped hood
      s.quadraticCurveTo(0.84, 0.90, 0.48, 1.29);   // curved windshield
      s.lineTo(-1.02, 1.33);                        // sporty roofline
      s.quadraticCurveTo(-1.48, 1.32, -1.78, 0.88); // fastback tailgate glass
      s.quadraticCurveTo(-1.92, 0.62, -1.86, 0.24); // rear bumper
      const bodyGeo = new THREE.ExtrudeGeometry(s, {
        depth: 1.44, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.045, bevelSegments: 3
      });
      bodyGeo.translate(0, 0, -0.72);
      part(bodyGeo, 'carBody', [cx, floorY, cz], 'site', [0, -Math.PI / 2, 0], false, ex);

      // Recessed dark reflective greenhouse glass shell (proud of body bevel so windshield, side windows & tailgate gleam cleanly)
      const g = new THREE.Shape();
      g.moveTo(-1.62, 0.87);
      g.lineTo(-1.24, 1.27);
      g.lineTo(0.46, 1.26);
      g.lineTo(1.04, 0.86);
      g.closePath();
      const glassGeo = new THREE.ExtrudeGeometry(g, {
        depth: 1.56, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2
      });
      glassGeo.translate(0, 0, -0.78);
      part(glassGeo, 'carGlass', [cx, floorY, cz], 'site', [0, -Math.PI / 2, 0], false, ex);

      // Slender A / B / C dark pillars framing side windows
      for (const [px, pz, tilt] of [
        [-0.81, 0.66, -0.64], [0.81, 0.66, -0.64],
        [-0.81, -0.24, 0.04], [0.81, -0.24, 0.04],
        [-0.81, -1.16, 0.42], [0.81, -1.16, 0.42]
      ]) {
        box(0.032, 0.46, 0.06, cx + px, floorY + 1.06, cz + pz, 'darkMetal', 'site', [tilt, 0, 0], false, ex);
      }
      // 4 detailed wheels (tire + silver metallic rim + hubcap) seated EXACTLY on floorY (center y = floorY + rTire)
      const wheelY = floorY + rTire;
      for (const wx of [cx - 0.72, cx + 0.72]) {
        const sign = wx < cx ? -1 : 1;
        for (const wz of [cz + axF, cz + axR]) {
          cylinder(rTire, rTire, 0.21, wx, wheelY, wz, 'carTire', 'site', 20, [0, 0, Math.PI / 2], false, ex);
          cylinder(rTire * 0.66, rTire * 0.66, 0.225, wx + sign * 0.008, wheelY, wz, 'carRim', 'site', 16, [0, 0, Math.PI / 2], false, ex);
          cylinder(rTire * 0.24, rTire * 0.24, 0.238, wx + sign * 0.012, wheelY, wz, 'darkMetal', 'site', 10, [0, 0, Math.PI / 2], false, ex);
        }
      }
      // Side mirrors clearing beveled fender
      for (const side of [-1, 1]) {
        box(0.14, 0.045, 0.05, cx + side * 0.84, floorY + 0.86, cz + 0.64, 'darkMetal', 'site', null, false, ex);
        box(0.17, 0.095, 0.12, cx + side * 0.93, floorY + 0.89, cz + 0.60, 'carBody', 'site', null, false, ex);
      }
      // Front dark metallic grille, lower intake, slim LED headlights (+Z proud of bevel) & rear LED taillight bar (-Z)
      box(0.92, 0.20, 0.06, cx, floorY + 0.56, cz + 1.94, 'darkMetal', 'site', null, false, ex);
      box(1.18, 0.10, 0.05, cx, floorY + 0.34, cz + 1.93, 'darkMetal', 'site', null, false, ex);
      box(0.38, 0.06, 0.055, cx - 0.50, floorY + 0.69, cz + 1.95, 'carHeadlight', 'site', null, false, ex);
      box(0.38, 0.06, 0.055, cx + 0.50, floorY + 0.69, cz + 1.95, 'carHeadlight', 'site', null, false, ex);
      box(1.36, 0.055, 0.055, cx, floorY + 0.80, cz - 1.95, 'carTaillight', 'site', null, false, ex);
    }
    addArchitecturalSUV(-4.12, 0.36, 0.18);

    // Iconic slanted black steel V-columns supporting Level 2 overhang (anchored 0.34 -> 3.16, clear of SUV & glass)
    addVColumn([-2.02, 0.34, 1.62], [-2.58, 3.16, 1.62], [-1.46, 3.16, 1.62], 0.14, 'darkMetal');
    addVColumn([-2.92, 0.34, -1.52], [-3.42, 3.16, -1.52], [-2.42, 3.16, -1.52], 0.13, 'darkMetal');

    // Continuous main-floor interior slab + teak wood floor (strictly right of carport partition wall)
    box(4.78, 0.18, 4.58, -0.53, 0.42, 0.24, 'concrete', 'structure');
    box(4.70, 0.08, 4.48, -0.53, 0.52, 0.24, 'teakDeck', 'roof');
    // Feature stacked stone wall flanking left side of the front glazed vestibule
    box(0.38, 2.86, 2.55, -1.62, 1.85, 1.55, 'lajaStone', 'structure');
    // Interior right-side warm accent wall facing into social living/dining
    box(0.20, 2.74, 3.10, 1.80, 1.92, -0.48, 'interior', 'structure');

    // Angled Corner Glass Vestibule + Social Curtain Wall (crisp black mullion grid)
    for (let i = 0; i < 4; i++) {
      const mx = -1.42 + i * 0.72;
      box(0.06, 2.66, 0.09, mx, 1.88, 2.52, 'darkMetal', 'structure');
      if (i < 3) box(0.67, 2.56, 0.045, mx + 0.36, 1.88, 2.52, 'darkGlass', 'glass');
    }
    // Angled corner glazing bay facing front-right under the cantilevered pergola
    box(0.06, 2.66, 0.09, 0.76, 1.88, 2.52, 'darkMetal', 'structure');
    box(0.06, 2.66, 0.09, 1.76, 1.88, 1.52, 'darkMetal', 'structure');
    const angLen = Math.hypot(1.0, -1.0);
    box(angLen, 2.56, 0.045, 1.26, 1.88, 2.02, 'darkGlass', 'glass', [0, Math.PI / 4, 0]);
    box(0.06, 2.66, 0.09, 1.26, 1.88, 2.02, 'darkMetal', 'structure', [0, Math.PI / 4, 0]);
    box(angLen + 0.08, 0.10, 0.12, 1.26, 3.16, 2.02, 'darkMetal', 'structure', [0, Math.PI / 4, 0]);
    // Side vestibule glazing returning toward green-wall block
    box(0.045, 2.56, 0.92, 1.76, 1.88, 1.04, 'darkGlass', 'glass');
    box(0.06, 2.66, 0.09, 1.76, 1.88, 0.56, 'darkMetal', 'structure');
    // Subtle top & bottom transom rails on front glass
    box(2.26, 0.10, 0.12, -0.34, 3.16, 2.52, 'darkMetal', 'structure');
    box(2.26, 0.08, 0.12, -0.34, 0.60, 2.52, 'darkMetal', 'structure');

    // ---- 2B. Fachada trasera ABIERTA hacia la piscina (4 hojas corredizas, 2 centrales abiertas!) ----
    const rdX0 = -2.84, rdX1 = 1.78, rdZ = -2.02;
    const rdW = rdX1 - rdX0, rdPW = rdW / 4;
    // Floor track & head transom rail in dark aluminum
    box(rdW + 0.10, 0.07, 0.16, (rdX0 + rdX1) * 0.5, 0.56, rdZ, 'darkMetal', 'structure');
    box(rdW + 0.10, 0.11, 0.16, (rdX0 + rdX1) * 0.5, 3.12, rdZ, 'darkMetal', 'structure');
    // Helper for sleek framed glass sliding leaf
    const addSlidingLeaf = (lx, lw, lz) => {
      const ly0 = 0.59, ly1 = 3.07, lh = ly1 - ly0, lcy = (ly0 + ly1) * 0.5;
      box(lw - 0.04, lh - 0.06, 0.04, lx, lcy, lz, 'darkGlass', 'glass');
      box(0.055, lh, 0.075, lx - lw * 0.5 + 0.025, lcy, lz, 'darkMetal', 'structure');
      box(0.055, lh, 0.075, lx + lw * 0.5 - 0.025, lcy, lz, 'darkMetal', 'structure');
      box(lw, 0.05, 0.075, lx, ly1 - 0.025, lz, 'darkMetal', 'structure');
      box(lw, 0.05, 0.075, lx, ly0 + 0.025, lz, 'darkMetal', 'structure');
    };
    // Outer fixed leaves
    addSlidingLeaf(rdX0 + rdPW * 0.5, rdPW, rdZ);
    addSlidingLeaf(rdX1 - rdPW * 0.5, rdPW, rdZ);
    // 2 center leaves slid OPEN stacked behind outer leaves (leaving ~2.15m clear walk-out!)
    addSlidingLeaf(rdX0 + rdPW * 0.58, rdPW, rdZ + 0.09);
    addSlidingLeaf(rdX1 - rdPW * 0.58, rdPW, rdZ + 0.09);
    // Sheer white curtains tucked inside both jambs
    box(0.42, 2.42, 0.06, rdX0 + 0.24, 1.83, rdZ + 0.19, 'curtain', 'glass', null, false, { cadQuiet: true });
    box(0.42, 2.42, 0.06, rdX1 - 0.24, 1.83, rdZ + 0.19, 'curtain', 'glass', null, false, { cadQuiet: true });

    // Furnished Level 1 interior visible through front & open rear sliding doors (rug, L-sofa, coffee table, 6-seat dining, island)
    box(1.95, 0.02, 1.85, -1.62, 0.57, -0.58, 'cream', 'roof');
    box(1.62, 0.38, 0.72, -1.52, 0.78, -0.18, 'cushion', 'roof');
    box(0.68, 0.38, 1.25, -2.28, 0.78, -0.78, 'cushion', 'roof');
    box(0.84, 0.22, 0.52, -1.32, 0.69, -0.88, 'teakDeck', 'roof');
    box(1.85, 0.08, 0.90, 0.48, 1.24, -0.92, 'teakDeck', 'roof');
    for (const [cx, cz] of [[0.02, -1.46], [0.48, -1.46], [0.94, -1.46], [0.02, -0.38], [0.48, -0.38], [0.94, -0.38]]) {
      box(0.30, 0.06, 0.30, cx, 0.96, cz, 'cushion', 'roof');
      box(0.28, 0.36, 0.05, cx, 1.15, cz + (cz < -0.92 ? -0.14 : 0.14), 'darkMetal', 'roof');
    }
    box(1.55, 0.78, 0.72, -0.35, 0.96, 0.58, 'white', 'roof');
    box(1.62, 0.06, 0.78, -0.35, 1.37, 0.58, 'teakDeck', 'roof');
    for (let s = 0; s < 5; s++) {
      box(0.62, 0.06, 0.24, 1.15, 0.92 + s * 0.42, 0.65 - s * 0.24, 'teakDeck', 'structure');
    }

    // ---- 3. Pérgola frontal inclinada en voladizo: cubre el acceso del carro y apoya en el muro verde ----
    const pXL = -5.45, pXR = 3.05, pYL = 3.6, pYR = 2.74;
    const pY = x => pYL + (pYR - pYL) * (x - pXL) / (pXR - pXL);
    const pBack = x => 2.96 - 0.3 * (x - pXL) / (pXR - pXL);
    const pFront = x => 5.15 - 1.15 * (x - pXL) / (pXR - pXL);
    // Marco metálico negro
    for (const zf of [pBack, pFront]) beam([pXL, pY(pXL), zf(pXL)], [pXR, pY(pXR), zf(pXR)], 0.26, 'darkMetal', 'structure', 0.18);
    for (const x of [pXL, pXR]) beam([x, pY(x), pBack(x) - 0.09], [x, pY(x), pFront(x) + 0.09], 0.2, 'darkMetal', 'structure', 0.26);
    // Columnas sobre el deck de acceso; el tramo sobre el carro queda volado
    for (const [x, z] of [[2.78, 3.72], [-1.52, 3.72]]) box(0.14, pY(x) - 0.46, 0.14, x, (pY(x) + 0.46) / 2, z, 'darkMetal', 'structure');
    // Listones de madera cálida + tiras LED visibles solo de noche
    const frontLedMats = [];
    const slatCount = 26, tilt = Math.atan2(pYR - pYL, pXR - pXL);
    for (let i = 0; i < slatCount; i++) {
      const x = pXL + 0.24 + ((pXR - pXL - 0.48) * i) / (slatCount - 1);
      const len = pFront(x) - pBack(x) - 0.14, z = (pFront(x) + pBack(x)) / 2;
      // Piezas reales (no instancias): así los listones también se ven sin aceleración gráfica
      box(0.11, 0.17, len, x, pY(x) - 0.01, z, 'slatWood', 'roof', [0, 0, tilt]);
      frontLedMats.push(compose(x, pY(x) - 0.11, z, 0.07, 0.035, len - 0.04, 0, 0, tilt));
    }
    addInstancedPart(new THREE.BoxGeometry(1, 1, 1), frontLedMats, 'ledWarm', 'roof', { nightOnly: true, castShadow: false, receiveShadow: false });

    // Stepped teak entry deck platform + recessed shadow plinth + triangular stone landing
    box(4.45, 0.18, 2.75, 0.62, 0.36, 2.40, 'darkMetal', 'structure');
    box(4.60, 0.12, 2.88, 0.62, 0.48, 2.40, 'teakDeck', 'roof');
    addPrismSlab([
      [-0.35, 0.39, 3.84],
      [2.35, 0.39, 3.84],
      [1.15, 0.39, 4.92]
    ], 0.18, 'concrete', 'site', 0.3);
    addPrismSlab([
      [-0.15, 0.44, 3.80],
      [2.05, 0.44, 3.80],
      [1.08, 0.44, 4.46]
    ], 0.10, 'concrete', 'site', 0.3);

    // ---- 4. Volúmenes derechos escalonados con Muros Verdes PBR + micro-racimos finos (0.06–0.11) ----
    // Clean architectural backing boxes clad in 512x512 greenWallPBR (clean BIM['roof'] volume when foliage hides)
    // Block 1 (taller front-right)
    box(2.38, 3.96, 3.55, 3.04, 2.40, -0.02, 'greenWallBase', 'roof');
    box(2.74, 0.18, 3.92, 3.04, 4.44, -0.02, 'darkMetal', 'structure');
    box(2.58, 0.06, 3.76, 3.04, 4.32, -0.02, 'slatWood', 'roof');
    // Machón verde donde descansa la pérgola
    box(0.86, 2.20, 0.92, 2.95, 1.58, 2.22, 'greenWallBase', 'roof');
    // Vertical recessed dark glazing slot separating the two staggered volumes
    box(0.18, 2.72, 0.55, 4.24, 1.88, 1.05, 'darkGlass', 'glass');
    // Block 2 (lower stepped outer-right)
    box(1.92, 3.25, 3.15, 5.18, 2.045, -0.62, 'greenWallBase', 'roof');
    box(2.22, 0.16, 3.45, 5.18, 3.73, -0.62, 'darkMetal', 'structure');
    box(2.08, 0.06, 3.32, 5.18, 3.62, -0.62, 'slatWood', 'roof');
    // Volumen retranqueado en estuco blanco sobre el bloque exterior
    box(1.7, 1.05, 2.0, 5.05, 4.33, -1.15, 'white', 'structure');
    box(1.86, 0.12, 2.16, 5.05, 4.92, -1.15, 'white', 'roof');
    // Small discreet ground uplight housings along green wall bases
    for (const [ux, uz] of [[2.95, 2.82], [3.75, 1.92], [4.95, 1.12], [6.28, -0.05], [6.28, -1.25]]) {
      cylinder(0.06, 0.07, 0.12, ux, 0.34, uz, 'darkMetal', 'site', 8, null, false, { cadQuiet: true });
    }
    // Jardín vertical tupido: racimos de hojas que cubren cada cara y se descuelgan del borde
    const gwMats = [];
    const addWallMicroClusters = (x0, x1, y0, y1, wallPos, normalAxis, count) => {
      for (let i = 0; i < count; i++) {
        const a = x0 + rr() * (x1 - x0);
        const ty = y0 + rr() * (y1 - y0);
        const k = 0.75 + rr() * 0.6;
        const out = wallPos + 0.03 + rr() * 0.06;
        if (normalAxis === 'z') gwMats.push(compose(a, ty, out, k, k, k * 0.6, rr() * 0.5, rr() * 0.6, rr() * 6.28));
        else gwMats.push(compose(out, ty, a, k * 0.6, k, k, rr() * 6.28, rr() * 0.6, rr() * 0.5));
      }
    };
    addWallMicroClusters(1.9, 4.18, 0.5, 4.36, 1.755, 'z', 430);    // Block 1 front +Z
    addWallMicroClusters(-1.74, 1.72, 0.5, 4.36, 4.23, 'x', 520);   // Block 1 side +X
    addWallMicroClusters(4.28, 6.1, 0.5, 3.66, 0.955, 'z', 290);    // Block 2 front +Z
    addWallMicroClusters(-2.14, 0.9, 0.5, 3.66, 6.14, 'x', 390);    // Block 2 side +X
    addWallMicroClusters(2.55, 3.35, 0.5, 2.66, 2.68, 'z', 90);     // Machón, frente
    addWallMicroClusters(1.82, 2.66, 0.5, 2.66, 3.38, 'x', 70);     // Machón, costado
    const gwPalette = [0x1a3a10, 0x264d16, 0x13300c, 0x34601f];
    addInstancedPart(makeLeafClumpGeo(22, 0.13, 0.07, 53), gwMats, 'ruitoqueFoliage', 'site', { isFoliage: true, colors: gwPalette, castShadow: false, receiveShadow: true });

    // ---- 5. Nivel 2 en voladizo (ala principal transparente frente y atrás + pérgola de cubierta) ----
    // Crisp thin white floor & roof slabs cantilevered over the carport
    box(5.82, 0.24, 5.42, -2.92, 3.26, 0.16, 'white', 'structure');
    box(5.96, 0.22, 5.58, -2.92, 5.76, 0.16, 'white', 'roof');
    // Right rear corner return column
    box(0.22, 2.30, 0.22, -0.34, 4.52, -2.26, 'darkMetal', 'structure');
    // Level 2 floor-to-ceiling curtain wall glazing (front +Z & right +X)
    for (let i = 0; i < 6; i++) {
      const x = -5.28 + i * 0.96;
      box(0.055, 2.28, 0.08, x, 4.52, 2.36, 'darkMetal', 'structure');
      if (i < 5) box(0.90, 2.20, 0.045, x + 0.48, 4.52, 2.36, 'darkGlass', 'glass');
    }
    box(4.86, 0.08, 0.10, -2.88, 5.62, 2.36, 'darkMetal', 'structure');
    for (let i = 0; i < 4; i++) {
      const z = -1.92 + i * 1.38;
      box(0.08, 2.28, 0.055, -0.44, 4.52, z, 'darkMetal', 'structure');
      if (i < 3) box(0.045, 2.20, 1.32, -0.44, 4.52, z + 0.69, 'darkGlass', 'glass');
    }
    // Level 2 REAR floor-to-ceiling sliding glass wall overlooking the pool (replaces blank white wall!)
    const u2X0 = -5.36, u2X1 = -0.44, u2Z = -2.28, u2PW = (u2X1 - u2X0) / 4;
    box(u2X1 - u2X0 + 0.08, 0.06, 0.12, (u2X0 + u2X1) * 0.5, 3.41, u2Z, 'darkMetal', 'structure');
    box(u2X1 - u2X0 + 0.08, 0.08, 0.12, (u2X0 + u2X1) * 0.5, 5.62, u2Z, 'darkMetal', 'structure');
    for (let i = 0; i < 4; i++) {
      const px = u2X0 + u2PW * (i + 0.5);
      // Slide panel #2 open overlapping panel #1 to reveal open bedroom balcony
      const lx = i === 1 ? (u2X0 + u2PW * 0.58) : px;
      const lz = i === 1 ? (u2Z + 0.07) : u2Z;
      box(u2PW - 0.04, 2.14, 0.04, lx, 4.52, lz, 'darkGlass', 'glass');
      box(0.05, 2.18, 0.07, lx - u2PW * 0.5 + 0.025, 4.52, lz, 'darkMetal', 'structure');
      box(0.05, 2.18, 0.07, lx + u2PW * 0.5 - 0.025, 4.52, lz, 'darkMetal', 'structure');
    }
    // Sheer white curtains at front & rear master glazing ends
    box(0.72, 2.16, 0.06, -4.92, 4.50, 2.18, 'curtain', 'glass', null, false, { cadQuiet: true });
    box(0.72, 2.16, 0.06, -0.82, 4.50, 2.18, 'curtain', 'glass', null, false, { cadQuiet: true });
    box(0.55, 2.12, 0.06, -5.02, 4.50, -2.08, 'curtain', 'glass', null, false, { cadQuiet: true });
    box(0.55, 2.12, 0.06, -0.78, 4.50, -2.08, 'curtain', 'glass', null, false, { cadQuiet: true });
    // Master bed reoriented against left stone wall (x=-5.22) so front & rear views read transparently through suite
    box(2.05, 0.44, 2.10, -4.18, 3.62, 0.12, 'towel', 'roof');
    box(0.12, 1.12, 2.34, -5.24, 4.02, 0.12, 'teakDeck', 'roof');
    box(0.42, 0.42, 0.46, -5.02, 3.58, -1.24, 'teakDeck', 'roof');
    box(0.42, 0.42, 0.46, -5.02, 3.58, 1.48, 'teakDeck', 'roof');
    // Balcony glass balustrade + slender dark metal handrail (front, right, and rear overlooking pool!)
    box(5.52, 0.72, 0.04, -2.88, 3.74, 2.78, 'darkGlass', 'glass');
    beam([-5.64, 4.12, 2.78], [-0.12, 4.12, 2.78], 0.045, 'darkMetal', 'structure');
    box(0.04, 0.72, 5.28, -0.10, 3.74, 0.14, 'darkGlass', 'glass');
    beam([-0.10, 4.12, -2.50], [-0.10, 4.12, 2.78], 0.045, 'darkMetal', 'structure');
    box(5.52, 0.72, 0.04, -2.88, 3.74, -2.50, 'darkGlass', 'glass');
    beam([-5.64, 4.12, -2.50], [-0.12, 4.12, -2.50], 0.045, 'darkMetal', 'structure');

    // Dark rectangular roof pergola atop Level 2 white slab (12 instanced louvers)
    const rpX0 = -4.95, rpX1 = -0.85, rpZ0 = -1.75, rpZ1 = 1.75, rpY = 6.24;
    box(rpX1 - rpX0, 0.16, 0.14, (rpX0 + rpX1) * 0.5, rpY, rpZ0, 'darkMetal', 'roof');
    box(rpX1 - rpX0, 0.16, 0.14, (rpX0 + rpX1) * 0.5, rpY, rpZ1, 'darkMetal', 'roof');
    box(0.14, 0.16, rpZ1 - rpZ0, rpX0, rpY, (rpZ0 + rpZ1) * 0.5, 'darkMetal', 'roof');
    box(0.14, 0.16, rpZ1 - rpZ0, rpX1, rpY, (rpZ0 + rpZ1) * 0.5, 'darkMetal', 'roof');
    for (const [cx, cz] of [[rpX0 + 0.08, rpZ0 + 0.08], [rpX1 - 0.08, rpZ0 + 0.08], [rpX0 + 0.08, rpZ1 - 0.08], [rpX1 - 0.08, rpZ1 - 0.08]]) {
      box(0.11, 0.42, 0.11, cx, 6.02, cz, 'darkMetal', 'roof');
    }
    const roofSlatMats = [];
    for (let i = 0; i < 12; i++) {
      const sx = rpX0 + 0.24 + ((rpX1 - rpX0 - 0.48) * i) / 11;
      roofSlatMats.push(compose(sx, rpY, (rpZ0 + rpZ1) * 0.5, 0.08, 0.10, rpZ1 - rpZ0 - 0.18));
    }
    addInstancedPart(new THREE.BoxGeometry(1, 1, 1), roofSlatMats, 'darkMetal', 'roof', { buildCadEdges: true });

    // ---- 6. Terraza trasera, pérgola social (anclada fuera de piscina), piscina turquesa y ducha exterior ----
    // Continuous rear teak wood deck (top y = 0.46)
    box(10.1, 0.24, 4.15, -0.05, 0.34, -4.12, 'teakDeck', 'roof');
    // Rear slatted terrace pergola ending at x = -0.78 (100% clear of swimming pool coping!)
    const bgX0 = -4.45, bgX1 = -0.78, bgW = bgX1 - bgX0, bgCX = (bgX0 + bgX1) * 0.5;
    box(bgW, 0.14, 0.16, bgCX, 3.16, -4.15, 'darkMetal', 'structure');
    box(0.14, 2.72, 0.14, -4.38, 1.78, -4.15, 'darkMetal', 'structure'); // y: 0.42 -> 3.14 (embedded deck + beam)
    box(0.14, 2.72, 0.14, -0.84, 1.78, -4.15, 'darkMetal', 'structure'); // y: 0.42 -> 3.14 (dry deck, NOT pool!)
    const rearSlatMats = [];
    for (let i = 0; i < 9; i++) {
      rearSlatMats.push(compose(bgX0 + 0.18 + ((bgW - 0.36) * i) / 8, 3.24, -3.12, 0.12, 0.10, 2.22));
    }
    addInstancedPart(new THREE.BoxGeometry(1, 1, 1), rearSlatMats, 'teakDeck', 'roof', { buildCadEdges: true });

    // Rectangular turquoise swimming pool with stone/concrete coping
    box(4.85, 0.10, 2.45, 2.02, 0.49, -4.62, 'water', 'site');
    box(5.32, 0.18, 0.24, 2.02, 0.47, -5.94, 'concrete', 'roof');
    box(5.32, 0.18, 0.24, 2.02, 0.47, -3.30, 'concrete', 'roof');
    box(0.24, 0.18, 2.86, -0.52, 0.47, -4.62, 'concrete', 'roof');
    box(0.24, 0.18, 2.86, 4.56, 0.47, -4.62, 'concrete', 'roof');

    // 3 detailed sun loungers with folded white towels & 2 side tables
    for (let i = 0; i < 3; i++) {
      const lx = -3.95 + i * 1.02;
      box(0.58, 0.16, 1.54, lx, 0.54, -5.12, 'woodDark', 'roof');
      box(0.52, 0.08, 1.42, lx, 0.66, -5.12, 'cushion', 'roof');
      box(0.50, 0.08, 0.42, lx, 0.78, -5.62, 'cushion', 'roof', [0.42, 0, 0]);
      box(0.38, 0.07, 0.28, lx, 0.73, -4.62, 'towel', 'roof');
      if (i < 2) box(0.34, 0.34, 0.34, lx + 0.51, 0.62, -5.58, 'teakDeck', 'roof');
    }
    // Outdoor stone shower wall with dark metal rain shower head & wood drain grate
    box(0.26, 2.24, 1.18, 5.25, 1.54, -4.62, 'lajaStone', 'site');
    box(0.52, 0.06, 0.06, 5.00, 2.38, -4.62, 'darkMetal', 'site');
    cylinder(0.14, 0.14, 0.03, 4.78, 2.34, -4.62, 'darkMetal', 'site', 12);
    box(0.75, 0.05, 0.92, 4.82, 0.48, -4.62, 'woodDark', 'site');
    // Concrete rear planter bench
    box(3.4, 0.38, 0.46, -2.65, 0.64, -6.28, 'concrete', 'site');

    // ---- 7. Palmeras tropicales realistas (troncos curvos anillados + 13 frondas arqueadas) + 7 personas ----
    const palmTrunks = [], palmFronds = [];
    const palmSpecs = [
      [-6.65, 4.45, 1.12, 0.24],
      [-6.85, -0.55, 1.25, 0.18],
      [-6.55, -5.35, 1.05, 0.22],
      [6.85, 3.65, 1.08, -0.22],
      [6.95, -1.75, 1.22, -0.18],
      [5.95, -5.85, 1.16, -0.14],
      [-1.35, -6.55, 1.02, 0.16]
    ];
    palmSpecs.forEach(([px, pz, sc, lean]) => {
      const segs = 5;
      let cx = px, cy = 0.28, cz = pz;
      for (let s = 0; s < segs; s++) {
        const t = s / segs;
        const h = 0.88 * sc;
        const tiltX = lean * (0.45 + t * 0.65);
        const tiltZ = Math.sin(px + pz) * 0.09 * (0.4 + t);
        const nx = cx + Math.sin(tiltX) * h * 0.5;
        const nz = cz + Math.sin(tiltZ) * h * 0.5;
        const rAvg = (0.145 - t * 0.042) * sc;
        palmTrunks.push(compose(nx, cy + h * 0.48, nz, rAvg, h * 1.04, rAvg, tiltZ, s * 0.4, -tiltX));
        cx += Math.sin(tiltX) * h * 0.92;
        cy += Math.cos(tiltX) * h * 0.94;
        cz += Math.sin(tiltZ) * h * 0.92;
      }
      // 13 arched multi-segment fronds radiating in 2 tiers
      const fCount = 13;
      for (let f = 0; f < fCount; f++) {
        const az = (f / fCount) * Math.PI * 2 + rr() * 0.25;
        const tier = f % 3 === 0 ? 0.34 : (f % 3 === 1 ? 0.06 : -0.18);
        const fScale = sc * (0.86 + rr() * 0.28);
        palmFronds.push(compose(cx, cy - 0.04, cz, fScale, fScale, fScale, tier, az, 0));
      }
    });
    const frondPalette = [0x1e401b, 0x295224, 0x163314];
    addInstancedPart(new THREE.CylinderGeometry(0.84, 1.0, 1.0, 8), palmTrunks, 'bark', 'site', { isFoliage: true });
    addInstancedPart(makeArchedPalmFrondGeo(), palmFronds, 'ruitoqueFoliage', 'site', { isFoliage: true, colors: frondPalette });

    // Lush tropical perimeter shrubs along stone wall, planter & terrace (keeping driveway & pool open)
    for (const [x, z, s, m] of [
      [-1.95, 4.18, 0.44, 'palmLeaf2'], [-1.72, 4.02, 0.34, 'plant3'], [-2.22, 4.30, 0.36, 'palmLeaf1'],
      [-6.15, 2.75, 0.68, 'plant3'], [-6.25, 1.15, 0.62, 'palmLeaf2'], [-6.25, -2.55, 0.72, 'plant'],
      [3.35, 2.55, 0.56, 'palmLeaf2'], [4.25, 2.15, 0.62, 'plant3'], [5.15, 1.65, 0.58, 'palmLeaf1'],
      [6.65, 0.45, 0.64, 'plant'], [6.65, -0.95, 0.62, 'palmLeaf3'], [6.25, -2.85, 0.66, 'plant3'],
      [5.35, -6.22, 0.68, 'palmLeaf2'], [-4.75, -6.25, 0.64, 'plant3'], [-5.95, -4.15, 0.68, 'palmLeaf1'],
      [2.65, -6.38, 0.54, 'plant3'], [0.65, -6.38, 0.52, 'palmLeaf2'], [-5.75, 5.15, 0.56, 'plant2']
    ]) bush(x, z, s, 0.28, m, false);

    // 7 stylized scale human figures (front pergola entry, Level 2 balcony, rear pool terrace)
    addScalePerson(0.15, 0.54, 2.95, 0.35, 'stand', 1.04, 'personLight', 'personDark');
    addScalePerson(1.18, 0.54, 3.12, -0.55, 'walk', 1.00, 'personWarm', 'personDark');
    addScalePerson(-3.15, 3.38, 2.55, 0.12, 'admire', 1.02, 'personLight', 'personDark');
    addScalePerson(-1.45, 3.38, 2.52, -0.28, 'stand', 0.98, 'personDark', 'personWarm');
    addScalePerson(-1.25, 0.46, -4.35, 0.45, 'admire', 1.03, 'personLight', 'personDark');
    addScalePerson(0.45, 0.46, -2.85, -0.30, 'stand', 1.01, 'personWarm', 'personDark');
    addScalePerson(3.35, 0.46, -2.92, -2.85, 'walk', 1.00, 'personDark', 'personLight');
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
