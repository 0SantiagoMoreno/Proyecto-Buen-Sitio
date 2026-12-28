/* Buen Sitio — texturas procedurales y materiales PBR */
(function (BS) {
  'use strict';
  BS.createMaterials = function (renderer) {
    const pbr = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...extra });

    function makeTexture(kind) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const x = c.getContext('2d');
      let seed = 113;
      const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

      if (kind === 'wood') {
        x.fillStyle = '#b28a5f';
        x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 1800; i++) {
          const y = rand() * 256, w = 20 + rand() * 190;
          x.strokeStyle = 'rgba(' + Math.floor(88 + rand() * 80) + ',' + Math.floor(52 + rand() * 60) + ',25,' + (rand() * 0.18) + ')';
          x.beginPath();
          x.moveTo(rand() * 256, y);
          x.lineTo(rand() * 256 + w, y + rand() * 2);
          x.stroke();
        }
        for (let y = 0; y < 256; y += 42) {
          x.fillStyle = '#856039';
          x.fillRect(0, y, 256, 1);
        }
      } else if (kind === 'thatch') {
        c.width = c.height = 512;
        x.fillStyle = '#8f6c3c';
        x.fillRect(0, 0, 512, 512);
        const tones = ['#dcba7a', '#c49c57', '#a98046', '#86632f', '#cfab68', '#6d4f28', '#e8cd92', '#b58d4f'];
        for (let i = 0; i < 17000; i++) {
          const a = rand() * 512, b = rand() * 512, len = 16 + rand() * 46, dx = rand() * 9 - 4.5;
          x.strokeStyle = tones[Math.floor(rand() * tones.length)];
          x.lineWidth = 0.6 + rand() * 1.6;
          [-512, 0].forEach(o => { x.beginPath(); x.moveTo(a, b + o); x.quadraticCurveTo(a + dx * 0.2, b + o + len * 0.5, a + dx, b + o + len); x.stroke(); });
        }
        // Sombra bajo cada hilada de palma
        for (let y = 0; y < 512; y += 85) {
          for (let a = 0; a < 512; a += 5) {
            const h = 6 + rand() * 16, top = y + rand() * 14;
            x.fillStyle = 'rgba(52,34,14,' + (0.2 + rand() * 0.3) + ')';
            x.fillRect(a, top, 5, h);
            x.fillStyle = 'rgba(240,214,150,' + (0.1 + rand() * 0.2) + ')';
            x.fillRect(a, top - 4, 3, 4);
          }
        }
      } else if (kind === 'stone') {
        x.fillStyle = '#aaa69c';
        x.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 29) {
          for (let a = 0; a < 256; a += 42) {
            x.fillStyle = 'rgb(' + [0, 1, 2].map((_, i) => Math.floor(132 + rand() * 31 - i * 5)).join(',') + ')';
            x.fillRect(a + (y % 2) * 20, y, 40, 27);
          }
        }
      } else if (kind === 'grass') {
        x.fillStyle = '#6f7d58';
        x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5000; i++) {
          x.fillStyle = 'rgba(' + Math.floor(62 + rand() * 56) + ',' + Math.floor(82 + rand() * 52) + ',' + Math.floor(50 + rand() * 34) + ',.32)';
          x.fillRect(rand() * 256, rand() * 256, 1 + rand() * 4, 1 + rand() * 3);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
      return t;
    }

    // High-res procedural PBR texture sets (512x512 albedo + bumpMap + roughnessMap) for Ruitoque
    function makePBRTextureSet(kind, repX = 2, repY = 2) {
      const S = 512;
      const mkCanvas = () => {
        const c = document.createElement('canvas');
        c.width = c.height = S;
        return c;
      };
      const cA = mkCanvas(), cB = mkCanvas(), cR = mkCanvas();
      const xa = cA.getContext('2d'), xb = cB.getContext('2d'), xr = cR.getContext('2d');
      let seed = kind === 'lajaStone' ? 401 : (kind === 'teakDeck' ? 502 : (kind === 'rusticPave' ? 603 : 704));
      const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

      if (kind === 'lajaStone') {
        xa.fillStyle = '#33302b'; xa.fillRect(0, 0, S, S);
        xb.fillStyle = '#181818'; xb.fillRect(0, 0, S, S);
        xr.fillStyle = '#e8e8e8'; xr.fillRect(0, 0, S, S);
        let y = 0;
        let row = 0;
        while (y < S) {
          const h = 14 + Math.floor(rand() * 20);
          let x = -(row % 2) * 32;
          while (x < S) {
            const w = 44 + Math.floor(rand() * 68);
            const warm = rand() > 0.55;
            const base = 92 + Math.floor(rand() * 58);
            const r = Math.min(255, base + (warm ? 16 : 2));
            const g = Math.min(255, base + (warm ? 7 : 0));
            const b = Math.min(255, base - (warm ? 8 : 2));
            const bh = 110 + Math.floor(rand() * 135);
            const rv = 155 + Math.floor(rand() * 75);
            xa.fillStyle = `rgb(${r},${g},${b})`;
            xa.fillRect(x + 2, y + 2, w - 3, h - 3);
            xb.fillStyle = `rgb(${bh},${bh},${bh})`;
            xb.fillRect(x + 2, y + 2, w - 3, h - 3);
            xr.fillStyle = `rgb(${rv},${rv},${rv})`;
            xr.fillRect(x + 2, y + 2, w - 3, h - 3);
            // subtle mineral horizontal striations
            for (let k = 0; k < 4; k++) {
              const sy = y + 3 + rand() * Math.max(2, h - 6);
              xa.fillStyle = `rgba(${rand() > 0.5 ? 255 : 20},${rand() > 0.5 ? 245 : 18},${rand() > 0.5 ? 225 : 16},${0.06 + rand() * 0.08})`;
              xa.fillRect(x + 2, sy, w - 3, 1 + rand() * 1.5);
            }
            x += w;
          }
          y += h;
          row++;
        }
      } else if (kind === 'teakDeck') {
        xa.fillStyle = '#3d2817'; xa.fillRect(0, 0, S, S);
        xb.fillStyle = '#141414'; xb.fillRect(0, 0, S, S);
        xr.fillStyle = '#ececec'; xr.fillRect(0, 0, S, S);
        const planks = 12;
        const ph = S / planks;
        for (let i = 0; i < planks; i++) {
          const py = i * ph;
          const shift = Math.floor(rand() * 34) - 17;
          const r = Math.min(255, Math.max(0, 166 + shift));
          const g = Math.min(255, Math.max(0, 118 + Math.floor(shift * 0.78)));
          const b = Math.min(255, Math.max(0, 68 + Math.floor(shift * 0.52)));
          xa.fillStyle = `rgb(${r},${g},${b})`;
          xa.fillRect(0, py + 2, S, ph - 4);
          const bh = 185 + Math.floor(rand() * 30);
          xb.fillStyle = `rgb(${bh},${bh},${bh})`;
          xb.fillRect(0, py + 2, S, ph - 4);
          const rv = 132 + Math.floor(rand() * 44);
          xr.fillStyle = `rgb(${rv},${rv},${rv})`;
          xr.fillRect(0, py + 2, S, ph - 4);
          for (let gIdx = 0; gIdx < 160; gIdx++) {
            const gy = py + 2 + rand() * (ph - 4);
            const dark = rand() > 0.35;
            xa.strokeStyle = dark ? `rgba(72,40,18,${0.08 + rand() * 0.14})` : `rgba(218,176,122,${0.07 + rand() * 0.1})`;
            xa.lineWidth = 0.8 + rand() * 1.4;
            xa.beginPath();
            xa.moveTo(rand() * S * 0.3, gy);
            xa.lineTo(rand() * S * 0.7 + S * 0.3, gy + (rand() - 0.5) * 2.2);
            xa.stroke();
          }
          // staggered butt joint
          const jx = ((i * 173 + 90) % (S - 40)) + 20;
          xa.fillStyle = '#362214'; xa.fillRect(jx, py + 2, 3, ph - 4);
          xb.fillStyle = '#181818'; xb.fillRect(jx, py + 2, 3, ph - 4);
        }
      } else if (kind === 'rusticPave') {
        xa.fillStyle = '#686258'; xa.fillRect(0, 0, S, S);
        xb.fillStyle = '#242424'; xb.fillRect(0, 0, S, S);
        xr.fillStyle = '#f0f0f0'; xr.fillRect(0, 0, S, S);
        const cols = 7, rows = 8;
        const cw = S / cols, ch = S / rows;
        for (let iy = 0; iy < rows; iy++) {
          for (let ix = 0; ix < cols; ix++) {
            const ox = (iy % 2) * cw * 0.48;
            const cx = (ix * cw + ox) % S;
            const cy = iy * ch;
            const drawStone = dx => {
              const pad = 4 + rand() * 3;
              const pts = [
                [cx + dx + pad + rand() * 5, cy + pad + rand() * 4],
                [cx + dx + cw - pad - rand() * 5, cy + pad + rand() * 5],
                [cx + dx + cw - pad - rand() * 4, cy + ch - pad - rand() * 5],
                [cx + dx + pad + rand() * 5, cy + ch - pad - rand() * 4]
              ];
              const base = 148 + Math.floor(rand() * 44);
              const warm = rand() * 20;
              const bh = 150 + Math.floor(rand() * 88);
              const rv = 175 + Math.floor(rand() * 55);
              const poly = ctx => {
                ctx.beginPath();
                ctx.moveTo(pts[0][0], pts[0][1]);
                for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
                ctx.closePath();
                ctx.fill();
              };
              xa.fillStyle = `rgb(${Math.min(255, base + Math.floor(warm))},${Math.min(255, base + Math.floor(warm * 0.45))},${base - 12})`;
              poly(xa);
              xb.fillStyle = `rgb(${bh},${bh},${bh})`;
              poly(xb);
              xr.fillStyle = `rgb(${rv},${rv},${rv})`;
              poly(xr);
            };
            drawStone(0);
            if (cx + cw > S) drawStone(-S);
          }
        }
      } else if (kind === 'redHerringbone') {
        xa.fillStyle = '#3d2a24'; xa.fillRect(0, 0, S, S);
        xb.fillStyle = '#181818'; xb.fillRect(0, 0, S, S);
        xr.fillStyle = '#ececec'; xr.fillRect(0, 0, S, S);
        const unit = 32;
        const drawBrick = (x, y, w, h) => {
          const v = Math.floor(rand() * 34) - 17;
          const r = Math.min(255, Math.max(0, 148 + v));
          const g = Math.min(255, Math.max(0, 68 + Math.floor(v * 0.55)));
          const b = Math.min(255, Math.max(0, 52 + Math.floor(v * 0.45)));
          const bh = 165 + Math.floor(rand() * 68);
          const rv = 170 + Math.floor(rand() * 52);
          xa.fillStyle = `rgb(${r},${g},${b})`;
          xa.fillRect(x + 2, y + 2, w - 4, h - 4);
          xb.fillStyle = `rgb(${bh},${bh},${bh})`;
          xb.fillRect(x + 2, y + 2, w - 4, h - 4);
          xr.fillStyle = `rgb(${rv},${rv},${rv})`;
          xr.fillRect(x + 2, y + 2, w - 4, h - 4);
        };
        // Classic herringbone interlocking pattern
        const step = unit;
        for (let gy = -2; gy < S / step + 3; gy++) {
          for (let gx = -2; gx < S / step + 3; gx++) {
            const mod = ((gx + gy) % 2 + 2) % 2;
            if (mod === 0) drawBrick(gx * step, gy * step, step * 2, step);
            else drawBrick(gx * step, gy * step, step, step * 2);
          }
        }
        // subtle dusty variation
        for (let i = 0; i < 1400; i++) {
          xa.fillStyle = `rgba(${rand() > 0.5 ? 210 : 50},${rand() > 0.5 ? 160 : 30},${rand() > 0.5 ? 140 : 25},${rand() * 0.08})`;
          xa.fillRect(rand() * S, rand() * S, 2 + rand() * 5, 2 + rand() * 5);
        }
      } else if (kind === 'greenWallPBR') {
        xa.fillStyle = '#182b16'; xa.fillRect(0, 0, S, S);
        xb.fillStyle = '#1a1a1a'; xb.fillRect(0, 0, S, S);
        xr.fillStyle = '#f2f2f2'; xr.fillRect(0, 0, S, S);
        const greens = ['#1c381a', '#284a22', '#365e2b', '#476e35', '#21401c'];
        for (let i = 0; i < 4200; i++) {
          const lx = rand() * S, ly = rand() * S;
          const rx = 3.5 + rand() * 8.5;
          const ry = 2.5 + rand() * 6.5;
          const ang = rand() * Math.PI * 2;
          const col = greens[Math.floor(rand() * greens.length)];
          const bh = 95 + Math.floor(rand() * 145);
          const rv = 205 + Math.floor(rand() * 45);
          // Wrap edges seamlessly for repeat tiling
          for (const dx of [0, lx < 14 ? S : (lx > S - 14 ? -S : 0)]) {
            for (const dy of [0, ly < 14 ? S : (ly > S - 14 ? -S : 0)]) {
              xa.save(); xa.translate(lx + dx, ly + dy); xa.rotate(ang);
              xa.fillStyle = col;
              xa.beginPath(); xa.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); xa.fill();
              xa.restore();
              xb.save(); xb.translate(lx + dx, ly + dy); xb.rotate(ang);
              xb.fillStyle = `rgb(${bh},${bh},${bh})`;
              xb.beginPath(); xb.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2); xb.fill();
              xb.restore();
              xr.save(); xr.translate(lx + dx, ly + dy); xr.rotate(ang);
              xr.fillStyle = `rgb(${rv},${rv},${rv})`;
              xr.beginPath(); xr.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); xr.fill();
              xr.restore();
            }
          }
        }
      }

      const wrap = (cv, isSRGB) => {
        const tx = new THREE.CanvasTexture(cv);
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
        tx.repeat.set(repX, repY);
        tx.encoding = isSRGB ? THREE.sRGBEncoding : THREE.LinearEncoding;
        tx.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
        return tx;
      };
      return { map: wrap(cA, true), bumpMap: wrap(cB, false), roughnessMap: wrap(cR, false) };
    }

    const mats = {
      concrete: pbr(0xd7d1c6),
      white: pbr(0xe9e5df),
      stone: pbr(0x99958e, { map: makeTexture('stone') }),
      wood: pbr(0xffffff, { map: makeTexture('wood') }),
      woodDark: pbr(0x7c4e2c),
      thatch: (() => { const t = makeTexture('thatch'); return pbr(0xffffff, { map: t, bumpMap: t, bumpScale: 0.09, roughness: 0.95, side: THREE.DoubleSide }); })(),
      roof: pbr(0x4b565c, { roughness: 0.55 }),
      metal: pbr(0x333f44, { roughness: 0.36, metalness: 0.58 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x96c6d5, metalness: 0.05, roughness: 0.17, transparent: true, opacity: 0.48, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }),
      water: new THREE.MeshPhysicalMaterial({ color: 0x2098ad, roughness: 0.11, metalness: 0.18, clearcoat: 1 }),
      terrain: pbr(0xffffff, { map: makeTexture('grass') }),
      soil: pbr(0x6e5c4a),
      plant: pbr(0x4f6349, { roughness: 0.92, flatShading: true }),
      plant2: pbr(0x607257, { roughness: 0.92, flatShading: true }),
      plant3: pbr(0x3e513b, { roughness: 0.93, flatShading: true }),
      plant4: pbr(0x708065, { roughness: 0.91, flatShading: true }),
      palmLeaf1: pbr(0x2e4d31, { roughness: 0.90, flatShading: true }),
      palmLeaf2: pbr(0x3b5c3b, { roughness: 0.90, flatShading: true }),
      palmLeaf3: pbr(0x264129, { roughness: 0.90, flatShading: true }),
      bark: pbr(0x634b38, { roughness: 0.94, flatShading: true }),
      rock: pbr(0x7f7d76, { roughness: 0.95, flatShading: true }),
      flower: pbr(0x9b7e8c, { roughness: 0.88, flatShading: true }),
      cream: pbr(0xc7bda6),
      interior: pbr(0xd8d0b9),
      cross: pbr(0xf5f1ec, { roughness: 0.68 }),
      window: pbr(0x5d8a99, { roughness: 0.24, metalness: 0.38 }),
      umbrella: pbr(0x6b5f55, { roughness: 0.90, side: THREE.DoubleSide }),
      greenWall: pbr(0x3b5933, { roughness: 0.94, flatShading: true }),
      waterWall: new THREE.MeshPhysicalMaterial({ color: 0x3b7ea8, roughness: 0.25, metalness: 0.14, clearcoat: 0.8 }),
      domeGlass: new THREE.MeshPhysicalMaterial({ color: 0x6898ad, metalness: 0.08, roughness: 0.16, transparent: true, opacity: 0.56, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }),
      personLight: pbr(0xe6e1d7, { roughness: 0.84 }),
      personDark: pbr(0x4b535b, { roughness: 0.86 }),
      personWarm: pbr(0x9e8c78, { roughness: 0.85 }),
      towel: pbr(0xf2efe9, { roughness: 0.92 }),
      cushion: pbr(0xdcd5c7, { roughness: 0.90 }),
      // Listones de madera cálida de Ruitoque
      slatWood: pbr(new THREE.Color(0xd99a52).convertSRGBToLinear(), { map: makeTexture('wood'), roughness: 0.6 }),
      // Cerro de la Cruz
      railWhite: pbr(new THREE.Color(0xeceae4).convertSRGBToLinear(), { roughness: 0.55, metalness: 0.12 }),
      cerroDeck: pbr(new THREE.Color(0xb3a392).convertSRGBToLinear(), { roughness: 0.82 }),
      deckJoint: pbr(new THREE.Color(0x6f6256).convertSRGBToLinear(), { roughness: 0.95 }),
      crossShaft: pbr(new THREE.Color(0xd9d6d0).convertSRGBToLinear(), { roughness: 0.75 }),
      pedestal: pbr(new THREE.Color(0xcfccc4).convertSRGBToLinear(), { roughness: 0.92 }),
      cerroStone: pbr(new THREE.Color(0xd9b98c).convertSRGBToLinear(), { map: makeTexture('stone'), roughness: 0.9 }),
      gravel: pbr(new THREE.Color(0xc4b9a4).convertSRGBToLinear(), { roughness: 0.96, side: THREE.DoubleSide }),
      palmTrunk: pbr(new THREE.Color(0x9b8c72).convertSRGBToLinear(), { roughness: 0.9, flatShading: true }),
      // Chalet Charta (colores convertidos a lineal para que no salgan lavados)
      timber: pbr(new THREE.Color(0xd6b48c).convertSRGBToLinear(), { map: makeTexture('wood'), roughness: 0.62 }),
      deckWood: pbr(new THREE.Color(0xe2c8a2).convertSRGBToLinear(), { map: makeTexture('wood'), roughness: 0.7 }),
      siding: pbr(new THREE.Color(0xa58868).convertSRGBToLinear(), { map: makeTexture('wood'), roughness: 0.78 }),
      railBar: pbr(new THREE.Color(0x7a5232).convertSRGBToLinear(), { roughness: 0.5, metalness: 0.25 }),
      thatchStraw: pbr(new THREE.Color(0xb8904e).convertSRGBToLinear(), { roughness: 0.96, side: THREE.DoubleSide }),
      jacuzziRim: pbr(new THREE.Color(0x2b3f9e).convertSRGBToLinear(), { roughness: 0.35, metalness: 0.08 }),
      puffA: pbr(new THREE.Color(0xc75d52).convertSRGBToLinear(), { roughness: 0.9 }),
      puffB: pbr(new THREE.Color(0xd2a645).convertSRGBToLinear(), { roughness: 0.9 }),
      bloom: pbr(new THREE.Color(0x8d4aa8).convertSRGBToLinear(), { roughness: 0.85, flatShading: true }),
      mtLeaf1: pbr(new THREE.Color(0x3f7a2a).convertSRGBToLinear(), { roughness: 0.9, flatShading: true, side: THREE.DoubleSide }),
      mtLeaf2: pbr(new THREE.Color(0x5c9433).convertSRGBToLinear(), { roughness: 0.9, flatShading: true, side: THREE.DoubleSide }),
      mtLeaf3: pbr(new THREE.Color(0x2c5a22).convertSRGBToLinear(), { roughness: 0.92, flatShading: true, side: THREE.DoubleSide }),
      mtBark: pbr(new THREE.Color(0x5e452f).convertSRGBToLinear(), { roughness: 0.94, flatShading: true }),
      warmWall: (() => { const t = makeTexture('wood'); return pbr(0xffffff, { map: t, emissiveMap: t }); })(),
      // Ruitoque high-fidelity PBR materials
      lajaStone: (() => { const s = makePBRTextureSet('lajaStone', 2.4, 1.6); return new THREE.MeshStandardMaterial({ color: 0xd0c8bc, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.095, roughnessMap: s.roughnessMap, roughness: 0.94, metalness: 0.02 }); })(),
      teakDeck: (() => { const s = makePBRTextureSet('teakDeck', 2.5, 2.0); return new THREE.MeshStandardMaterial({ color: 0xe6d4be, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.04, roughnessMap: s.roughnessMap, roughness: 0.74, metalness: 0.03 }); })(),
      rusticPave: (() => { const s = makePBRTextureSet('rusticPave', 2.4, 3.0); return new THREE.MeshStandardMaterial({ color: 0xcfc7b8, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.075, roughnessMap: s.roughnessMap, roughness: 0.92, metalness: 0.02 }); })(),
      redHerringbone: (() => { const s = makePBRTextureSet('redHerringbone', 4.6, 1.2); return new THREE.MeshStandardMaterial({ color: 0xc8a298, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.055, roughnessMap: s.roughnessMap, roughness: 0.90, metalness: 0.02 }); })(),
      darkMetal: pbr(0x1e2428, { roughness: 0.34, metalness: 0.68 }),
      darkGlass: new THREE.MeshPhysicalMaterial({ color: 0x365466, metalness: 0.14, roughness: 0.12, transparent: true, opacity: 0.56, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }),
      curtain: new THREE.MeshStandardMaterial({ color: 0xf0ece3, roughness: 0.94, metalness: 0.0, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      greenWallBase: (() => { const s = makePBRTextureSet('greenWallPBR', 2.4, 2.2); return new THREE.MeshStandardMaterial({ color: 0xaab4a6, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.10, roughnessMap: s.roughnessMap, roughness: 0.96, metalness: 0.0 }); })(),
      ruitoqueGrass: pbr(new THREE.Color(0x55763a).convertSRGBToLinear(), { roughness: 0.96, metalness: 0.0 }),
      ruitoqueFoliage: pbr(0xffffff, { roughness: 0.96, metalness: 0.0, flatShading: true, side: THREE.DoubleSide }),
      ledWarm: new THREE.MeshStandardMaterial({ color: 0xffd28e, roughness: 0.32, metalness: 0.02 }),
      carBody: pbr(0x3b424a, { roughness: 0.28, metalness: 0.65 }),
      carGlass: new THREE.MeshPhysicalMaterial({ color: 0x16222c, metalness: 0.30, roughness: 0.08, clearcoat: 1.0 }),
      carTire: pbr(0x17191c, { roughness: 0.90, metalness: 0.04 }),
      carRim: pbr(0xcad0d6, { roughness: 0.20, metalness: 0.86 }),
      carHeadlight: new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.2, metalness: 0.1 }),
      carTaillight: new THREE.MeshStandardMaterial({ color: 0x5a1818, roughness: 0.25, metalness: 0.1 })
    };

    return mats;
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
