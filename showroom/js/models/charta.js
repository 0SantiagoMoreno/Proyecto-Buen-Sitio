/* Buen Sitio — Chalet Charta: A-frame asimétrico sobre pilotes */
(function (BS) {
  'use strict';
  BS.models.charta = function (kit) {
    const { vec, mulberry32, part, box, cylinder, addInstancedPart, makeArchedPalmFrondGeo, beam, sheet, makeFacetedCrownGeo, rock, chartaGround, makeLeafClumpGeo, renderer, meshes } = kit;

    const rand = mulberry32(417);
    const UP = new THREE.Vector3(0, 1, 0);
    const G = chartaGround;
    const dummy = new THREE.Object3D();

    // Poste o rollizo redondo entre dos puntos
    const pole = (a, b, r, mat = 'timber', layer = 'structure') => {
      const av = vec(a), bv = vec(b), dir = bv.clone().sub(av), c = av.clone().add(bv).multiplyScalar(0.5);
      const ob = cylinder(r, r * 1.08, dir.length(), c.x, c.y, c.z, mat, layer, 10);
      ob.quaternion.setFromUnitVectors(UP, dir.normalize());
      return ob;
    };
    // Malla a partir de cuadriláteros [p0,p1,p2,p3] con UV en metros
    const quads = (list, mat, layer) => {
      const pos = [], uv = [], idx = [];
      list.forEach((q, n) => {
        const [a, b, c, d] = q.map(vec);
        const u = b.distanceTo(a) / 4, v = d.distanceTo(a) / 4, o = n * 4;
        q.forEach(p => pos.push(...p));
        uv.push(0, 0, u, 0, u, v, 0, v);
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return part(g, mat, [0, 0, 0], layer);
    };

    // Sin GPU no hay terreno de contexto: se dibuja una ladera propia
    if (!renderer) {
      quads([[[-5.5, G(-5.5, 5), 5], [5.5, G(5.5, 5), 5], [5.5, G(5.5, -4.5), -4.5], [-5.5, G(-5.5, -4.5), -4.5]]], 'terrain', 'site');
    }

    // ---- Pilotes altos e inclinados sobre dados de concreto; cruces en X atrás y a los costados ----
    const posts = {};
    [['fl', [-4.3, 3.05], [-3.45, 2.6]], ['fc', [-0.55, 3.2], [0.05, 2.6]], ['fr', [2.85, 2.95], [2.55, 2.4]],
      ['bl', [-4.0, -1.7], [-3.4, -1.35]], ['bc', [0, -1.75], [0, -1.35]], ['br', [3.05, -1.65], [2.6, -1.35]]].forEach(([k, bp, tp]) => {
      const g = G(bp[0], bp[1]);
      box(0.66, 0.5, 0.66, bp[0], g + 0.16, bp[1], 'concrete', 'site');
      posts[k] = { base: [bp[0], g + 0.4, bp[1]], top: [tp[0], 1.9, tp[1]] };
      pole(posts[k].base, posts[k].top, 0.14);
    });
    const at = (k, t) => posts[k].base.map((v, i) => v + (posts[k].top[i] - v) * t);
    [['bl', 'bc'], ['bc', 'br'], ['fl', 'bl'], ['fr', 'br']].forEach(([a, b]) => {
      pole(at(a, 0.15), at(b, 0.85), 0.04);
      pole(at(b, 0.15), at(a, 0.85), 0.04);
    });

    // ---- Plataformas: viga perimetral y tablas ----
    const platform = (x0, x1, z0, z1, y) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      box(x1 - x0, 0.2, z1 - z0, cx, y - 0.02, cz, 'timber', 'structure');
      for (let x = x0; x < x1 - 0.05; x += 0.24) {
        const w = Math.min(0.225, x1 - x);
        box(w, 0.06, z1 - z0 - 0.04, x + w / 2, y + 0.11, cz, 'deckWood', 'roof');
      }
    };
    platform(-4.15, 3.2, -1.9, 3.35, 2.0);
    platform(-2.98, 1.6, -1.7, 2.62, 4.12);
    const y1 = 2.14, y2 = 4.26;
    // Viguetas a la vista bajo el balcón superior
    for (let x = -2.85; x <= 1.45; x += 0.6) box(0.1, 0.16, 4.25, x, 3.92, 0.45, 'timber', 'structure');

    // Columnas en V entre los dos niveles
    [[-1.15, 2.4], [1.1, 2.4], [-2.6, -1.45], [0.95, -1.45]].forEach(([x, z]) => {
      cylinder(0.17, 0.17, 0.14, x, y1 + 0.05, z, 'darkMetal', 'structure', 10);
      pole([x, y1, z], [x - 0.68, 3.98, z], 0.115);
      pole([x, y1, z], [x + 0.68, 3.98, z], 0.115);
    });

    // ---- Baranda de barrotes verticales con pasamanos de madera, como en el render ----
    const railRun = (x1, z1, x2, z2, y) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.05) return;
      const at2 = t => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
      const nPost = Math.max(1, Math.round(len / 1.15));
      for (let j = 0; j <= nPost; j++) {
        const [x, z] = at2(j / nPost);
        box(0.085, 0.9, 0.085, x, y + 0.45, z, 'timber', 'structure');
      }
      const nBar = Math.max(2, Math.round(len / 0.155));
      for (let j = 1; j < nBar; j++) {
        const [x, z] = at2(j / nBar);
        box(0.026, 0.72, 0.026, x, y + 0.48, z, 'railBar', 'structure');
      }
      beam([x1, y + 0.9, z1], [x2, y + 0.9, z2], 0.12, 'timber', 'structure', 0.08);
      beam([x1, y + 0.13, z1], [x2, y + 0.13, z2], 0.05, 'timber', 'structure', 0.05);
    };
    railRun(-4.1, 3.3, 3.15, 3.3, y1);
    railRun(3.15, 3.3, 3.15, 1.85, y1);          // el resto del costado lo cierra la paja
    railRun(-4.1, -1.85, -4.1, 3.3, y1);
    railRun(-4.1, -1.85, -1.78, -1.85, y1);      // hueco atrás para la escalera
    railRun(-0.82, -1.85, 2.4, -1.85, y1);
    railRun(-2.93, 2.57, 1.45, 2.57, y2);
    railRun(-2.93, -1.65, -2.93, 2.57, y2);

    // ---- Escalera exterior trasera: baja del deck al jardín de la ladera ----
    const sx = -1.3, sz0 = -1.9, sz1 = -4.35, sy1 = G(sx, sz1) + 0.08;
    [-0.42, 0.42].forEach(dx => beam([sx + dx, y1 - 0.1, sz0], [sx + dx, sy1 - 0.02, sz1], 0.06, 'darkMetal', 'structure', 0.19));
    const nSteps = Math.ceil((y1 - sy1) / 0.22);
    for (let i = 1; i <= nSteps; i++) {
      const t = i / nSteps;
      box(0.82, 0.055, 0.27, sx, y1 + (sy1 - y1) * t + 0.03, sz0 + (sz1 - sz0) * t, 'deckWood', 'structure');
    }
    [-0.47, 0.47].forEach(dx => {
      beam([sx + dx, y1 + 0.88, sz0], [sx + dx, sy1 + 0.88, sz1], 0.035, 'darkMetal', 'structure');
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        box(0.03, 0.9, 0.03, sx + dx, y1 + (sy1 - y1) * t + 0.45, sz0 + (sz1 - sz0) * t, 'darkMetal', 'structure');
      }
    });
    for (let i = 0; i < 4; i++) box(0.72, 0.09, 0.4, sx - i * 0.14, G(sx, -4.75 - i * 0.5) + 0.04, -4.75 - i * 0.5, 'stone', 'site');

    // ---- Cubierta gruesa de paja a dos aguas: cumbrera alta y en proa ----
    const RX = -1.6, RY = 8.75, TH = 0.34, KL = 0.3, KR = 0.79;
    const leftX = y => RX - (RY - y) * KL, rightX = y => RX + (RY - y) * KR;
    const ZFE = 1.55, ZFR = 3.45, ZBE = -2.35, ZBR = -2.85;
    const straw = [];
    const slope = (e, tufts) => {
      const dx = RX - e[0], dy = RY - e[1], len = Math.hypot(dx, dy);
      let nx = -dy / len, ny = dx / len;
      if (ny < 0) { nx = -nx; ny = -ny; }
      const i0 = [e[0], e[1], ZBE], i1 = [e[0], e[1], ZFE], i2 = [RX, RY, ZFR], i3 = [RX, RY, ZBR];
      const out = p => [p[0] + nx * TH, p[1] + ny * TH, p[2]];
      const o0 = out(i0), o1 = out(i1), o2 = out(i2), o3 = out(i3);
      quads([[o0, o1, o2, o3], [i1, o1, o0, i0], [i1, i2, o2, o1], [i0, o0, o3, i3]], 'thatch', 'roof');
      quads([[i0, i3, i2, i1]], 'siding', 'roof');
      // Cabios bajo la paja, asomando por el alero; correas y tapas de frente y fondo
      const inw = (x, y, z) => [x - nx * 0.07, y - ny * 0.07, z];
      const zAt = (t, a, b) => a + (b - a) * t;
      for (let j = 0; j <= 8; j++) {
        const f = j / 8;
        const za = ZBE + (ZFE - ZBE) * f, zb = ZBR + (ZFR - ZBR) * f;
        beam(inw(e[0] - dx / len * 0.26, e[1] - dy / len * 0.26, za), inw(RX, RY, zb), 0.11, 'timber', 'structure');
      }
      [0.05, 0.37, 0.69].forEach(t => {
        const x = e[0] + dx * t - nx * 0.04, y = e[1] + dy * t - ny * 0.04;
        beam([x, y, zAt(t, ZBE, ZBR)], [x, y, zAt(t, ZFE, ZFR)], 0.09, 'timber', 'structure');
      });
      beam(inw(e[0], e[1], ZFE), inw(RX, RY, ZFR), 0.24, 'timber', 'structure', 0.1);
      beam(inw(e[0], e[1], ZBE), inw(RX, RY, ZBR), 0.18, 'timber', 'structure', 0.1);
      // Pajas sueltas: superficie, alero y cantos (dan textura y silueta orgánica)
      const down = new THREE.Vector3(-dx / len, -dy / len, 0);
      const addStraw = (x, y, z, s) => {
        dummy.position.set(x, y, z);
        dummy.quaternion.setFromUnitVectors(UP, down.clone().add(new THREE.Vector3((rand() - 0.5) * 0.3, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.55)).normalize());
        dummy.scale.set(1, s, 1);
        dummy.updateMatrix();
        straw.push(dummy.matrix.clone());
      };
      for (let k = 0; k < tufts; k++) {
        const t = rand(), f = rand();
        const z = zAt(t, ZBE, ZBR) + (zAt(t, ZFE, ZFR) - zAt(t, ZBE, ZBR)) * f;
        const lift = TH + 0.012 + rand() * 0.04;
        addStraw(e[0] + dx * t + nx * lift, e[1] + dy * t + ny * lift, z, 0.6 + rand() * 0.7);
      }
      for (let k = 0; k < 220; k++) {
        const f = k / 219, d = rand() * TH;
        addStraw(e[0] + nx * d - dx / len * 0.08, e[1] + ny * d - dy / len * 0.08, ZBE + (ZFE - ZBE) * f, 0.8 + rand() * 1.0);
      }
      [[ZFE, ZFR], [ZBE, ZBR]].forEach(([a, b]) => {
        for (let k = 0; k < 190; k++) {
          const t = rand(), d = 0.03 + rand() * TH;
          addStraw(e[0] + dx * t + nx * d, e[1] + dy * t + ny * d, a + (b - a) * t, 0.6 + rand() * 0.8);
        }
      });
    };
    slope([rightX(1.55), 1.55], 3400);          // faldón largo derecho, baja hasta la terraza
    slope([leftX(2.2), 2.2], 2100);             // faldón izquierdo, más empinado
    // Rollo de cumbrera
    const ridge = cylinder(0.22, 0.22, ZFR - ZBR, RX, RY + 0.28, (ZFR + ZBR) / 2, 'thatch', 'roof', 10);
    ridge.rotation.x = Math.PI / 2;
    addInstancedPart(new THREE.ConeGeometry(0.014, 0.36, 3), straw, 'thatchStraw', 'roof', { isFoliage: true, castShadow: false });

    // ---- Ventanal superior: triángulo de piso a techo con perfilería negra delgada ----
    const gz = 1.0, gy = y2;
    const gl = y => leftX(y) + 0.26, gr = y => rightX(y) - 0.3;
    const apexY = RY - 0.56 / (KL + KR), apexX = gl(apexY);
    sheet([[gl(gy), gy, gz], [gr(gy), gy, gz], [apexX, apexY, gz]], 'glass', 'glass');
    const mull = (a, b, t = 0.04) => beam(a, b, t, 'darkMetal', 'glass', 0.055);
    mull([gl(gy), gy, gz], [apexX, apexY, gz], 0.08);
    mull([apexX, apexY, gz], [gr(gy), gy, gz], 0.08);
    mull([gl(gy), gy, gz], [gr(gy), gy, gz], 0.08);
    for (let x = gl(gy) + 0.55; x < gr(gy) - 0.2; x += 0.55) {
      const top = x <= apexX ? RY - (RX - (x - 0.26)) / KL : RY - (x + 0.3 - RX) / KR;
      mull([x, gy, gz], [x, Math.min(apexY, top), gz]);
    }
    [5.35, 6.45].forEach(y => mull([gl(y), y, gz], [gr(y), y, gz]));

    // ---- Ventanal del nivel inferior, siguiendo la pendiente derecha ----
    const lz = -0.15, b0 = y1, b1 = 3.84, x0 = -2.95;
    const xr = y => rightX(y) - 0.32;
    sheet([[x0, b0, lz], [xr(b0), b0, lz], [xr(b1), b1, lz], [x0, b1, lz]], 'glass', 'glass');
    for (let x = x0; x <= xr(b0) - 0.2; x += 0.66) {
      const top = x <= xr(b1) ? b1 : RY - (x + 0.32 - RX) / KR;
      mull([x, b0, lz], [x, top, lz]);
    }
    mull([xr(b0), b0, lz], [xr(b1), b1, lz], 0.06);
    [b0, 3.2, b1].forEach(y => mull([x0, y, lz], [xr(y), y, lz]));

    // Muros de madera con el paso de la escalera, puerta del baño y hastial trasero
    box(1.15, 1.72, 0.12, -2.45, 3.0, -1.5, 'warmWall', 'roof');
    box(2.15, 1.72, 0.12, 0.3, 3.0, -1.5, 'warmWall', 'roof');
    box(1.1, 0.22, 0.12, -1.3, 3.75, -1.5, 'timber', 'structure');
    box(0.72, 1.45, 0.04, 0.6, 2.87, -1.42, 'timber', 'roof');
    sheet([[gl(gy), gy, -2.1], [gr(gy), gy, -2.1], [apexX, apexY, -2.1]], 'warmWall', 'roof');
    sheet([[gr(gy), gy, -2.12], [gl(gy), gy, -2.12], [apexX, apexY, -2.12]], 'siding', 'roof');   // cara exterior

    // ---- Cubo de madera oscura con ventana redonda ----
    box(3.0, 2.1, 1.35, 1.8, 5.25, -1.2, 'siding', 'roof');
    box(3.14, 0.12, 1.5, 1.8, 6.36, -1.2, 'timber', 'roof');
    box(3.1, 0.1, 1.46, 1.8, 4.18, -1.2, 'timber', 'roof');
    for (let y = 4.34; y <= 6.22; y += 0.16) box(3.03, 0.02, 1.38, 1.8, y, -1.2, 'timber', 'roof', null, false, { cadQuiet: true });
    part(new THREE.TorusGeometry(0.38, 0.075, 10, 36), 'timber', [2.65, 5.3, -0.5], 'structure');
    part(new THREE.CircleGeometry(0.34, 36), 'window', [2.65, 5.3, -0.49], 'glass');

    // ---- Interior visible tras el vidrio: cama baja, mesitas con lámparas cálidas ----
    const lamp = (x, y, z) => {
      cylinder(0.025, 0.05, 0.2, x, y + 0.1, z, 'darkMetal', 'structure', 8);
      cylinder(0.09, 0.14, 0.18, x, y + 0.28, z, 'ledWarm', 'structure', 12);
    };
    box(1.55, 0.2, 1.7, -1.15, 4.36, -0.15, 'timber', 'structure');
    box(1.42, 0.17, 1.57, -1.15, 4.54, -0.12, 'towel', 'structure');
    box(1.44, 0.05, 0.85, -1.15, 4.64, 0.22, 'cushion', 'structure');
    box(1.55, 0.6, 0.1, -1.15, 4.6, -1.02, 'timber', 'structure');
    [-1.52, -0.78].forEach(x => box(0.52, 0.13, 0.32, x, 4.69, -0.72, 'cushion', 'structure'));
    [-2.18, -0.12].forEach(x => { box(0.38, 0.34, 0.38, x, 4.43, -0.65, 'timber', 'structure'); lamp(x, 4.6, -0.65); });

    // Sala-comedor con lámpara colgante y sofá
    box(1.0, 0.07, 0.7, 0.35, 2.7, -0.55, 'timber', 'structure');
    box(0.09, 0.52, 0.09, 0.35, 2.41, -0.55, 'darkMetal', 'structure');
    [[-0.35, -0.55], [1.05, -0.55]].forEach(([x, z]) => box(0.34, 0.36, 0.34, x, 2.33, z, 'cushion', 'structure'));
    box(0.02, 0.56, 0.02, 0.35, 3.56, -0.4, 'darkMetal', 'structure');
    cylinder(0.11, 0.36, 0.28, 0.35, 3.17, -0.4, 'ledWarm', 'structure', 16);
    box(1.05, 0.3, 0.6, -2.4, 2.32, -0.85, 'cushion', 'structure');
    box(1.05, 0.42, 0.14, -2.4, 2.64, -1.12, 'cushion', 'structure');

    // ---- Luces bajo aleros y balcón (visibles encendidas en modo Noche) ----
    box(4.3, 0.025, 0.04, -0.66, 3.88, 2.55, 'ledWarm', 'roof');
    box(7.1, 0.025, 0.04, -0.48, 1.85, 3.32, 'ledWarm', 'roof');
    const frontZ = (y, e) => ZFE + (ZFR - ZFE) * (y - e) / (RY - e) - 0.1;
    beam([rightX(2.1) - 0.14, 2.1, frontZ(2.1, 1.55)], [RX, RY - 0.3, ZFR - 0.15], 0.035, 'ledWarm', 'roof');
    beam([leftX(4.5) + 0.14, 4.5, frontZ(4.5, 2.2)], [RX, RY - 0.3, ZFR - 0.15], 0.035, 'ledWarm', 'roof');

    // ---- Jacuzzi empotrado al costado izquierdo, con dos pufs ----
    const jx = -2.75, jz = 2.3;
    box(1.55, 0.55, 1.35, jx, 1.62, jz, 'siding', 'structure');
    [[jx, jz - 0.66, 1.62, 0.13], [jx, jz + 0.66, 1.62, 0.13], [jx - 0.75, jz, 0.13, 1.2], [jx + 0.75, jz, 0.13, 1.2]].forEach(([x, z, w, d]) => box(w, 0.16, d, x, 2.22, z, 'jacuzziRim', 'site'));
    box(1.37, 0.05, 1.19, jx, 2.2, jz, 'water', 'site');
    [[-0.35, 2.75, 'puffA'], [-0.3, 1.45, 'puffB']].forEach(([x, z, m]) => {
      const low = part(new THREE.SphereGeometry(0.4, 16, 12), m, [x, 2.32, z], 'site');
      low.scale.set(1, 0.55, 1);
      const top = part(new THREE.SphereGeometry(0.25, 14, 10), 'cushion', [x - 0.05, 2.51, z - 0.07], 'site');
      top.scale.set(1, 0.6, 1);
    });
    // Hamaca colgante al fondo de la terraza
    const hx = i => -2.9 + i * 0.23, hy = i => 2.72 + Math.pow((i - 4) / 4, 2) * 0.5;
    for (let i = 0; i < 8; i++) beam([hx(i), hy(i), 0.3], [hx(i + 1), hy(i + 1), 0.3], 0.04, 'cushion', 'site', 0.55);
    beam([hx(0), hy(0), 0.3], [-2.93, 3.9, 0.3], 0.018, 'darkMetal', 'site');
    beam([hx(8), hy(8), 0.3], [-1.1, 3.9, 0.3], 0.018, 'darkMetal', 'site');
    // Jardinera con flores en el frente de la terraza, como en el render
    box(1.3, 0.24, 0.34, 1.9, 2.26, 2.98, 'siding', 'roof');

    // ---- Vegetación de montaña sobre la ladera ----
    const greens = ['mtLeaf1', 'mtLeaf2', 'mtLeaf3'];
    const clumps = [[], [], []];
    const crowns = new Set();   // copas de árbol: sin GPU se dibujan todas
    const addClump = (k, x, y, z, sx, sy, sz) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set((rand() - 0.5) * 0.4, rand() * 6.28, (rand() - 0.5) * 0.4);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      clumps[k % 3].push(dummy.matrix.clone());
    };
    // Zonas que deben quedar libres: escalera trasera
    const blocked = (x, z) => x > -2.2 && x < -0.4 && z < -1.9;
    // Matorral denso: arbustos de hojas en toda la ladera cercana
    // Densidad y tamaño bajan hacia afuera para que el matorral no termine en un borde
    const edge = (x, z) => Math.hypot((x + 0.3) / 7.6, (z - 0.7) / 6.4);
    const fade = r => Math.max(0, Math.min(1, (r - 0.5) / 0.65));
    for (let k = 0; k < 620; k++) {
      const x = -9 + rand() * 18, z = -7 + rand() * 15.5;
      const out = fade(edge(x, z));
      if (blocked(x, z) || rand() < out) continue;
      const near = Math.abs(x + 0.5) < 3.6 && z > -1.5 && z < 2.8;
      const s = ((near ? 0.3 : 0.45) + rand() * (near ? 0.25 : 0.55)) * (1 - 0.55 * out);
      const tone = Math.floor(rand() * 3);
      addClump(tone, x, G(x, z) + 0.17 * s, z, s, s * 0.72, s);
      if (rand() > 0.55) addClump(tone + 1, x + (rand() - 0.5) * 0.45, G(x, z) + 0.34 * s, z + (rand() - 0.5) * 0.45, s * 0.65, s * 0.55, s * 0.65);
      if (k % 23 === 0) {
        for (let f = 0; f < 8; f++) part(makeFacetedCrownGeo(0.055, k + f), 'bloom', [x + (rand() - 0.5) * 0.5, G(x, z) + 0.34 * s + rand() * 0.12, z + (rand() - 0.5) * 0.4], 'site', null, true);
      }
    }
    // Flores de la jardinera
    for (let i = 0; i < 9; i++) {
      addClump(i, 1.35 + i * 0.14, 2.46 + rand() * 0.06, 2.98, 0.34, 0.3, 0.34);
      part(makeFacetedCrownGeo(0.05, i), 'bloom', [1.35 + i * 0.14, 2.6 + rand() * 0.07, 3.02], 'site', null, true);
    }
    // Árbol de montaña: tronco delgado, ramas y copas de hojas
    const tree = (x, z, s) => {
      const y = G(x, z), top = [x + 0.14 * s, y + 3.6 * s, z];
      pole([x, y, z], top, 0.085 * s, 'mtBark', 'site');
      meshes[meshes.length - 1].isFoliage = true;
      [[0, 3.9, 0, 1.25], [0.75, 3.3, 0.25, 0.95], [-0.7, 3.05, -0.2, 1.0], [0.15, 2.65, 0.65, 0.8], [-0.3, 4.45, 0.15, 0.85], [0.45, 4.25, -0.35, 0.8]].forEach(([ax, ay, az, r], i) => {
        if (i < 4) beam([x + 0.1 * s, y + (ay - 0.8) * s, z], [x + ax * s, y + ay * s, z + az * s], 0.05 * s, 'mtBark', 'site');
        if (i < 4) meshes[meshes.length - 1].isFoliage = true;
        addClump(i, x + ax * s, y + ay * s, z + az * s, r * s, r * s * 0.6, r * s);
        crowns.add(clumps[i % 3][clumps[i % 3].length - 1]);
      });
    };
    [[-6.3, -2.6, 1.25], [-3.9, -4.8, 1.05], [1.3, -5.0, 1.4], [5.2, -3.8, 1.2], [6.2, -0.9, 1.0]].forEach(([x, z, s]) => tree(x, z, s));
    // Platanillos: tallo y hojas anchas arqueadas
    const leaf = makeArchedPalmFrondGeo();
    const fronds = [[], [], []];
    const banana = (x, z, s) => {
      const y = G(x, z), h = 1.7 * s;
      if (renderer) cylinder(0.06 * s, 0.1 * s, h, x, y + h / 2, z, 'mtLeaf2', 'site', 8, null, true);   // sin GPU no hay hojas: tampoco tallo
      for (let i = 0; i < 9; i++) {
        dummy.position.set(x, y + h - (i % 3) * 0.12 * s, z);
        dummy.rotation.set(-0.35 - (i % 3) * 0.22, i * 0.7 + x, 0, 'YXZ');
        dummy.scale.set(s * 1.6, s * 0.8, s * 0.62);
        dummy.updateMatrix();
        fronds[i % 3].push(dummy.matrix.clone());
      }
    };
    [[4.3, 2.9, 1.45], [5.0, 0.6, 1.2], [-5.2, -1.2, 1.25], [4.2, -2.9, 1.35]].forEach(([x, z, s]) => banana(x, z, s));
    greens.forEach((m, i) => addInstancedPart(leaf.clone(), fronds[i], m, 'site', { isFoliage: true }));
    leaf.dispose();
    const clumpGeo = makeLeafClumpGeo(90, 0.62, 0.15, 71);
    greens.forEach((m, i) => addInstancedPart(clumpGeo.clone(), clumps[i], m, 'site', { isFoliage: true }));
    // Sin GPU las instancias no se dibujan: unas copas simples para que no quede pelado
    if (!renderer) clumps.forEach((list, k) => list.forEach((m, i) => {
      if (!crowns.has(m) && i % 7) return;
      const c = part(makeFacetedCrownGeo(0.45, i), greens[k], [0, 0, 0], 'site', null, true);
      m.decompose(c.position, c.quaternion, c.scale);
    }));
    clumpGeo.dispose();
    // Matas de pasto alto
    const grass = [];
    for (let k = 0; k < 520; k++) {
      const x = -9 + rand() * 18, z = -7 + rand() * 15.5;
      if (blocked(x, z) || rand() < fade(edge(x, z))) continue;
      for (let i = 0; i < 8; i++) {
        dummy.position.set(x + (rand() - 0.5) * 0.16, G(x, z) + 0.15, z + (rand() - 0.5) * 0.16);
        dummy.rotation.set((rand() - 0.5) * 1.2, rand() * 6.28, (rand() - 0.5) * 1.2);
        dummy.scale.set(1, 0.6 + rand() * 1.1, 1);
        dummy.updateMatrix();
        grass.push(dummy.matrix.clone());
      }
    }
    addInstancedPart(new THREE.ConeGeometry(0.018, 0.46, 3), grass, 'mtLeaf2', 'site', { isFoliage: true, castShadow: false });
    [[-3.0, 4.3, 0.95], [1.8, 4.6, 0.8], [3.8, 1.2, 1.0], [-5.0, -2.4, 1.05], [0.9, -3.0, 0.82]].forEach(([x, z, s]) => rock(x, z, s, G(x, z)));
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
