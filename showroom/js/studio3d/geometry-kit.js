/* Buen Sitio — piezas y geometrías compartidas por las maquetas */
(function (BS) {
  'use strict';
  // host: acceso a meshGroup, meshes y mats vigentes del visor
  BS.createGeometryKit = function (host) {
    const vec = a => new THREE.Vector3(...a);

    const cadLineColor = layer => (layer === 'structure' ? 0xf4771b : 0x4cb5e5);
    const cadMaterial = layer => new THREE.LineBasicMaterial({ color: cadLineColor(layer), transparent: true, opacity: layer === 'site' ? 0.45 : 0.92 });

    function mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function part(geometry, mat, pos, layer = 'structure', rotation = null, isFoliage = false, extra = null) {
      const obj = new THREE.Mesh(geometry, host.mats[mat]);
      obj.position.set(...pos);
      if (rotation) obj.rotation.set(...rotation);
      const isGlassLike = mat === 'glass' || mat === 'domeGlass' || mat === 'water' || mat === 'waterWall';
      obj.castShadow = !isGlassLike;
      obj.receiveShadow = mat !== 'glass' && mat !== 'domeGlass';
      host.meshGroup.add(obj);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, extra && extra.edgeAngle ? extra.edgeAngle : 24), cadMaterial(layer));
      obj.add(edges);
      edges.visible = false;
      host.meshes.push({
        obj, mat, layer, edges, original: host.mats[mat], isFoliage,
        isPerson: !!(extra && extra.isPerson),
        cadQuiet: !!(extra && extra.cadQuiet)
      });
      return obj;
    }

    function box(w, h, d, x, y, z, mat = 'concrete', layer = 'structure', rot = null, isFoliage = false, extra = null) {
      return part(new THREE.BoxGeometry(w, h, d), mat, [x, y, z], layer, rot, isFoliage, extra);
    }

    function cylinder(top, bottom, h, x, y, z, mat = 'concrete', layer = 'structure', rad = 24, rot = null, isFoliage = false, extra = null) {
      return part(new THREE.CylinderGeometry(top, bottom, h, rad), mat, [x, y, z], layer, rot, isFoliage, extra);
    }

    function addInstancedPart(geometry, matrices, matKey, layer = 'site', opts = null) {
      if (!matrices || !matrices.length) return null;
      const o = opts || {};
      const im = new THREE.InstancedMesh(geometry, host.mats[matKey], matrices.length);
      const tmpC = new THREE.Color();
      matrices.forEach((m, i) => {
        im.setMatrixAt(i, m);
        if (o.colors && o.colors.length) {
          tmpC.setHex(o.colors[i % o.colors.length]);
          im.setColorAt(i, tmpC);
        }
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      const isGlassLike = matKey === 'glass' || matKey === 'darkGlass' || matKey === 'domeGlass' || matKey === 'water' || matKey === 'waterWall' || matKey === 'curtain' || matKey === 'ledWarm' || matKey === 'carHeadlight' || matKey === 'carTaillight';
      im.castShadow = o.castShadow !== undefined ? !!o.castShadow : !isGlassLike;
      im.receiveShadow = o.receiveShadow !== undefined ? !!o.receiveShadow : !isGlassLike;
      host.meshGroup.add(im);

      let edges = null;
      if (o.buildCadEdges && !o.isFoliage && !o.nightOnly && !o.cadQuiet) {
        const eGeo = new THREE.EdgesGeometry(geometry, o.edgeAngle || 24);
        const eAttr = eGeo.attributes.position;
        const posArr = new Float32Array(matrices.length * eAttr.count * 3);
        const tmpV = new THREE.Vector3();
        let off = 0;
        for (let mIdx = 0; mIdx < matrices.length; mIdx++) {
          const mat4 = matrices[mIdx];
          for (let i = 0; i < eAttr.count; i++) {
            tmpV.fromBufferAttribute(eAttr, i).applyMatrix4(mat4);
            posArr[off++] = tmpV.x;
            posArr[off++] = tmpV.y;
            posArr[off++] = tmpV.z;
          }
        }
        eGeo.dispose();
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        edges = new THREE.LineSegments(mg, cadMaterial(layer));
        edges.visible = false;
        host.meshGroup.add(edges);
      }

      host.meshes.push({
        obj: im,
        mat: matKey,
        layer,
        edges,
        original: host.mats[matKey],
        isFoliage: !!o.isFoliage,
        isPerson: false,
        cadQuiet: !!o.cadQuiet,
        isInstanced: true,
        nightOnly: !!o.nightOnly,
        edgesInMeshGroup: true
      });
      return im;
    }

    // Multi-segment arched tropical palm frond geometry (8 refined segments, smooth graceful droop)
    function makeArchedPalmFrondGeo() {
      const segs = 8;
      const verts = [];
      const spine = (t) => [0, Math.sin(t * Math.PI * 0.72) * 0.28 - Math.pow(t, 2.15) * 0.92, t * 2.18];
      const halfW = (t) => {
        if (t <= 0.01) return 0.028;
        if (t >= 0.99) return 0.0;
        return Math.sin(Math.pow(t, 0.70) * Math.PI) * 0.22 + 0.012;
      };
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const p0 = spine(t0), p1 = spine(t1);
        const w0 = halfW(t0), w1 = halfW(t1);
        // Subtle V-fold downward from midrib
        const d0 = w0 * 0.34, d1 = w1 * 0.34;
        verts.push(p0[0], p0[1], p0[2],  p0[0] - w0, p0[1] - d0, p0[2],  p1[0], p1[1], p1[2]);
        verts.push(p0[0] - w0, p0[1] - d0, p0[2],  p1[0] - w1, p1[1] - d1, p1[2],  p1[0], p1[1], p1[2]);
        verts.push(p0[0], p0[1], p0[2],  p1[0], p1[1], p1[2],  p0[0] + w0, p0[1] - d0, p0[2]);
        verts.push(p0[0] + w0, p0[1] - d0, p0[2],  p1[0], p1[1], p1[2],  p1[0] + w1, p1[1] - d1, p1[2]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.computeVertexNormals();
      return g;
    }

    // ---- Architectural scale helpers: human figures (~1.70m proportional), V-columns, café parasols ----
    function addScalePerson(x, y, z, yawRad = 0, pose = 'stand', h = 1.0, shirtMat = 'personLight', pantsMat = 'personDark') {
      const ex = { isPerson: true, cadQuiet: true, edgeAngle: 35 };
      const c = Math.cos(yawRad), s = Math.sin(yawRad);
      const put = (geo, mat, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
        const wx = x + lx * c + lz * s;
        const wz = z - lx * s + lz * c;
        return part(geo, mat, [wx, y + ly * h, wz], 'site', [rx, yawRad + ry, rz], false, ex);
      };
      // Head
      put(new THREE.SphereGeometry(0.088 * h, 8, 6), 'personWarm', 0, pose === 'sit' ? 0.68 : 0.91, 0);
      if (pose === 'sit') {
        put(new THREE.CylinderGeometry(0.082 * h, 0.095 * h, 0.28 * h, 7), shirtMat, 0, 0.48, 0);
        put(new THREE.CylinderGeometry(0.055 * h, 0.05 * h, 0.22 * h, 6), pantsMat, -0.05 * h, 0.31, 0.09 * h, Math.PI / 2, 0, 0);
        put(new THREE.CylinderGeometry(0.055 * h, 0.05 * h, 0.22 * h, 6), pantsMat, 0.05 * h, 0.31, 0.09 * h, Math.PI / 2, 0, 0);
        put(new THREE.CylinderGeometry(0.042 * h, 0.036 * h, 0.26 * h, 6), pantsMat, -0.05 * h, 0.14, 0.19 * h);
        put(new THREE.CylinderGeometry(0.042 * h, 0.036 * h, 0.26 * h, 6), pantsMat, 0.05 * h, 0.14, 0.19 * h);
      } else {
        const legSpread = pose === 'walk' ? 0.08 * h : 0;
        const legTilt = pose === 'walk' ? 0.20 : 0;
        put(new THREE.CylinderGeometry(0.088 * h, 0.072 * h, 0.30 * h, 7), shirtMat, 0, 0.66, 0);
        put(new THREE.CylinderGeometry(0.045 * h, 0.036 * h, 0.44 * h, 6), pantsMat, -0.048 * h, 0.23, legSpread, -legTilt, 0, 0);
        put(new THREE.CylinderGeometry(0.045 * h, 0.036 * h, 0.44 * h, 6), pantsMat, 0.048 * h, 0.23, -legSpread, legTilt, 0, 0);
        if (pose === 'admire') {
          put(new THREE.CylinderGeometry(0.028 * h, 0.024 * h, 0.26 * h, 6), shirtMat, -0.10 * h, 0.68, 0.06 * h, -0.7, 0, 0.18);
          put(new THREE.CylinderGeometry(0.028 * h, 0.024 * h, 0.26 * h, 6), shirtMat, 0.10 * h, 0.68, 0.06 * h, -0.7, 0, -0.18);
        } else {
          put(new THREE.CylinderGeometry(0.028 * h, 0.024 * h, 0.27 * h, 6), shirtMat, -0.105 * h, 0.62, 0, pose === 'walk' ? 0.25 : 0, 0, 0.12);
          put(new THREE.CylinderGeometry(0.028 * h, 0.024 * h, 0.27 * h, 6), shirtMat, 0.105 * h, 0.62, 0, pose === 'walk' ? -0.25 : 0, 0, -0.12);
        }
      }
    }

    function addVColumn(basePos, topLeft, topRight, thick = 0.20, mat = 'concrete') {
      const b = vec(basePos);
      const midY = b.y + 0.52;
      cylinder(thick * 0.85, thick * 0.95, 0.62, b.x, b.y + 0.22, b.z, mat, 'structure', 10);
      beam([b.x, midY, b.z], topLeft, thick * 0.72, mat, 'structure');
      beam([b.x, midY, b.z], topRight, thick * 0.72, mat, 'structure');
    }

    function addParasolTable(x, y, z, scale = 1.0) {
      // Round café table
      cylinder(0.38 * scale, 0.38 * scale, 0.05 * scale, x, y + 0.44 * scale, z, 'cream', 'roof', 12);
      cylinder(0.04 * scale, 0.055 * scale, 0.42 * scale, x, y + 0.22 * scale, z, 'metal', 'structure', 8);
      // Center mast + taupe octagonal umbrella canopy
      cylinder(0.028 * scale, 0.032 * scale, 1.48 * scale, x, y + 0.74 * scale, z, 'metal', 'structure', 6);
      part(new THREE.ConeGeometry(0.95 * scale, 0.28 * scale, 8), 'umbrella', [x, y + 1.46 * scale, z], 'roof', null, false, { edgeAngle: 20 });
      // 3 compact chairs
      for (let i = 0; i < 3; i++) {
        const a = i * (Math.PI * 2 / 3) + 0.3;
        const cx = x + Math.sin(a) * 0.52 * scale, cz = z + Math.cos(a) * 0.52 * scale;
        box(0.24 * scale, 0.04 * scale, 0.24 * scale, cx, y + 0.26 * scale, cz, 'metal', 'roof', [0, a, 0]);
        box(0.24 * scale, 0.24 * scale, 0.04 * scale, cx + Math.sin(a) * 0.1 * scale, y + 0.38 * scale, cz + Math.cos(a) * 0.1 * scale, 'metal', 'roof', [0, a, 0]);
        cylinder(0.02 * scale, 0.02 * scale, 0.26 * scale, cx, y + 0.13 * scale, cz, 'metal', 'structure', 6);
      }
    }

    function beam(a, b, thick, mat = 'wood', layer = 'structure', depth = thick) {
      const av = vec(a), bv = vec(b), center = av.clone().add(bv).multiplyScalar(0.5), dir = bv.clone().sub(av);
      const ob = box(thick, dir.length(), depth, center.x, center.y, center.z, mat, layer);
      ob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return ob;
    }

    function sheet(points, mat, layer) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
      g.setIndex(points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
      g.computeVertexNormals();
      if (points.length === 4) g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      else g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      return part(g, mat, [0, 0, 0], layer);
    }

    // ---- Deterministic faceted organic foliage helper (no smooth spheres) ----
    function makeFacetedCrownGeo(radius, seed = 1) {
      const geo = new THREE.IcosahedronGeometry(radius, 1).toNonIndexed();
      const pos = geo.attributes.position;
      const hashMap = new Map();
      const hash3 = (x, y, z) => {
        const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
        if (hashMap.has(key)) return hashMap.get(key);
        const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 19.31) * 43758.5453;
        const frac = h - Math.floor(h);
        const val = 0.85 + frac * 0.30; // ±15% radial jitter shared across seam vertices
        hashMap.set(key, val);
        return val;
      };
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const j = hash3(vx, vy, vz);
        const baseWiden = vy < 0 ? 1.12 : 0.95;
        const asym = 1.0 + Math.sin(vx * 2.1 + seed) * 0.06;
        pos.setXYZ(i, vx * j * baseWiden * asym, vy * (0.90 + (j - 0.85) * 0.55), vz * j * baseWiden);
      }
      geo.computeVertexNormals();
      return geo;
    }

    // ---- Low-poly architectural landscaping helpers (ALL strictly inside layer 'site', CAD/BIM-clean) ----
    function plant(x, z, s = 1, y = 0.29, v = 0) {
      const c1 = v % 3 === 1 ? 'plant3' : v % 3 === 2 ? 'plant2' : 'plant';
      const c2 = v % 2 === 0 ? 'plant2' : 'plant4';
      const seed = Math.round((x * 7 + z * 13 + v * 5) * 10);
      cylinder(0.06 * s, 0.095 * s, 0.78 * s, x, y + 0.39 * s, z, 'bark', 'site', 6, [0, 0, ((seed % 5) - 2) * 0.03], true);
      const a = part(makeFacetedCrownGeo(0.45 * s, seed + 1), c1, [x, y + 1.02 * s, z], 'site', [0.08, v * 1.1, -0.06], true);
      a.scale.set(1.12, 1.05, 1.04);
      const b = part(makeFacetedCrownGeo(0.32 * s, seed + 2), c2, [x + 0.27 * s, y + 1.16 * s, z + 0.14 * s], 'site', [-0.1, v * 0.7, 0.12], true);
      b.scale.set(1.06, 0.86, 0.98);
      const c = part(makeFacetedCrownGeo(0.26 * s, seed + 3), 'plant3', [x - 0.24 * s, y + 0.94 * s, z - 0.16 * s], 'site', [0.12, v * 0.9, -0.08], true);
      c.scale.set(1.08, 0.82, 1.04);
      if (s >= 0.95) {
        const d = part(makeFacetedCrownGeo(0.22 * s, seed + 4), 'plant4', [x + 0.06 * s, y + 1.38 * s, z - 0.08 * s], 'site', [0.05, v * 1.5, 0.08], true);
        d.scale.set(0.98, 0.84, 0.94);
      }
    }

    function bush(x, z, s = 0.5, y = 0.29, mat = 'plant2', accent = false) {
      const seed = Math.round((x * 11 + z * 17) * 10);
      const g1 = part(makeFacetedCrownGeo(0.33 * s, seed + 1), mat, [x, y + 0.16 * s, z], 'site', [0.05, seed * 0.1, -0.05], true);
      g1.scale.set(1.28, 0.62, 1.15);
      const g2 = part(makeFacetedCrownGeo(0.24 * s, seed + 2), mat === 'plant3' ? 'plant' : 'plant4', [x + 0.21 * s, y + 0.13 * s, z + 0.11 * s], 'site', [-0.06, seed * 0.2, 0.04], true);
      g2.scale.set(1.12, 0.58, 1.06);
      if (accent) {
        part(makeFacetedCrownGeo(0.11 * s, seed + 3), 'flower', [x - 0.12 * s, y + 0.25 * s, z + 0.14 * s], 'site', null, true);
      }
    }

    function rock(x, z, s = 0.35, y = 0.29) {
      const r = part(new THREE.DodecahedronGeometry(0.34 * s, 0), 'rock', [x, y + 0.11 * s, z], 'site', [0.3, x * 0.9, 0.15], true);
      r.scale.set(1.35, 0.62, 1.05);
    }

    // Terreno inclinado de montaña del chalet: sube hacia el fondo y la derecha.
    // Lo usan los pilotes, la escalera, la vegetación cercana y el terreno de contexto.
    function chartaGround(x, z) {
      return -1.0 - Math.max(-22, Math.min(22, z)) * 0.17 + Math.max(-22, Math.min(22, x)) * 0.07;
    }

    // Racimo de hojas sueltas: follaje más natural que una bola facetada, y barato al instanciarlo
    function makeLeafClumpGeo(leaves, radius, leafSize, seed) {
      const rand = mulberry32(seed), pos = [];
      const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
      for (let i = 0; i < leaves; i++) {
        do { v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1); } while (v.lengthSq() > 1);
        v.multiplyScalar(radius);
        a.set(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).normalize().multiplyScalar(leafSize * (0.7 + rand() * 0.6));
        b.set(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).cross(a).normalize().multiplyScalar(leafSize * 0.42);
        // hoja en rombo: dos triángulos
        pos.push(v.x - a.x, v.y - a.y, v.z - a.z, v.x + b.x, v.y + b.y, v.z + b.z, v.x + a.x, v.y + a.y, v.z + a.z);
        pos.push(v.x - a.x, v.y - a.y, v.z - a.z, v.x + a.x, v.y + a.y, v.z + a.z, v.x - b.x, v.y - b.y, v.z - b.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      // normales hacia afuera y arriba: el racimo se ilumina como una copa, sin caras negras
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        v.y = Math.abs(v.y) * 0.6 + 0.55;
        v.normalize();
        n.setXYZ(i, v.x, v.y, v.z);
      }
      return g;
    }

    return {
      vec, cadLineColor,
      cadMaterial,
      mulberry32,
      part,
      box,
      cylinder,
      addInstancedPart,
      makeArchedPalmFrondGeo,
      addScalePerson,
      addVColumn,
      addParasolTable,
      beam,
      sheet,
      makeFacetedCrownGeo,
      plant,
      bush,
      rock,
      chartaGround,
      makeLeafClumpGeo
    };
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
