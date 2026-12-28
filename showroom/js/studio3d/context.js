/* Buen Sitio — entorno arquitectónico instanciado (3D, BIM y CAD) */
(function (BS) {
  'use strict';
  BS.createContext = function (host, kit) {
    const { mulberry32, makeArchedPalmFrondGeo, makeFacetedCrownGeo, chartaGround, makeLeafClumpGeo } = kit;
    let contextGroup = null, contextCadGroup = null, contextItems = [], contextCadItems = [];
    let contextInstanceCount = 0;

    function disposeContext() {
      if (contextGroup && host.scene) host.scene.remove(contextGroup);
      if (contextCadGroup && host.scene) host.scene.remove(contextCadGroup);
      contextItems.forEach(it => {
        try { it.mesh.geometry.dispose(); } catch (e) {}
        ['dayMat', 'nightMat', 'bimMat'].forEach(k => { try { if (it[k]) it[k].dispose(); } catch (e) {} });
      });
      contextCadItems.forEach(l => {
        try { l.geometry.dispose(); } catch (e) {}
        try { l.material.dispose(); } catch (e) {}
      });
      contextGroup = null;
      contextCadGroup = null;
      contextItems = [];
      contextCadItems = [];
      contextInstanceCount = 0;
    }

    function applyContextMode() {
      if (!contextGroup || !contextCadGroup) return;
      const showSite = !!host.layerStates.site;
      const isCad = host.mode === 'CAD';
      const isBim = host.mode === 'BIM';
      const is3dNight = host.isNight && host.mode === '3D';
      contextGroup.visible = showSite && !isCad;
      contextCadGroup.visible = showSite && isCad;
      if (isCad) {
        contextCadItems.forEach(l => {
          l.material.opacity = l.userData.baseOp || 0.08;
        });
        return;
      }
      contextItems.forEach(it => {
        if (isBim) {
          // Hide foliage and micro-props in BIM for clean volumetric massing read
          const showInBim = it.bimRole === 'terrain' || it.bimRole === 'mass';
          it.mesh.visible = showInBim;
          if (!showInBim) return;
          it.mesh.material = it.bimMat;
          it.mesh.castShadow = false;
          it.mesh.receiveShadow = false;
        } else {
          it.mesh.visible = true;
          it.mesh.material = is3dNight ? it.nightMat : it.dayMat;
          it.mesh.castShadow = !!it.castShadow;
          it.mesh.receiveShadow = !!it.receiveShadow;
        }
      });
    }

    function buildContext(key) {
      disposeContext();
      if (!host.renderer || !host.scene) return;

      contextGroup = new THREE.Group();
      contextCadGroup = new THREE.Group();
      const rand = mulberry32(key === 'cerro' ? 701 : (key === 'ruitoque' ? 802 : 903));
      const dummy = new THREE.Object3D();
      const tmpCol = new THREE.Color();

      const mkMat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.01, ...opts });
      const mkBim = (color, opacity = 0.11) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.02, transparent: true, opacity, depthWrite: false });
      const mkCadLine = (geo, pos, rot, op = 0.09, hex = 0x3b8fb8) => {
        const edges = new THREE.EdgesGeometry(geo, 30);
        const lm = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false });
        const seg = new THREE.LineSegments(edges, lm);
        seg.userData.baseOp = op;
        if (pos) seg.position.set(pos[0], pos[1], pos[2]);
        if (rot) seg.rotation.set(rot[0], rot[1], rot[2]);
        contextCadGroup.add(seg);
        contextCadItems.push(seg);
      };
      const addCtxMesh = (geo, pos, rot, dayMat, nightMat, bimMat, bimRole = 'prop', cast = false, recv = true, cadOp = 0) => {
        const mesh = new THREE.Mesh(geo, dayMat);
        if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
        if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
        mesh.castShadow = cast;
        mesh.receiveShadow = recv;
        contextGroup.add(mesh);
        contextItems.push({ mesh, dayMat, nightMat, bimMat, bimRole, castShadow: cast, receiveShadow: recv });
        if (cadOp > 0) mkCadLine(geo, pos, rot, cadOp);
        return mesh;
      };
      const addInst = (geo, matsList, dayMat, nightMat, bimMat, bimRole = 'prop', cast = true, recv = true, cadOp = 0, colorsHex = null) => {
        if (!matsList.length) return;
        const im = new THREE.InstancedMesh(geo, dayMat, matsList.length);
        matsList.forEach((m, i) => {
          im.setMatrixAt(i, m);
          if (colorsHex && colorsHex.length) {
            tmpCol.setHex(colorsHex[i % colorsHex.length]);
            im.setColorAt(i, tmpCol);
          }
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = cast;
        im.receiveShadow = recv;
        contextGroup.add(im);
        contextItems.push({ mesh: im, dayMat, nightMat, bimMat, bimRole, castShadow: cast, receiveShadow: recv });
        contextInstanceCount += matsList.length;
        if (cadOp > 0) {
          const eGeo = new THREE.EdgesGeometry(geo, 32);
          const posArr = [];
          const tmpV = new THREE.Vector3();
          const eAttr = eGeo.attributes.position;
          matsList.forEach(mat4 => {
            for (let i = 0; i < eAttr.count; i++) {
              tmpV.fromBufferAttribute(eAttr, i).applyMatrix4(mat4);
              posArr.push(tmpV.x, tmpV.y, tmpV.z);
            }
          });
          eGeo.dispose();
          const mg = new THREE.BufferGeometry();
          mg.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
          const lm = new THREE.LineBasicMaterial({ color: 0x3b8fb8, transparent: true, opacity: cadOp, depthWrite: false });
          const seg = new THREE.LineSegments(mg, lm);
          seg.userData.baseOp = cadOp;
          contextCadGroup.add(seg);
          contextCadItems.push(seg);
        }
      };

      const composeMat = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx, ry, rz);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        return dummy.matrix.clone();
      };

      const smoothstep = (a, b, x) => {
        const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
        return t * t * (3 - 2 * t);
      };

      // Continuous radial organic terrain (ZERO RingGeometry cutout gap, per-vertex colors!)
      function makeOrganicTerrain(outerR, segA, segR, heightFn, colorFn) {
        const cols = segA;
        const rows = segR + 1;
        const positions = new Float32Array(rows * cols * 3);
        const colors = new Float32Array(rows * cols * 3);
        const indices = [];
        const c = new THREE.Color();
        for (let ir = 0; ir < rows; ir++) {
          const t = ir / segR;
          const r = outerR * (t * t * 0.65 + t * 0.35);
          for (let ia = 0; ia < cols; ia++) {
            const ang = (ia / cols) * Math.PI * 2;
            const x = Math.cos(ang) * r;
            const z = Math.sin(ang) * r;
            const y = heightFn(x, z);
            const idx = (ir * cols + ia) * 3;
            positions[idx] = x;
            positions[idx + 1] = y;
            positions[idx + 2] = z;
            c.setHex(colorFn(x, z, r, y));
            colors[idx] = c.r;
            colors[idx + 1] = c.g;
            colors[idx + 2] = c.b;
          }
        }
        for (let ir = 0; ir < segR; ir++) {
          for (let ia = 0; ia < cols; ia++) {
            const nextA = (ia + 1) % cols;
            const a = ir * cols + ia;
            const b = ir * cols + nextA;
            const d = (ir + 1) * cols + ia;
            const e = (ir + 1) * cols + nextA;
            indices.push(a, b, e, a, e, d);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      }

      // Smooth continuous curved ribbon path/road hugging terrain height (ZERO BoxGeometry squares!)
      function makeCurvedRibbon(ctrlPts, width, yOffset, heightFn, segs = 36) {
        const curve = new THREE.CatmullRomCurve3(ctrlPts.map(p => new THREE.Vector3(p[0], 0, p[1])));
        const pts = curve.getPoints(segs);
        const positions = new Float32Array((segs + 1) * 2 * 3);
        const indices = [];
        for (let i = 0; i <= segs; i++) {
          const p = pts[i];
          const pPrev = pts[Math.max(0, i - 1)];
          const pNext = pts[Math.min(segs, i + 1)];
          const tx = pNext.x - pPrev.x, tz = pNext.z - pPrev.z;
          const len = Math.hypot(tx, tz) || 1;
          const nx = -tz / len, nz = tx / len;
          const lx = p.x + nx * width * 0.5, lz = p.z + nz * width * 0.5;
          const rx = p.x - nx * width * 0.5, rz = p.z - nz * width * 0.5;
          const base = i * 6;
          positions[base] = lx; positions[base + 1] = heightFn(lx, lz) + yOffset; positions[base + 2] = lz;
          positions[base + 3] = rx; positions[base + 4] = heightFn(rx, rz) + yOffset; positions[base + 5] = rz;
          if (i < segs) {
            const v0 = i * 2, v1 = v0 + 1, v2 = v0 + 2, v3 = v0 + 3;
            indices.push(v0, v2, v3, v0, v3, v1);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      }

      // Tapered curved palm frond blade (organic silhouette instead of blunt BoxGeometry!)
      function makePalmFrondGeo() {
        const g = new THREE.BufferGeometry();
        const verts = new Float32Array([
          0, 0, 0,        -0.08, 0.02, 0.35,   0.08, 0.02, 0.35,
          -0.08, 0.02, 0.35,  -0.14, -0.02, 0.78,  0.14, -0.02, 0.78,
          -0.08, 0.02, 0.35,   0.14, -0.02, 0.78,  0.08, 0.02, 0.35,
          -0.14, -0.02, 0.78,  0, -0.22, 1.28,     0.14, -0.02, 0.78
        ]);
        g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        g.computeVertexNormals();
        return g;
      }

      function addContourRings(radii, heightFn, op = 0.07) {
        const pts = [];
        const segs = 80;
        radii.forEach(r => {
          for (let i = 0; i < segs; i++) {
            const a1 = (i / segs) * Math.PI * 2;
            const a2 = ((i + 1) / segs) * Math.PI * 2;
            const x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
            const x2 = Math.cos(a2) * r, z2 = Math.sin(a2) * r;
            pts.push(x1, heightFn(x1, z1) + 0.05, z1, x2, heightFn(x2, z2) + 0.05, z2);
          }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const lm = new THREE.LineBasicMaterial({ color: 0x3b8fb8, transparent: true, opacity: op, depthWrite: false });
        const seg = new THREE.LineSegments(g, lm);
        seg.userData.baseOp = op;
        contextCadGroup.add(seg);
        contextCadItems.push(seg);
      }

      const padDist = (x, z, pw, pd, ox = 0, oz = 0) => Math.max(Math.abs(x - ox) - pw * 0.5, Math.abs(z - oz) - pd * 0.5);
      const blendHex = (hexA, hexB, t) => {
        const a = new THREE.Color(hexA), b = new THREE.Color(hexB);
        return a.lerp(b, Math.max(0, Math.min(1, t))).getHex();
      };

      const dayTrunk = mkMat(0x463424, { roughness: 0.95 });
      const nightTrunk = mkMat(0x201916, { roughness: 0.97 });
      const bimTerrain = mkBim(0x42525c, 0.11);
      const bimMass = mkBim(0x566873, 0.12);
      const bimFoliage = mkBim(0x4a5e54, 0.08);

      const dayRock = mkMat(0xffffff, { roughness: 0.96 });
      const nightRock = mkMat(0x5a687a, { roughness: 0.97 });
      const rockPalette = [0x4c4d49, 0x585751, 0x434440];

      const dayBollard = mkMat(0x2b3032, { roughness: 0.65 });
      const nightBollard = mkMat(0xffd292, { emissive: 0xffb860, emissiveIntensity: 0.78, roughness: 0.35 });

      const dayWin = mkMat(0x4d606c, { roughness: 0.38, metalness: 0.15 });
      const nightWin = mkMat(0xffcf90, { emissive: 0xffb35a, emissiveIntensity: 0.68, roughness: 0.25 });

      const dayTerrainMat = mkMat(0xffffff, { vertexColors: true, roughness: 0.97, metalness: 0.0 });
      const nightTerrainMat = mkMat(0x263244, { vertexColors: true, roughness: 0.98, metalness: 0.0 });

      // Generate organic grove cluster centers
      const makeClusters = (count, minR, maxR, padW, padD, ox, oz) => {
        const hubs = [];
        for (let i = 0; i < 60 && hubs.length < count; i++) {
          const a = rand() * Math.PI * 2, r = minR + rand() * (maxR - minR);
          const x = Math.cos(a) * r + ox, z = Math.sin(a) * r + oz;
          if (padDist(x, z, padW, padD, ox, oz) < 1.6) continue;
          if (x > 1.2 && z > 2.2 && r < 14.5) continue; // keep hero front-right sightline open
          hubs.push([x, z]);
        }
        return hubs;
      };

      if (key === 'charta') {
        // Ladera continua: la misma pendiente del chalet, ondulada solo lejos de la casa
        const hFn = (x, z) => {
          const blend = smoothstep(1.8, 7, Math.max(0, padDist(x, z, 9.6, 7.8, 0, 0.15)));
          const wave = Math.sin(x * 0.13) * 0.75 + Math.cos(z * 0.12) * 0.7 + Math.sin((x + z) * 0.08) * 0.45 - 0.7;
          return chartaGround(x, z) - 0.05 + wave * blend - Math.max(0, Math.hypot(x, z) - 30) * 0.045;
        };
        const cFn = (x, z, r) => {
          const n = 0.5 + 0.5 * Math.sin(x * 0.18 + Math.cos(z * 0.14) * 1.6);
          const inner = blendHex(0x16300c, 0x2b4a14, n);
          const mid = blendHex(0x11270c, 0x23401a, n * 0.85);
          const tMid = smoothstep(5.5, 16, r);
          const tEdge = smoothstep(26, 54, r);
          return blendHex(blendHex(inner, mid, tMid), 0x465c46, tEdge);
        };
        addCtxMesh(makeOrganicTerrain(56, 84, 24, hFn, cFn), [0, 0, 0], null, dayTerrainMat, nightTerrainMat, bimTerrain, 'terrain', false, true, 0);
        addContourRings([9.5, 14, 19.5, 26, 34, 43], hFn, 0.07);

        // Smooth curved rural earth/gravel mountain path (NO square slabs!)
        const trail = makeCurvedRibbon([[2.2, 4.1], [6.5, 6.2], [11.5, 9.2], [16.5, 11.4], [22.5, 14.8]], 1.45, 0.06, hFn, 36);
        addCtxMesh(trail, [0, 0, 0], null, mkMat(0x4b463d, { roughness: 0.96, side: THREE.DoubleSide }), mkMat(0x1c2026, { roughness: 0.97, side: THREE.DoubleSide }), bimTerrain, 'prop', false, true, 0.08);

        const bolMats = [];
        [[5.4, 6.1], [9.6, 8.6], [14.1, 10.6], [18.8, 12.9]].forEach(([bx, bz]) => bolMats.push(composeMat(bx, hFn(bx, bz) + 0.25, bz, 0.09, 0.42, 0.09)));
        addInst(new THREE.CylinderGeometry(0.6, 0.6, 1, 6), bolMats, dayBollard, nightBollard, bimFoliage, 'prop', false, false, 0);

        // Organic clustered 3-tier Andean mountain trees (NO rigid uniform cones!)
        const hubs = makeClusters(16, 8.2, 31, 9.6, 7.8, 0, 0.15);
        const trk = [], crown = [], shrubs = [], rocks = [];
        hubs.forEach(([hx, hz]) => {
          const n = 4 + Math.floor(rand() * 4);
          for (let j = 0; j < n && trk.length < 150; j++) {
            const ox = (rand() - 0.5) * 6.5, oz = (rand() - 0.5) * 6.5;
            const x = hx + ox, z = hz + oz;
            if (padDist(x, z, 9.6, 7.8, 0, 0.15) < 1.35) continue;
            if (x > 1 && z > 2 && Math.hypot(x, z) < 14.5) continue;
            const s = 0.65 + rand() * 1.15;
            const y = hFn(x, z);
            const lean = (rand() - 0.5) * 0.14;
            trk.push(composeMat(x, y + 1.15 * s, z, 0.065 * s, 2.35 * s, 0.065 * s, 0, rand() * 6.28, lean));
            // Copas planas y abiertas en capas, como el bosque de montaña del render
            [[0, 2.45, 0, 0.95], [0.6, 2.05, 0.2, 0.68], [-0.55, 1.85, -0.3, 0.72], [0.1, 3.0, -0.1, 0.62], [-0.2, 2.6, 0.55, 0.55]].forEach(([ax, ay, az, r]) => {
              crown.push(composeMat(x + (ax + (rand() - 0.5) * 0.3) * s, y + (ay + (rand() - 0.5) * 0.25) * s, z + az * s,
                r * s, r * s * 0.46, r * s * 0.95, (rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3));
            });
          }
          // Clustered undergrowth mounds around each grove
          for (let j = 0; j < 8 && shrubs.length < 130; j++) {
            const sx = hx + (rand() - 0.5) * 5.8, sz = hz + (rand() - 0.5) * 5.8;
            if (padDist(sx, sz, 9.6, 7.8, 0, 0.15) < 0.9) continue;
            const s = 0.45 + rand() * 0.58;
            shrubs.push(composeMat(sx, hFn(sx, sz) + 0.2 * s, sz, s * 1.25, s * 0.55, s * 1.1, rand() * 0.2, rand() * 6.28, rand() * 0.2));
          }
        });
        for (let i = 0; i < 32; i++) {
          const a = rand() * Math.PI * 2, r = 6.5 + rand() * 20;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (padDist(x, z, 9.6, 7.8, 0, 0.15) < 0.85) continue;
          const s = 0.35 + rand() * 0.6;
          rocks.push(composeMat(x, hFn(x, z) + 0.14 * s, z, s * 1.25, s * 0.52, s, rand() * 0.4, rand() * 6.28, rand() * 0.3));
        }
        const pinePalette = [0x12300a, 0x21470f, 0x0c240a, 0x36581a];
        addInst(new THREE.CylinderGeometry(0.55, 1, 1, 6), trk, dayTrunk, nightTrunk, bimFoliage, 'foliage', true, false, 0);
        addInst(makeLeafClumpGeo(130, 0.98, 0.2, 11), crown, mkMat(0xffffff, { roughness: 0.94, side: THREE.DoubleSide }), mkMat(0x4b5c58, { roughness: 0.96, side: THREE.DoubleSide }), bimFoliage, 'foliage', true, true, 0, pinePalette);
        addInst(makeLeafClumpGeo(80, 0.74, 0.17, 17), shrubs, mkMat(0xffffff, { roughness: 0.95, side: THREE.DoubleSide }), mkMat(0x465a52, { roughness: 0.97, side: THREE.DoubleSide }), bimFoliage, 'prop', false, true, 0, pinePalette);
        addInst(new THREE.DodecahedronGeometry(0.65, 0), rocks, dayRock, nightRock, bimFoliage, 'prop', false, true, 0, rockPalette);

        // 4 discreet low rural cabins seated on contour plinths (soft desaturated stucco on light studio sky)
        const cabPlinth = [], cabBodies = [], cabRoofs = [], cabWins = [];
        [[-15.5, -13.5, 0.4, 0.92], [16.5, -15, -0.5, 0.86], [-19.5, 7.5, 1.1, 0.82], [19, 12.5, -0.8, 0.85]].forEach(([x, z, ry, sc]) => {
          const y = hFn(x, z);
          cabPlinth.push(composeMat(x, y - 0.15, z, 3.8 * sc, 0.95, 2.9 * sc, 0, ry, 0));
          cabBodies.push(composeMat(x, y + 0.82 * sc, z, 3.0 * sc, 1.65 * sc, 2.2 * sc, 0, ry, 0));
          cabRoofs.push(composeMat(x, y + 2.08 * sc, z, 2.55 * sc, 1.15 * sc, 2.85 * sc, 0, ry + Math.PI / 4, 0));
          cabWins.push(composeMat(x + Math.sin(ry) * 1.12 * sc, y + 0.85 * sc, z + Math.cos(ry) * 1.12 * sc, 1.3 * sc, 0.72 * sc, 0.12 * sc, 0, ry, 0));
        });
        addInst(new THREE.BoxGeometry(1, 1, 1), cabPlinth, mkMat(0x8a8c88, { roughness: 0.96 }), mkMat(0x1b1d22, { roughness: 0.97 }), bimMass, 'mass', false, true, 0);
        addInst(new THREE.BoxGeometry(1, 1, 1), cabBodies, mkMat(0xa3a59f, { roughness: 0.93 }), mkMat(0x21242b, { roughness: 0.95 }), bimMass, 'mass', true, true, 0.09);
        addInst(new THREE.ConeGeometry(1, 1, 4), cabRoofs, mkMat(0x8f9491, { roughness: 0.93 }), mkMat(0x1f2228, { roughness: 0.95 }), bimMass, 'mass', true, true, 0.09);
        addInst(new THREE.BoxGeometry(1, 1, 1), cabWins, dayWin, nightWin, bimMass, 'prop', false, false, 0);

      } else if (key === 'ruitoque') {
        const hFn = (x, z) => {
          const d = Math.max(0, padDist(x, z, 16.4, 16.0, -0.1, 0.6));
          const blend = smoothstep(0.3, 4.8, d);
          const wave = Math.sin(x * 0.11) * 0.6 + Math.cos(z * 0.12) * 0.55 - z * 0.032;
          return -0.22 + wave * blend;
        };
        const cFn = (x, z, r) => {
          const n = 0.5 + 0.5 * Math.sin(x * 0.16 - z * 0.12);
          const inner = blendHex(0x1c3610, 0x2d4a16, n);
          const mid = blendHex(0x172e12, 0x2a4422, n * 0.8);
          const tMid = smoothstep(8.5, 19, r);
          const tEdge = smoothstep(28, 54, r);
          return blendHex(blendHex(inner, mid, tMid), 0x47603f, tEdge);
        };
        addCtxMesh(makeOrganicTerrain(58, 84, 24, hFn, cFn), [0, 0, 0], null, dayTerrainMat, nightTerrainMat, bimTerrain, 'terrain', false, true, 0);
        addContourRings([12.5, 17, 22.5, 29, 37, 45], hFn, 0.07);

        // Smooth curved estate road wings meeting the red herringbone street flush outside |x| > 8.1
        const roadL = makeCurvedRibbon([[-24, 6.2], [-15, 7.25], [-8.0, 7.35]], 2.22, 0.16, hFn, 18);
        const roadR = makeCurvedRibbon([[7.8, 7.35], [15, 7.2], [24, 6.1]], 2.22, 0.16, hFn, 18);
        const rDay = mkMat(0x523b34, { roughness: 0.94, side: THREE.DoubleSide });
        const rNight = mkMat(0x211918, { roughness: 0.96, side: THREE.DoubleSide });
        addCtxMesh(roadL, [0, 0, 0], null, rDay, rNight, bimTerrain, 'prop', false, true, 0.08);
        addCtxMesh(roadR, [0, 0, 0], null, rDay, rNight, bimTerrain, 'prop', false, true, 0.08);

        const bolMats = [];
        [[-14, 6.0], [-9.2, 6.2], [9.2, 6.1], [14.5, 5.9]].forEach(([bx, bz]) => bolMats.push(composeMat(bx, hFn(bx, bz) + 0.25, bz, 0.09, 0.42, 0.09)));
        addInst(new THREE.CylinderGeometry(0.6, 0.6, 1, 6), bolMats, dayBollard, nightBollard, bimFoliage, 'prop', false, false, 0);

        // 2 calm neighboring reflecting water mirrors
        const waterMats = [
          composeMat(-18.5, hFn(-18.5, 13.5) + 0.09, 13.5, 4.4, 0.1, 2.0, 0, 0.18, 0),
          composeMat(19.0, hFn(19.0, -14.5) + 0.09, -14.5, 4.6, 0.1, 2.1, 0, -0.25, 0)
        ];
        addInst(new THREE.BoxGeometry(1, 1, 1), waterMats,
          mkMat(0x1e6f80, { roughness: 0.18, metalness: 0.2 }),
          mkMat(0x1096ae, { emissive: 0x0e8ea6, emissiveIntensity: 0.55, roughness: 0.18 }),
          bimMass, 'prop', false, true, 0);

        // Organic curved-frond tropical palms grouped in natural clusters (reusing arched frond geometry)
        const hubs = makeClusters(12, 12.0, 31, 16.4, 16.0, -0.1, 0.6);
        const pTrk = [], pFronds = [], shrubs = [];
        hubs.forEach(([hx, hz]) => {
          const n = 3 + Math.floor(rand() * 2);
          for (let j = 0; j < n && pTrk.length < 48; j++) {
            const x = hx + (rand() - 0.5) * 5.8, z = hz + (rand() - 0.5) * 5.8;
            if (padDist(x, z, 16.4, 16.0, -0.1, 0.6) < 2.2) continue;
            if (x > -2.0 && x < 7.0 && z > 6.5 && z < 16.5) continue; // keep hero front sightline clear
            const s = 0.82 + rand() * 0.85;
            const y = hFn(x, z);
            const lean = (rand() - 0.5) * 0.24;
            pTrk.push(composeMat(x, y + 1.25 * s, z, 0.11 * s, 2.6 * s, 0.11 * s, 0, rand() * 0.4, -lean));
            const topX = x + Math.sin(lean) * 1.28 * s, topY = y + 2.52 * s;
            for (let f = 0; f < 10; f++) {
              const fa = (f * Math.PI * 2) / 10 + rand() * 0.28;
              pFronds.push(composeMat(topX, topY, z, s * 0.9, s * 0.9, s * (0.85 + rand() * 0.22), 0.08 + (f % 3 - 1) * 0.22, fa, 0));
            }
          }
          for (let j = 0; j < 5 && shrubs.length < 66; j++) {
            const sx = hx + (rand() - 0.5) * 5.6, sz = hz + (rand() - 0.5) * 5.6;
            if (padDist(sx, sz, 16.4, 16.0, -0.1, 0.6) < 1.2) continue;
            const s = 0.44 + rand() * 0.56;
            shrubs.push(composeMat(sx, hFn(sx, sz) + 0.2 * s, sz, s * 1.25, s * 0.58, s * 1.1, rand() * 0.2, rand() * 6.28, rand() * 0.2));
          }
        });
        const palmPalette = [0x224a26, 0x2e5e30, 0x3b6e3a];
        addInst(new THREE.CylinderGeometry(0.65, 1, 1, 7), pTrk, dayTrunk, nightTrunk, bimFoliage, 'foliage', true, false, 0);
        addInst(makeArchedPalmFrondGeo(), pFronds, mkMat(0xffffff, { roughness: 0.90, side: THREE.DoubleSide, flatShading: true }), mkMat(0x3a5248, { roughness: 0.94, side: THREE.DoubleSide, flatShading: true }), bimFoliage, 'foliage', true, true, 0, palmPalette);
        addInst(makeFacetedCrownGeo(0.68, 23), shrubs, mkMat(0xffffff, { roughness: 0.93, flatShading: true }), mkMat(0x42564e, { roughness: 0.96, flatShading: true }), bimFoliage, 'prop', false, true, 0, palmPalette);

        // 5 neighboring minimalist low-contrast flat-roof villas seated on contour plinths
        const vPlinth = [], vBody = [], vRoof = [], vWin = [];
        [[-20.5, -12.5, 0.15, 0.88], [19.5, -12.5, -0.25, 0.85], [-21.5, 13.5, 0.25, 0.82], [22.0, 12.5, -0.35, 0.82], [2, -23.5, 0.08, 0.90]].forEach(([x, z, ry, sc]) => {
          const y = hFn(x, z);
          vPlinth.push(composeMat(x, y - 0.15, z, 5.8 * sc, 0.9, 4.0 * sc, 0, ry, 0));
          vBody.push(composeMat(x, y + 0.92 * sc, z, 5.0 * sc, 1.85 * sc, 3.4 * sc, 0, ry, 0));
          vRoof.push(composeMat(x, y + 1.94 * sc, z, 5.4 * sc, 0.22 * sc, 3.7 * sc, 0, ry, 0));
          vWin.push(composeMat(x + Math.sin(ry) * 1.72 * sc, y + 0.92 * sc, z + Math.cos(ry) * 1.72 * sc, 3.0 * sc, 0.92 * sc, 0.12 * sc, 0, ry, 0));
        });
        addInst(new THREE.BoxGeometry(1, 1, 1), vPlinth, mkMat(0x888d8b, { roughness: 0.96 }), mkMat(0x1a1e25, { roughness: 0.97 }), bimMass, 'mass', false, true, 0);
        addInst(new THREE.BoxGeometry(1, 1, 1), vBody, mkMat(0x9aa09f, { roughness: 0.92 }), mkMat(0x21252d, { roughness: 0.95 }), bimMass, 'mass', true, true, 0.09);
        addInst(new THREE.BoxGeometry(1, 1, 1), vRoof, mkMat(0x83898a, { roughness: 0.90 }), mkMat(0x1a1f27, { roughness: 0.94 }), bimMass, 'mass', true, true, 0.09);
        addInst(new THREE.BoxGeometry(1, 1, 1), vWin, dayWin, nightWin, bimMass, 'prop', false, false, 0);

      } else if (key === 'cerro') {
        const hFn = (x, z) => {
          const d = Math.max(0, padDist(x, z, 16.0, 14.0, 0, 0.6));
          const blend = smoothstep(0.3, 6.8, d);
          const r = Math.hypot(x, z - 0.6);
          const drop = -Math.max(0, Math.min(3.4, d * 0.16));
          const ridge = r > 22 ? (Math.sin(Math.atan2(z, x) * 5.0 + 0.6) * ((r - 22) * 0.16) + Math.cos(x * 0.09) * 1.25) : 0;
          return 0.255 + (drop + ridge) * blend;
        };
        const cFn = (x, z, r) => {
          const n = 0.5 + 0.5 * Math.sin(x * 0.14 + Math.cos(z * 0.15) * 1.4);
          const inner = blendHex(0x1c3610, 0x2d4a16, n);
          const outer = blendHex(0x172e12, 0x2a4422, n * 0.7);
          const tMid = smoothstep(7, 19, r);
          const tEdge = smoothstep(26, 54, r);
          return blendHex(blendHex(inner, outer, tMid), 0x47603f, tEdge);
        };
        addCtxMesh(makeOrganicTerrain(58, 84, 24, hFn, cFn), [0, 0, 0], null, dayTerrainMat, nightTerrainMat, bimTerrain, 'terrain', false, true, 0);
        addContourRings([11.5, 16.5, 22, 28.5, 36, 44], hFn, 0.08);
        // Clean CAD approach stairs/entry lines matching Cerro front-left trail
        const walk = makeCurvedRibbon([[-4.1, 5.5], [-4.8, 9.2], [-5.2, 13.5], [-4.6, 18.2], [-3.8, 22.8]], 2.2, 0.08, hFn, 28);
        addCtxMesh(walk, [0, 0, 0], null, mkMat(0x5f5e58, { roughness: 0.94, side: THREE.DoubleSide }), mkMat(0x222730, { roughness: 0.96, side: THREE.DoubleSide }), bimTerrain, 'prop', false, true, 0.09);

        const bolMats = [];
        [[-5.3, 8.2], [-5.9, 12.0], [-5.6, 15.8], [-3.4, 8.2], [-4.0, 12.0], [-3.6, 15.8]].forEach(([bx, bz]) => {
          bolMats.push(composeMat(bx, hFn(bx, bz) + 0.25, bz, 0.09, 0.42, 0.09));
        });
        addInst(new THREE.CylinderGeometry(0.6, 0.6, 1, 6), bolMats, dayBollard, nightBollard, bimFoliage, 'prop', false, false, 0);

        // Clustered 2-tier organic Andean cloud-forest trees & shrubs
        const hubs = makeClusters(15, 11.2, 31, 16.0, 14.0, 0, 0.6);
        const trk = [], crown = [], shrubs = [];
        hubs.forEach(([hx, hz]) => {
          const n = 4 + Math.floor(rand() * 3);
          for (let j = 0; j < n && trk.length < 96; j++) {
            const x = hx + (rand() - 0.5) * 6.0, z = hz + (rand() - 0.5) * 6.0;
            if (padDist(x, z, 16.0, 14.0, 0, 0.6) < 1.35) continue;
            if (x > -6.5 && x < -2.2 && z > 5.2 && z < 23) continue;
            const s = 0.7 + rand() * 0.95;
            const y = hFn(x, z);
            trk.push(composeMat(x, y + 0.62 * s, z, 0.11 * s, 1.3 * s, 0.11 * s, 0, rand() * 6.28, (rand() - 0.5) * 0.12));
            crown.push(composeMat(x, y + 1.52 * s, z, 1.0 * s, 0.78 * s, 0.94 * s, rand() * 0.3, rand() * 6.28, rand() * 0.3));
            crown.push(composeMat(x + (rand() - 0.5) * 0.45 * s, y + 2.08 * s, z + (rand() - 0.5) * 0.45 * s, 0.68 * s, 0.62 * s, 0.65 * s, rand() * 0.3, rand() * 6.28, rand() * 0.3));
          }
          for (let j = 0; j < 5 && shrubs.length < 75; j++) {
            const sx = hx + (rand() - 0.5) * 5.6, sz = hz + (rand() - 0.5) * 5.6;
            if (padDist(sx, sz, 16.0, 14.0, 0, 0.6) < 0.85) continue;
            if (Math.abs(sx) < 2.6 && sz > 5.0 && sz < 22) continue;
            const s = 0.42 + rand() * 0.55;
            shrubs.push(composeMat(sx, hFn(sx, sz) + 0.2 * s, sz, s * 1.2, s * 0.55, s * 1.05, rand() * 0.2, rand() * 6.28, rand() * 0.2));
          }
        });
        // Corner transition clusters softening Cerro square pad edge (front stairs stay completely open)
        [[-6.9, 6.6], [6.9, 6.6], [-7.0, -6.0], [7.0, -6.0], [-7.1, 0.5], [7.1, 0.5], [-4.5, 6.8], [4.5, 6.8]].forEach(([cx, cz]) => {
          for (let j = 0; j < 3; j++) {
            const sx = cx + (rand() - 0.5) * 2.0, sz = cz + (rand() - 0.5) * 2.0;
            if (Math.abs(sx) < 2.6 && sz > 4.8) continue;
            const s = 0.55 + rand() * 0.55;
            shrubs.push(composeMat(sx, hFn(sx, sz) + 0.16 * s, sz, s * 1.35, s * 0.52, s * 1.15, rand() * 0.2, rand() * 6.28, rand() * 0.2));
          }
        });
        const andeanPalette = [0x1d3a14, 0x2c4e1c, 0x152c10, 0x3a5a24];
        addInst(new THREE.CylinderGeometry(0.6, 1, 1, 6), trk, dayTrunk, nightTrunk, bimFoliage, 'foliage', true, false, 0);
        addInst(makeFacetedCrownGeo(0.88, 31), crown, mkMat(0xffffff, { roughness: 0.94, flatShading: true }), mkMat(0x4b5c58, { roughness: 0.96, flatShading: true }), bimFoliage, 'foliage', true, true, 0, andeanPalette);
        addInst(makeFacetedCrownGeo(0.68, 37), shrubs, mkMat(0xffffff, { roughness: 0.95, flatShading: true }), mkMat(0x465a52, { roughness: 0.97, flatShading: true }), bimFoliage, 'prop', false, true, 0, andeanPalette);

        // Distant soft Manaure caserío silhouettes (low contrast, grounded in slope, ZERO ocean!)
        const tHouses = [], tWins = [];
        for (let i = 0; i < 34; i++) {
          const a = rand() * Math.PI * 2, r = 24 + rand() * 18;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          const y = hFn(x, z);
          const sw = 0.95 + rand() * 1.35, sh = 0.55 + rand() * 0.72, sd = 0.85 + rand() * 1.15;
          const ry = rand() * Math.PI;
          tHouses.push(composeMat(x, y + sh * 0.35, z, sw, sh, sd, 0, ry, 0));
          if (rand() > 0.35) tWins.push(composeMat(x, y + sh * 0.42, z, sw * 0.42, sh * 0.2, sd * 1.02, 0, ry, 0));
        }
        addInst(new THREE.BoxGeometry(1, 1, 1), tHouses, mkMat(0x989d9b, { roughness: 0.95 }), mkMat(0x1b2029, { roughness: 0.97 }), bimMass, 'mass', false, false, 0.08);
        addInst(new THREE.BoxGeometry(1, 1, 1), tWins, dayWin, nightWin, bimMass, 'prop', false, false, 0);
      }

      host.scene.add(contextGroup);
      host.scene.add(contextCadGroup);
      applyContextMode();
    }

    return {
      build: buildContext,
      applyMode: applyContextMode,
      dispose: disposeContext,
      get instances() { return contextInstanceCount; },
      get meshes() { return contextItems.length; }
    };
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
