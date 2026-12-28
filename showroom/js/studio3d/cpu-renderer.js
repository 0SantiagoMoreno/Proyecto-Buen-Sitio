/* Buen Sitio — dibujo de respaldo cuando no hay WebGL */
(function (BS) {
  'use strict';
  BS.renderCPU = function (view) {
    const { canvas, cpu, mode, layerStates, scene, camera, meshGroup, vec, meshes, isNight } = view;
    if (!cpu || !meshGroup) return;
    const W = canvas.width, H = canvas.height;
    if (!W || !H) return;
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const is3dNight = isNight && mode === '3D';
    cpu.fillStyle = mode === 'CAD' ? '#0a161f' : (mode === 'BIM' ? '#10171d' : (is3dNight ? '#060b14' : '#c9d7e3'));
    cpu.fillRect(0, 0, W, H);
    const project = p => {
      const v = p.clone().project(camera);
      return { x: (v.x + 1) * W / 2, y: (1 - v.y) * H / 2, z: v.z };
    };
    const cpos = camera.position;
    if (mode === 'CAD') {
      cpu.strokeStyle = 'rgba(32,87,116,0.45)';
      cpu.lineWidth = 0.8;
      for (let n = -10; n <= 10; n++) {
        for (const [a, b] of [[[n, -0.2, -10], [n, -0.2, 10]], [[-10, -0.2, n], [10, -0.2, n]]]) {
          const p = project(vec(a)), q = project(vec(b));
          cpu.beginPath(); cpu.moveTo(p.x, p.y); cpu.lineTo(q.x, q.y); cpu.stroke();
        }
      }
    }
    const palette = {
      concrete: [200, 197, 188], white: [231, 226, 211], stone: [157, 154, 139],
      wood: [165, 113, 63], woodDark: [101, 65, 39], thatch: [193, 166, 113],
      roof: [70, 86, 93], metal: [60, 70, 73], glass: [95, 153, 171],
      water: [51, 156, 181], terrain: [105, 130, 70], soil: [110, 92, 74],
      plant: [70, 113, 60], plant2: [102, 145, 77], plant3: [58, 91, 50],
      plant4: [124, 161, 87], palmLeaf1: [27, 71, 33], palmLeaf2: [38, 89, 40],
      palmLeaf3: [20, 54, 25], bark: [107, 75, 50], rock: [125, 122, 114],
      flower: [155, 114, 141], cream: [201, 188, 156], interior: [224, 212, 189],
      cross: [238, 234, 221], window: [90, 126, 144],
      umbrella: [138, 126, 114], greenWall: [59, 89, 51], waterWall: [59, 126, 168],
      domeGlass: [104, 152, 173], personLight: [230, 225, 215], personDark: [75, 83, 91],
      personWarm: [158, 140, 120], warmWall: [178, 138, 95], timber: [169, 113, 63], thatchStraw: [202, 167, 102], deckWood: [178, 130, 80], siding: [130, 88, 54], railBar: [122, 82, 50],
      jacuzziRim: [43, 63, 158], puffA: [199, 93, 82], puffB: [210, 166, 69], bloom: [141, 90, 166], mtLeaf1: [63, 122, 42], mtLeaf2: [92, 148, 51], mtLeaf3: [44, 90, 34], mtBark: [94, 69, 47], towel: [242, 239, 233], cushion: [220, 213, 199],
      slatWood: [190, 132, 70], railWhite: [236, 234, 228], cerroDeck: [179, 163, 146], deckJoint: [111, 98, 86], crossShaft: [217, 214, 208], pedestal: [200, 198, 192], cerroStone: [170, 146, 112], gravel: [196, 185, 164], palmTrunk: [155, 140, 114],
      lajaStone: [130, 124, 114], teakDeck: [168, 118, 68], rusticPave: [156, 148, 134],
      redHerringbone: [148, 68, 52], darkMetal: [30, 36, 40], darkGlass: [54, 84, 102],
      curtain: [240, 236, 227], greenWallBase: [26, 48, 25], ledWarm: [255, 200, 120],
      ruitoqueGrass: [75, 93, 59], ruitoqueFoliage: [42, 79, 36],
      carBody: [59, 66, 74], carGlass: [22, 34, 44], carTire: [23, 25, 28],
      carRim: [202, 208, 214], carHeadlight: [237, 234, 226], carTaillight: [90, 24, 24]
    };
    const bimp = { structure: [244, 119, 27], glass: [86, 168, 196], roof: [59, 111, 140], site: [92, 127, 98] };
    const polygons = [], lines = [], sun = new THREE.Vector3(-0.55, 0.95, 0.66).normalize();
    for (const p of meshes) {
      if (!layerStates[p.layer]) continue;
      if (p.isInstanced || p.nightOnly) continue;
      if ((mode === 'CAD' || mode === 'BIM') && p.isFoliage) continue;
      if (mode === 'CAD' && !p.edges) continue;
      const obj = p.obj, geom = obj.geometry, pos = geom.attributes.position, idx = geom.index, world = obj.matrixWorld;
      if (mode === 'CAD') {
        const ea = p.edges.geometry.attributes.position;
        for (let i = 0; i < ea.count; i += 2) {
          lines.push([
            project(new THREE.Vector3().fromBufferAttribute(ea, i).applyMatrix4(world)),
            project(new THREE.Vector3().fromBufferAttribute(ea, i + 1).applyMatrix4(world)),
            p.layer
          ]);
        }
        continue;
      }
      const transformed = [], screens = [];
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(world);
        transformed.push(v);
        screens.push(project(v));
      }
      const count = idx ? idx.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
        const a = transformed[ia], b = transformed[ib], c = transformed[ic];
        const v = screens[ia], w = screens[ib], q = screens[ic];
        const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
        const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
        const face = normal.dot(cpos.clone().sub(center));
        if (face < 0) { if (p.mat !== 'thatch' && p.mat !== 'glass') continue; normal.negate(); }
        const light = (is3dNight ? 0.36 : 0.62) + (is3dNight ? 0.26 : 0.45) * Math.max(0, normal.dot(sun)) + 0.06 * Math.max(0, normal.y);
        let base = mode === 'BIM' ? bimp[p.layer] : palette[p.mat] || [190, 190, 190];
        let col = base.map(k => Math.round(Math.min(255, k * light)));
        if (is3dNight && mode === '3D') {
          if (p.mat === 'water') col = [24, 198, 224];
          else if (p.mat === 'cross') col = [255, 232, 200];
          else if (p.mat === 'glass' || p.mat === 'window') col = [245, 184, 108];
          else col = [Math.round(col[0] * 0.72), Math.round(col[1] * 0.84), Math.min(255, Math.round(col[2] * 1.15))];
        }
        polygons.push({ pts: [v, w, q], d: (v.z + w.z + q.z) / 3, col, glass: p.mat === 'glass' });
      }
    }
    if (mode === 'CAD') {
      cpu.lineWidth = Math.max(0.8, W / 1000);
      for (const [a, b, layer] of lines) {
        cpu.strokeStyle = layer === 'structure' ? 'rgba(244,119,27,0.9)' : 'rgba(76,181,229,0.65)';
        cpu.beginPath(); cpu.moveTo(a.x, a.y); cpu.lineTo(b.x, b.y); cpu.stroke();
      }
    } else {
      polygons.sort((a, b) => b.d - a.d);
      for (const p of polygons) {
        const [a, b, c] = p.pts;
        const color = 'rgb(' + p.col.join(',') + ')';
        cpu.beginPath(); cpu.moveTo(a.x, a.y); cpu.lineTo(b.x, b.y); cpu.lineTo(c.x, c.y); cpu.closePath();
        cpu.globalAlpha = p.glass ? 0.6 : 1;
        cpu.fillStyle = color; cpu.fill();
        cpu.strokeStyle = color; cpu.lineWidth = 0.7; cpu.stroke();
        cpu.globalAlpha = 1;
      }
    }
  };
})(window.BuenSitioStudio3D = window.BuenSitioStudio3D || { models: {} });
