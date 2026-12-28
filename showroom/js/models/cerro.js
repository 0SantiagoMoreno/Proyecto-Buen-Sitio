/* Buen Sitio — Cerro de la Cruz: mirador escalonado */
(function (BS) {
  'use strict';
  BS.models.cerro = function (kit) {
    const { vec, mulberry32, part, box, cylinder, addInstancedPart, makeArchedPalmFrondGeo, addScalePerson, addParasolTable, beam, plant, bush, rock, makeLeafClumpGeo } = kit;

    // Soft blended hillside base pad (zero hard rectangular wall edge)
    box(16.0, 0.08, 14.0, 0, 0.24, 0.6, 'terrain', 'site');
    const padW = 16.0, padD = 14.0, ox = 0, oz = 0.6, outer = 3.6;
    const sx = (padW * 0.5), sz = (padD * 0.5);
    const segsPerSide = 8;
    const perimeter = [];
    for (let i = 0; i < segsPerSide; i++) perimeter.push([-sx + (padW * i) / segsPerSide, -sz]);
    for (let i = 0; i < segsPerSide; i++) perimeter.push([sx, -sz + (padD * i) / segsPerSide]);
    for (let i = 0; i < segsPerSide; i++) perimeter.push([sx - (padW * i) / segsPerSide, sz]);
    for (let i = 0; i < segsPerSide; i++) perimeter.push([-sx, sz - (padD * i) / segsPerSide]);
    const pPos = [], pIdx = [], pUv = [];
    perimeter.forEach(([px, pz], i) => {
      const len = Math.hypot(px, pz) || 1;
      const ex = ox + px, ez = oz + pz;
      const ox2 = ox + px + (px / len) * outer, oz2 = oz + pz + (pz / len) * outer;
      pPos.push(ex, 0.26, ez, ox2, -0.06, oz2);
      pUv.push(i * 0.25, 0, i * 0.25, 1);
    });
    for (let i = 0; i < perimeter.length; i++) {
      const a = i * 2, b = a + 1;
      const next = ((i + 1) % perimeter.length) * 2;
      const c = next, d = next + 1;
      pIdx.push(a, d, b, a, c, d);
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
    skirtGeo.setIndex(pIdx);
    skirtGeo.computeVertexNormals();
    part(skirtGeo, 'terrain', [0, 0, 0], 'site', null, false);

    const g = 0.26, y1 = 2.2, y2 = 3.2, y3 = 5.0;
    const rand = mulberry32(4117);
    const dummy = new THREE.Object3D();
    const matrix = (x, y, z, s = 1, ry = 0, sy = s) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, sy, s);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    };
    const bars = [], planks = [], falls = [], clumps = [[], [], []];
    const tuft = (x, y, z, s) => clumps[Math.floor(rand() * 3)].push(matrix(x, y, z, s, rand() * 6.28, s * 0.75));

    // Tramo cónico entre dos puntos (columnas, brazos y piernas)
    function limb(a, b, r1, r2, mat, layer, seg = 12, extra = { edgeAngle: 30 }) {
      const av = vec(a), bv = vec(b), dir = bv.clone().sub(av), c = av.clone().add(bv).multiplyScalar(0.5);
      const o = part(new THREE.CylinderGeometry(r2, r1, dir.length(), seg), mat, [c.x, c.y, c.z], layer, null, false, extra);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return o;
    }
    const ball = (p, r, mat, layer, s = null) => {
      const o = part(new THREE.SphereGeometry(r, 12, 9), mat, p, layer, null, false, { edgeAngle: 30 });
      if (s) o.scale.set(s[0], s[1], s[2]);
      return o;
    };

    // Baranda blanca de barrotes verticales
    function rail(pts, y) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        beam([ax, y + 0.62, az], [bx, y + 0.62, bz], 0.055, 'railWhite', 'glass');
        beam([ax, y + 0.10, az], [bx, y + 0.10, bz], 0.035, 'railWhite', 'glass');
        const n = Math.max(1, Math.round(len / 0.14));
        for (let j = 0; j <= n; j++) bars.push(matrix(ax + (bx - ax) * j / n, y + 0.34, az + (bz - az) * j / n));
        const posts = Math.max(1, Math.round(len / 1.5));
        for (let j = 0; j <= posts; j++) box(0.05, 0.64, 0.05, ax + (bx - ax) * j / posts, y + 0.32, az + (bz - az) * j / posts, 'railWhite', 'glass');
      }
    }

    // Terraza rectangular de tablas
    function woodDeck(x0, x1, z0, z1, y) {
      box(x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, 'concrete', 'structure');
      box(x1 - x0 - 0.06, 0.04, z1 - z0 - 0.06, (x0 + x1) / 2, y + 0.12, (z0 + z1) / 2, 'cerroDeck', 'roof');
      for (let z = z0 + 0.22; z < z1 - 0.1; z += 0.22) planks.push(matrix((x0 + x1) / 2, y + 0.142, z, 1, 0).scale(new THREE.Vector3(x1 - x0 - 0.1, 1, 1)));
    }

    // Columna escultórica tipo árbol: tronco cónico + cuatro ramas hasta la losa
    function treeColumn(x, z, top, dx, dz, r) {
      const fork = g + (top - g) * 0.40;
      cylinder(r * 1.9, r * 2.1, 0.16, x, g + 0.08, z, 'concrete', 'structure', 14);
      limb([x, g, z], [x, fork, z], r * 1.25, r, 'concrete', 'structure', 14);
      cylinder(r * 1.2, r * 1.2, 0.09, x, fork, z, 'white', 'structure', 14);
      ball([x, fork + 0.06, z], r * 0.95, 'white', 'structure');
      for (const [ex, ez, k] of [[dx, 0, 1], [-dx, 0, 1], [0, dz, 0.75], [0, -dz, 0.75]]) {
        limb([x, fork, z], [x + ex, top, z + ez], r * 0.72 * k, r * 0.5 * k, 'white', 'structure', 10);
        box(r * 1.5, 0.07, r * 1.5, x + ex, top - 0.02, z + ez, 'white', 'structure');
      }
    }

    // Tramo de escalera entre dos puntos, con baranda a ambos lados
    function flight(a, b, w) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const run = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
      const steps = Math.max(2, Math.round(Math.abs(dy) / 0.15));
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        box(w, 0.09, run / steps + 0.05, a[0] + dx * t, a[1] + dy * t, a[2] + dz * t, 'cream', 'structure', [0, ang, 0]);
      }
      for (const side of [-1, 1]) {
        const px = Math.cos(ang) * side * w / 2, pz = -Math.sin(ang) * side * w / 2;
        beam([a[0] + px, a[1] + 0.62, a[2] + pz], [b[0] + px, b[1] + 0.62, b[2] + pz], 0.055, 'railWhite', 'structure');
        beam([a[0] + px, a[1] - 0.03, a[2] + pz], [b[0] + px, b[1] - 0.03, b[2] + pz], 0.07, 'concrete', 'structure');
        for (let i = 0; i <= steps * 2; i++) {
          const t = i / (steps * 2);
          bars.push(matrix(a[0] + dx * t + px, a[1] + dy * t + 0.31, a[2] + dz * t + pz, 1, 0, 1.15));
        }
      }
    }

    function palmTree(x, z, h, lean, base = g) {
      let p = [x, base, z];
      for (let i = 1; i <= 4; i++) {
        const q = [x + lean * (i / 4) * (i / 4), base + h * i / 4, z];
        limb(p, q, 0.085 - i * 0.008, 0.077 - i * 0.008, 'palmTrunk', 'site', 8, { edgeAngle: 30 });
        p = q;
      }
      for (let i = 0; i < 11; i++) {
        const f = part(makeArchedPalmFrondGeo(), ['mtLeaf1', 'mtLeaf2', 'mtLeaf3'][i % 3], [p[0], p[1], p[2]], 'site', null, true);
        f.rotation.order = 'YXZ';
        f.rotation.set(-0.55 + (i % 3) * 0.3, i * Math.PI * 2 / 11 + x, 0);
        f.scale.setScalar(0.62 + h * 0.07);
      }
    }

    // ==== BASAMENTO DE PIEDRA bajo el mirador superior ====
    const stoneH = y3 - 0.12 - g, stoneY = g + stoneH / 2;
    box(7.2, stoneH, 2.15, -0.35, stoneY, -2.38, 'cerroStone', 'glass');
    box(3.7, stoneH, 1.65, -2.15, stoneY, -0.48, 'cerroStone', 'glass');
    box(3.7, y2 - g, 1.65, 1.55, g + (y2 - g) / 2, -0.48, 'cerroStone', 'glass');
    const lobes = [[-3.95, -2.4], [3.25, -2.4], [-0.35, -5.0]];
    lobes.forEach(([lx, lz]) => cylinder(1.22, 1.28, stoneH, lx, stoneY, lz, 'cerroStone', 'glass', 28));
    // Ventanas bajas
    for (const x of [-3.3, -1.2, 1.0, 2.4]) box(0.55, 0.85, 0.06, x, 1.25, 0.37, 'darkGlass', 'glass');

    // ==== LOCAL DE PIEDRA con vidriera, puerta de madera y visera oscura (nivel cafetería) ====
    box(3.7, y3 - 0.12 - y2, 0.9, 1.55, (y2 + y3 - 0.12) / 2, -0.86, 'cerroStone', 'glass');
    box(3.5, 1.3, 0.07, 1.55, y2 + 0.8, -0.38, 'darkGlass', 'glass');
    for (let x = -0.2; x <= 3.35; x += 0.59) box(0.055, 1.34, 0.09, x, y2 + 0.8, -0.36, 'darkMetal', 'glass');
    box(0.62, 1.22, 0.08, 0.75, y2 + 0.75, -0.33, 'timber', 'glass');
    for (const x of [-0.25, 3.3]) box(0.34, 1.55, 0.6, x, y2 + 0.9, -0.2, 'cerroStone', 'glass');
    box(4.1, 0.11, 1.5, 1.6, y2 + 1.6, 0.25, 'darkMetal', 'roof');

    // ==== MURO DE AGUA AZUL ====
    const waterH = y3 - 0.28 - y2;
    box(3.1, waterH, 0.1, -2.2, y2 + 0.12 + waterH / 2, 0.39, 'waterWall', 'glass');
    for (let i = 0; i < 90; i++) {
      const len = 0.18 + rand() * (waterH - 0.35);
      falls.push(matrix(-3.68 + rand() * 2.96, y2 + 0.12 + waterH - len / 2 - rand() * 0.12, 0.452, 1, 0, len));
    }
    box(3.3, 0.1, 0.22, -2.2, y3 - 0.14, 0.43, 'concrete', 'structure');

    // ==== MIRADOR SUPERIOR CRUCIFORME ====
    for (const [w, d, x, z] of [[7.3, 2.25, -0.35, -2.4], [2.35, 4.6, -0.35, -2.55], [3.7, 1.5, -2.15, -0.35], [3.7, 1.5, 1.55, -0.35]]) {
      box(w, 0.22, d, x, y3, z, 'concrete', 'structure');
      box(w - 0.08, 0.05, d - 0.08, x, y3 + 0.135, z, 'cream', 'roof');
    }
    // Lóbulos redondos con jardinera de piedra
    lobes.forEach(([lx, lz]) => {
      cylinder(1.24, 1.24, 0.22, lx, y3, lz, 'concrete', 'structure', 28);
      cylinder(1.18, 1.18, 0.05, lx, y3 + 0.135, lz, 'cream', 'roof', 28);
      const toward = Math.atan2(-2.4 - lz, -0.35 - lx);
      for (let i = 0; i < 20; i++) {
        const a = i * Math.PI * 2 / 20;
        if (Math.cos(a - toward) > 0.45) continue;
        const px = lx + Math.cos(a) * 1.13, pz = lz + Math.sin(a) * 1.13;
        box(0.38, 0.34, 0.2, px, y3 + 0.32, pz, 'cerroStone', 'glass', [0, -a + Math.PI / 2, 0]);
        if (i % 2 === 0) tuft(lx + Math.cos(a) * 0.9, y3 + 0.3, lz + Math.sin(a) * 0.9, 0.36);
      }
      palmTree(lx + Math.cos(toward + Math.PI) * 0.6, lz + Math.sin(toward + Math.PI) * 0.6, 0.75, 0.05, y3 + 0.16);
    });
    // Domo de vidrio central con nervaduras
    const dz0 = -2.4;
    cylinder(0.9, 0.96, 0.3, -0.35, y3 + 0.29, dz0, 'cerroStone', 'structure', 28);
    part(new THREE.SphereGeometry(0.82, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'domeGlass', [-0.35, y3 + 0.42, dz0], 'roof').scale.set(1, 0.7, 1);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      beam([-0.35 + Math.cos(a) * 0.81, y3 + 0.43, dz0 + Math.sin(a) * 0.81], [-0.35, y3 + 1.0, dz0], 0.03, 'darkMetal', 'roof');
    }
    // Volumen de piedra superior (acceso) con cubierta plana
    box(2.3, 1.35, 1.35, 1.85, y3 + 0.83, -0.95, 'cerroStone', 'glass');
    box(1.35, 0.95, 0.06, 1.45, y3 + 0.7, -0.25, 'darkGlass', 'glass');
    for (let x = 0.8; x <= 2.15; x += 0.45) box(0.045, 0.98, 0.08, x, y3 + 0.7, -0.23, 'darkMetal', 'glass');
    box(0.5, 0.95, 0.07, 2.5, y3 + 0.63, -0.24, 'timber', 'glass');
    box(2.65, 0.12, 1.6, 1.85, y3 + 1.56, -0.9, 'concrete', 'roof');
    for (const [x, z] of [[0.75, -0.5], [1.15, -0.45], [2.75, -1.35], [2.4, -1.45]]) tuft(x, y3 + 1.78, z, 0.34);
    // Muro verde vertical + pérgola oscura
    box(2.3, 1.15, 0.34, -2.55, y3 + 0.72, -0.62, 'greenWall', 'roof');
    for (let x = -3.55; x <= -1.5; x += 0.24) for (let y = 0.3; y <= 1.2; y += 0.22) tuft(x + rand() * 0.08, y3 + y, -0.43, 0.2);
    for (const x of [-4.35, -3.65]) box(0.07, 1.55, 0.07, x, y3 + 0.92, -0.1, 'darkMetal', 'structure');
    for (let x = -4.6; x <= -3.35; x += 0.25) box(0.08, 0.06, 1.45, x, y3 + 1.72, -0.45, 'darkMetal', 'roof');
    for (const z of [-1.1, 0.2]) box(1.5, 0.08, 0.08, -3.98, y3 + 1.67, z, 'darkMetal', 'structure');
    rail([[-4.0, 0.37], [-1.2, 0.37]], y3 + 0.11);
    rail([[0.3, 0.37], [3.4, 0.37], [3.4, -1.2]], y3 + 0.11);

    // ==== MIRADOR VOLADO IZQUIERDO sobre columna árbol ====
    woodDeck(-8.3, -4.55, -1.15, 1.15, y3);
    box(1.0, 0.2, 1.45, -4.15, y3, -0.35, 'concrete', 'structure');
    rail([[-4.55, -1.1], [-8.25, -1.1], [-8.25, 1.1], [-6.75, 1.1]], y3 + 0.13);
    rail([[-6.05, 1.1], [-4.5, 1.1], [-4.1, 0.37]], y3 + 0.13);
    treeColumn(-6.4, 0.0, y3 - 0.1, 1.35, 0.8, 0.22);
    flight([-6.4, y3 + 0.1, 1.5], [-3.55, y2 + 0.12, 1.5], 0.66);
    box(0.72, 0.12, 0.72, -6.4, y3 + 0.06, 1.42, 'concrete', 'structure');

    // ==== PEDESTAL CILÍNDRICO + CRUZ + CRISTO ====
    const cx = -0.55, cz = 0.05;
    cylinder(0.6, 0.66, y3 + 2.7 - y2, cx, (y2 + y3 + 2.7) / 2, cz, 'pedestal', 'structure', 32);
    cylinder(0.66, 0.66, 0.12, cx, y3 + 2.74, cz, 'white', 'roof', 32);
    part(new THREE.TorusGeometry(0.47, 0.07, 8, 28), 'greenWall', [cx, y3 + 2.83, cz], 'site', [Math.PI / 2, 0, 0], true);
    for (let i = 0; i < 9; i++) tuft(cx + Math.cos(i * 0.7) * 0.46, y3 + 2.9, cz + Math.sin(i * 0.7) * 0.46, 0.22);

    const barY = y3 + 7.75, top = y3 + 8.85, baseC = y3 + 2.8;
    box(0.34, top - baseC, 0.3, cx, (top + baseC) / 2, cz, 'crossShaft', 'roof');
    box(3.55, 0.34, 0.3, cx, barY, cz, 'crossShaft', 'roof');

    // Cristo esculpido sobre la cara frontal (+Z)
    const f = cz + 0.3;
    const P = (x, y, z = 0) => [cx + x, barY + y, f + z];
    const ex = { edgeAngle: 30 };
    // Torso: perfil torneado de cadera a hombros (cintura recta, hombros anchos)
    const profile = [[0.001, -1.86], [0.2, -1.78], [0.215, -1.55], [0.2, -1.3], [0.22, -1.08], [0.265, -0.88], [0.31, -0.64], [0.345, -0.48], [0.27, -0.37], [0.1, -0.31], [0.001, -0.29]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    part(new THREE.LatheGeometry(profile, 24), 'cross', P(0, 0, -0.02), 'roof', null, false, ex).scale.set(1, 1, 0.62);
    // Pectorales planos, línea del esternón y abdomen
    for (const s of [-1, 1]) box(0.22, 0.13, 0.05, cx + s * 0.13, barY - 0.62, f + 0.165, 'cross', 'roof', [0, s * 0.25, s * 0.14], false, ex);
    box(0.018, 0.62, 0.03, cx, barY - 1.12, f + 0.125, 'crossShaft', 'roof', [0, 0, 0], false, ex);
    for (const s of [-1, 1]) {
      const sh = P(s * 0.33, -0.47), el = P(s * 0.94, -0.28, -0.03), wr = P(s * 1.5, -0.02, -0.08);
      ball(sh, 0.14, 'cross', 'roof');
      limb(sh, el, 0.135, 0.09, 'cross', 'roof');
      ball(el, 0.092, 'cross', 'roof');
      limb(el, wr, 0.098, 0.055, 'cross', 'roof');
      ball(P(s * 1.6, 0.0, -0.1), 0.1, 'cross', 'roof', [1.35, 0.85, 0.55]);
    }
    // Cuello, cabeza inclinada, corona, cabello hasta los hombros y barba
    limb(P(0, -0.37), P(0.08, -0.17, 0.04), 0.11, 0.09, 'cross', 'roof');
    ball(P(0.14, -0.02, 0.09), 0.17, 'cross', 'roof', [0.86, 1.12, 0.92]).rotation.z = -0.35;
    ball(P(0.12, 0.05, 0.0), 0.215, 'crossShaft', 'roof', [1.0, 1.08, 0.82]).rotation.z = -0.35;
    part(new THREE.TorusGeometry(0.165, 0.03, 6, 20), 'crossShaft', P(0.17, 0.09, 0.09), 'roof', [1.3, 0.25, -0.35], false, ex);
    limb(P(-0.03, 0.03, 0.02), P(-0.1, -0.44, 0.1), 0.11, 0.04, 'crossShaft', 'roof', 9);
    limb(P(0.3, -0.02, 0.02), P(0.34, -0.42, 0.1), 0.095, 0.035, 'crossShaft', 'roof', 9);
    limb(P(0.17, -0.11, 0.19), P(0.21, -0.36, 0.2), 0.105, 0.02, 'crossShaft', 'roof', 9);
    limb(P(0.155, -0.0, 0.24), P(0.17, -0.08, 0.265), 0.025, 0.035, 'cross', 'roof', 6);
    // Paño de pureza: banda ancha, nudo y caída lateral
    cylinder(0.245, 0.27, 0.44, cx, barY - 1.76, f - 0.02, 'crossShaft', 'roof', 24, [0, 0, 0.13], false, ex).scale.set(1, 1, 0.74);
    for (const [y, tilt] of [[-1.66, 0.3], [-1.82, 0.16]]) beam(P(-0.24, y + tilt * 0.2, 0.17), P(0.24, y - tilt * 0.3, 0.17), 0.055, 'cross', 'roof', 0.05);
    ball(P(-0.25, -1.62, 0.09), 0.11, 'crossShaft', 'roof');
    limb(P(-0.27, -1.66, 0.08), P(-0.46, -2.5, 0.08), 0.13, 0.025, 'crossShaft', 'roof', 7);
    limb(P(-0.24, -1.68, 0.11), P(-0.27, -2.2, 0.13), 0.1, 0.02, 'crossShaft', 'roof', 7);
    // Piernas flexionadas hacia un lado, pies cruzados
    for (const [hx, kx, kz, ax, ay, az] of [[-0.12, -0.2, 0.2, 0.0, -3.22, 0.08], [0.12, -0.01, 0.27, 0.06, -3.17, 0.16]]) {
      const hip = P(hx, -1.82), knee = P(kx, -2.52, kz), ankle = P(ax, ay, az);
      ball(hip, 0.135, 'cross', 'roof');
      limb(hip, knee, 0.15, 0.098, 'cross', 'roof');
      ball(knee, 0.102, 'cross', 'roof');
      limb(knee, ankle, 0.1, 0.06, 'cross', 'roof');
      ball([ankle[0], ankle[1] - 0.11, ankle[2] + 0.04], 0.085, 'cross', 'roof', [0.85, 1.8, 0.9]);
    }
    box(0.28, 0.07, 0.17, cx + 0.03, barY - 3.5, cz + 0.22, 'crossShaft', 'roof');

    // ==== PASARELA (nivel 2) Y TERRAZA LARGA DE CAFETERÍA VOLADA ====
    woodDeck(-4.6, 0.2, 0.35, 1.9, y2);
    woodDeck(0.2, 10.4, 0.35, 3.3, y2);
    rail([[-4.55, 0.4], [-4.55, 1.85], [-3.95, 1.85]], y2 + 0.13);
    rail([[-3.15, 1.85], [-2.85, 1.85]], y2 + 0.13);
    rail([[-1.95, 1.85], [0.2, 1.85], [0.2, 3.25], [10.35, 3.25], [10.35, 0.4], [3.6, 0.4]], y2 + 0.13);
    treeColumn(8.7, 1.85, y2 - 0.1, 1.45, 1.15, 0.25);
    treeColumn(4.9, 1.85, y2 - 0.1, 1.25, 1.1, 0.22);
    [[1.3, 2.35], [2.95, 1.35], [4.6, 2.35], [6.25, 1.35], [7.9, 2.35], [9.5, 1.35]].forEach(([x, z]) => addParasolTable(x, y2 + 0.14, z, 0.78));

    // ==== TERRAZA INFERIOR EN PUNTA ====
    const low = [[-1.7, 3.0], [2.7, 3.2], [3.9, 5.25], [1.1, 7.25], [-2.25, 5.05]];
    const prism = (depth, y, mat, layer) => {
      const shape = new THREE.Shape();
      low.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      part(geo, mat, [0, y, 0], layer);
    };
    prism(0.2, y1 - 0.1, 'concrete', 'structure');
    prism(0.04, y1 + 0.1, 'cerroDeck', 'roof');
    for (let z = 3.25; z < 7.1; z += 0.22) {
      const xs = [];
      low.forEach(([ax, az], i) => {
        const [bx, bz] = low[(i + 1) % low.length];
        if ((az - z) * (bz - z) < 0) xs.push(ax + (bx - ax) * (z - az) / (bz - az));
      });
      if (xs.length === 2) planks.push(matrix((xs[0] + xs[1]) / 2, y1 + 0.142, z).scale(new THREE.Vector3(Math.abs(xs[1] - xs[0]) - 0.08, 1, 1)));
    }
    rail([low[0], low[1], low[2], low[3], low[4], [-2.12, 4.82]], y1 + 0.12);
    rail([[-1.92, 3.85], low[0]], y1 + 0.12);
    treeColumn(0.9, 5.2, y1 - 0.08, 1.5, 1.15, 0.22);
    [[-0.55, 4.55], [1.75, 4.3], [0.75, 5.9], [2.55, 5.3]].forEach(([x, z]) => addParasolTable(x, y1 + 0.14, z, 0.68));

    // ==== ESCALERAS: montaña → terraza inferior → pasarela ====
    flight([-4.85, 0.3, 5.45], [-2.15, y1 + 0.12, 4.4], 0.95);
    flight([-2.3, y1 + 0.12, 3.75], [-2.4, y2 + 0.12, 1.95], 0.85);
    box(0.95, 0.12, 0.9, -2.15, y1 + 0.05, 4.1, 'concrete', 'structure');

    // ==== FIGURAS HUMANAS A ESCALA ====
    for (const [x, y, z, yaw, pose, shirt, pants] of [
      [-1.75, y3 + 0.16, -3.1, 0.3, 'admire', 'personLight', 'personDark'],
      [0.95, y3 + 0.16, -2.3, -0.5, 'stand', 'personWarm', 'personDark'],
      [-0.3, y3 + 0.16, -4.55, 0.0, 'walk', 'personDark', 'personLight'],
      [-3.6, y3 + 0.16, -2.1, 1.2, 'admire', 'personLight', 'personDark'],
      [2.8, y3 + 0.16, -2.6, -1.4, 'admire', 'personWarm', 'personDark'],
      [-7.5, y3 + 0.14, 0.55, 0.35, 'admire', 'personLight', 'personDark'],
      [-5.4, y3 + 0.14, -0.35, -0.8, 'walk', 'personDark', 'personWarm'],
      [2.15, y2 + 0.14, 2.75, -1.2, 'walk', 'personWarm', 'personDark'],
      [3.7, y2 + 0.14, 1.0, 0.4, 'stand', 'personLight', 'personDark'],
      [5.45, y2 + 0.14, 2.85, 0.2, 'admire', 'personDark', 'personLight'],
      [7.1, y2 + 0.14, 1.0, -0.7, 'walk', 'personLight', 'personDark'],
      [9.85, y2 + 0.14, 2.75, 0.1, 'admire', 'personWarm', 'personDark'],
      [-1.3, y1 + 0.14, 5.0, 0.25, 'stand', 'personLight', 'personDark'],
      [0.65, y1 + 0.14, 4.0, -0.4, 'walk', 'personWarm', 'personDark'],
      [1.65, y1 + 0.14, 6.3, 0.6, 'stand', 'personDark', 'personLight'],
      [-5.6, 0.3, 4.3, 2.0, 'walk', 'personLight', 'personDark']
    ]) addScalePerson(x, y, z, yaw, pose, 0.9, shirt, pants);

    // ==== SENDERO DE GRAVA CON BOLARDOS DE LUZ ====
    const trail = new THREE.CatmullRomCurve3([[-4.9, 5.55], [-6.1, 5.0], [-6.5, 3.6], [-5.6, 2.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const trail2 = new THREE.CatmullRomCurve3([[-4.9, 5.55], [-4.2, 6.3], [-4.1, 7.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    for (const curve of [trail, trail2]) {
      const pos = [], idx = [], n = 24;
      for (let i = 0; i <= n; i++) {
        const p = curve.getPoint(i / n), t = curve.getTangent(i / n);
        pos.push(p.x - t.z * 0.5, 0.292, p.z + t.x * 0.5, p.x + t.z * 0.5, 0.292, p.z - t.x * 0.5);
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      part(geo, 'gravel', [0, 0, 0], 'site');
    }
    for (const [x, z] of [[-6.95, 4.6], [-6.4, 2.6], [-4.9, 6.9], [-3.4, 6.4], [-5.2, 4.55]]) {
      cylinder(0.055, 0.065, 0.55, x, 0.55, z, 'timber', 'site', 8);
      cylinder(0.075, 0.075, 0.09, x, 0.86, z, 'ledWarm', 'site', 10);
    }

    // ==== VEGETACIÓN TROPICAL ====
    for (const [x, z, h, lean] of [
      [-7.2, 5.6, 2.6, 0.35], [-6.9, 4.0, 1.9, -0.2], [-3.3, 3.4, 2.5, 0.25], [-3.9, 3.0, 1.8, -0.3],
      [5.4, 5.0, 2.7, 0.3], [6.2, 4.2, 2.2, -0.25], [4.7, 6.1, 1.7, 0.2], [7.4, 4.9, 2.4, -0.35],
      [6.9, -3.6, 2.8, 0.3], [-6.8, -3.9, 2.6, -0.3]
    ]) palmTree(x, z, h, lean);
    for (const [x, z, s, v] of [
      [5.95, -4.95, 1.35, 1], [-5.8, -4.9, 1.4, 2], [-3.25, -5.55, 0.95, 0],
      [3.55, -5.6, 0.9, 2], [-7.1, -2.3, 1.15, 1]
    ]) plant(x, z, s, 0.29, v);
    const clear = (x, z) => {
      if (x > -5.3 && x < -1.6 && z > 3.9 && z < 7.4) return false; // escalera y sendero
      if (x > -7.1 && x < -4.9 && z > 2.0 && z < 5.6) return false; // ramal del sendero
      if (x > -5.3 && x < 3.8 && z > -5.6 && z < 0.6) return false; // basamento
      return !lobes.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 1.45);
    };
    for (let i = 0, n = 0; i < 900 && n < 260; i++) {
      const x = -7.8 + rand() * 15.6, z = -6.0 + rand() * 13.2;
      if (!clear(x, z)) continue;
      tuft(x, 0.36 + rand() * 0.12, z, 0.45 + rand() * 0.6);
      n++;
    }
    for (const [x, z, s, m, fl] of [
      [-3.0, 2.7, 0.82, 'plant2', true], [-2.9, 6.9, 0.72, 'plant3', false],
      [4.55, 5.85, 0.85, 'plant', false], [5.85, 3.85, 0.78, 'plant2', true]
    ]) bush(x, z, s, 0.29, m, fl);
    for (const [x, z, s] of [[-6.0, 6.3, 0.72], [4.15, 5.15, 0.68], [-5.9, -3.3, 0.82], [5.0, -3.25, 0.78]]) rock(x, z, s, 0.29);

    // Elementos repetidos en instancias (barrotes, tablas, agua y hojas)
    addInstancedPart(new THREE.BoxGeometry(0.024, 0.54, 0.024), bars, 'railWhite', 'glass', { castShadow: true });
    addInstancedPart(new THREE.BoxGeometry(1, 0.006, 0.014), planks, 'deckJoint', 'roof', { castShadow: false });
    addInstancedPart(new THREE.BoxGeometry(0.022, 1, 0.012), falls, 'white', 'glass', { castShadow: false });
    const clumpGeo = makeLeafClumpGeo(70, 0.62, 0.17, 29);
    ['mtLeaf1', 'mtLeaf2', 'mtLeaf3'].forEach((m, i) => addInstancedPart(clumpGeo.clone(), clumps[i], m, 'site', { isFoliage: true }));
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
