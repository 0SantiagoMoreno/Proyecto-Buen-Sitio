/* Buen Sitio — Maquetas reales 3D/BIM/CAD (port literal) + inicialización WebGL diferida + paisajismo en capa Terreno y exteriores */
'use strict';
(function () {
  function initStudio3D(opts) {
    let canvas = document.getElementById(opts.canvasId);
    if (!canvas || typeof THREE === 'undefined') {
      return { setModel() {}, setMode() {}, setLayer() {}, setActive() {}, reset() {}, zoom() {}, rotate() {}, resize() {}, getDiagnostics: () => ({ initialized: false, engine: 'unavailable' }) };
    }

    let cpu = null;

    const specs = {
      charta: {
        name: 'Chalet Charta',
        desc: 'Vivienda campestre de cubierta piramidal, estructura elevada y terrazas panorámicas sobre una ladera en Santander.',
        distance: 16.5,
        target: [0, 3.25, 0.1],
        yaw: 0.72
      },
      ruitoque: {
        name: 'Ruitoque Ocean House',
        desc: 'Vivienda contemporánea en voladizo con piedra laja, pérgola frontal listonada con LED, muros verdes 3D, garaje con columnas en V y terraza trasera con piscina.',
        distance: 20.5,
        target: [-0.1, 2.25, 0.65],
        yaw: 0.44
      },
      cerro: {
        name: 'Cerro de la Cruz',
        desc: 'Parque temático y mirador escalonado en Manaure con Cristo monumental sobre pedestal, domo de vidrio, pilares en V, terraza de cafetería con parasoles y personas a escala.',
        distance: 29.0,
        target: [0.6, 5.1, 0.4],
        yaw: 0.68
      }
    };

    let active = 'cerro';
    let builtKey = null;
    let mode = '3D';
    let layerStates = { structure: true, glass: true, roof: true, site: true };
    let renderer = null, scene = null, camera = null, meshGroup = null, grid = null, ground = null, skyDome = null;
    let yaw = 0.68, pitch = 0.30, distance = 29.0, drag = null, ready = false, initialized = false;
    const vec = a => new THREE.Vector3(...a);
    let mats = {}, meshes = [], needDraw = true;
    let cadBgColor, studioBgColor, bimBgColor, dayZenithColor, dayBottomColor;
    let isActive = false, rafId = null;
    let isNight = false, nightGroup = null, nightBgColor = null;
    let hemiLight = null, keyLight = null, fillLight = null;
    let bloomActive = false, bloomReady = false, bloomAllowed = false;
    let rtScene = null, rtBloomA = null, rtBloomB = null, bloomQuadScene = null, bloomQuadCam = null;
    let brightMat = null, blurMat = null, compMat = null, bloomQuad = null;
    let contextGroup = null, contextCadGroup = null, contextItems = [], contextCadItems = [], contextInstanceCount = 0;
    const origEmissive = {};
    const BIM = {};
    let bimPersonMat = null;
    let cadFillMat = null;
    let resizeObs = null;

    const cadLineColor = layer => (layer === 'structure' ? 0xf4771b : 0x4cb5e5);
    const cadMaterial = layer => new THREE.LineBasicMaterial({ color: cadLineColor(layer), transparent: true, opacity: layer === 'site' ? 0.45 : 0.92 });

    function bindCanvasEvents() {
      canvas.addEventListener('pointerdown', e => {
        if (!ready || !isActive) return;
        drag = [e.clientX, e.clientY];
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!drag || !isActive) return;
        yaw -= (e.clientX - drag[0]) * 0.008;
        pitch = Math.max(0.11, Math.min(1.15, pitch + (e.clientY - drag[1]) * 0.007));
        drag = [e.clientX, e.clientY];
        cameraUpdate();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => canvas.addEventListener(n, () => { drag = null; }));
      canvas.addEventListener('wheel', e => {
        if (!ready || !isActive) return;
        e.preventDefault();
        zoomBy(Math.exp(e.deltaY * 0.0008));
      }, { passive: false });
    }

    // Lazy WebGL initialization: ZERO WebGL context created while user starts on Recorrido
    function ensureInitialized() {
      if (initialized) return ready;
      initialized = true;
      try {
        try {
          const gl = canvas.getContext('webgl2', { antialias: true }) || canvas.getContext('webgl', { antialias: true });
          if (!gl) throw new Error('No WebGL');
          renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false, powerPreference: 'high-performance' });
        } catch (e) {
          const replacement = canvas.cloneNode(false);
          canvas.replaceWith(replacement);
          canvas = replacement;
          cpu = canvas.getContext('2d');
          if (!cpu) throw e;
        }

        studioBgColor = new THREE.Color(0xc9d7e3);
        dayZenithColor = new THREE.Color(0x6b9ac4);
        dayBottomColor = new THREE.Color(0xc0cdd4);
        bimBgColor = new THREE.Color(0x10171d);
        cadBgColor = new THREE.Color(0x0a161f);
        nightBgColor = new THREE.Color(0x060b14);

        if (renderer) {
          renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
          renderer.outputEncoding = THREE.sRGBEncoding;
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.0;
        }

        scene = new THREE.Scene();
        scene.background = studioBgColor.clone();
        scene.fog = new THREE.FogExp2(0xc9d7e3, 0.0115);
        camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);

        // Seamless vertical gradient sky dome synced with FogExp2 (no dark horizon line in 3D Day)
        skyDome = new THREE.Mesh(
          new THREE.SphereGeometry(95, 32, 20),
          new THREE.ShaderMaterial({
            uniforms: {
              uZenith: { value: dayZenithColor.clone() },
              uHorizon: { value: studioBgColor.clone() },
              uBottom: { value: dayBottomColor.clone() }
            },
            vertexShader: `
              varying vec3 vWorldPos;
              void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `,
            fragmentShader: `
              uniform vec3 uZenith;
              uniform vec3 uHorizon;
              uniform vec3 uBottom;
              varying vec3 vWorldPos;
              void main() {
                float h = normalize(vWorldPos).y;
                vec3 col = h >= 0.0
                  ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
                  : mix(uHorizon, uBottom, clamp(-h * 3.0, 0.0, 1.0));
                gl_FragColor = vec4(col, 1.0);
              }
            `,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false
          })
        );
        scene.add(skyDome);

        // Calibrated light-studio architectural lighting (Day) + references for Night Mode
        hemiLight = new THREE.HemisphereLight(0xf7fbff, 0x8c968c, 1.15);
        scene.add(hemiLight);
        keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
        keyLight.position.set(-9, 15, 9);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.left = -24;
        keyLight.shadow.camera.right = 24;
        keyLight.shadow.camera.top = 24;
        keyLight.shadow.camera.bottom = -24;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 62;
        keyLight.shadow.normalBias = 0.025;
        keyLight.shadow.bias = -0.0002;
        scene.add(keyLight);

        fillLight = new THREE.DirectionalLight(0x7ec4e8, 0.65);
        fillLight.position.set(10, 8, -9);
        scene.add(fillLight);

        if (renderer) {
          const maxTex = renderer.capabilities && renderer.capabilities.maxTextureSize ? renderer.capabilities.maxTextureSize : 0;
          bloomAllowed = maxTex >= 4096 && !/Mobi|Android/i.test(navigator.userAgent || '');
        }

        ground = new THREE.Mesh(
          new THREE.PlaneGeometry(110, 110),
          new THREE.MeshStandardMaterial({ color: 0x161e24, roughness: 0.96, metalness: 0.04 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.26;
        ground.receiveShadow = true;
        scene.add(ground);

        grid = new THREE.GridHelper(44, 36, 0x205774, 0x162936);
        grid.position.y = -0.23;
        grid.material.transparent = true;
        grid.material.opacity = 0.45;
        scene.add(grid);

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
            x.fillStyle = '#c2a373';
            x.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 3100; i++) {
              const a = rand() * 256, b = rand() * 256;
              x.strokeStyle = 'rgba(' + Math.floor(101 + rand() * 117) + ',' + Math.floor(76 + rand() * 92) + ',' + Math.floor(45 + rand() * 58) + ',.42)';
              x.lineWidth = 0.6 + rand() * 1.4;
              x.beginPath();
              x.moveTo(a, b);
              x.lineTo(a + rand() * 5 - 2, b + 25 + rand() * 65);
              x.stroke();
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

        mats = {
          concrete: pbr(0xd7d1c6),
          white: pbr(0xe9e5df),
          stone: pbr(0x99958e, { map: makeTexture('stone') }),
          wood: pbr(0xffffff, { map: makeTexture('wood') }),
          woodDark: pbr(0x7c4e2c),
          thatch: pbr(0xffffff, { map: makeTexture('thatch'), roughness: 0.94, side: THREE.DoubleSide }),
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
          // Ruitoque high-fidelity PBR materials
          lajaStone: (() => { const s = makePBRTextureSet('lajaStone', 2.4, 1.6); return new THREE.MeshStandardMaterial({ color: 0xd0c8bc, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.095, roughnessMap: s.roughnessMap, roughness: 0.94, metalness: 0.02 }); })(),
          teakDeck: (() => { const s = makePBRTextureSet('teakDeck', 2.5, 2.0); return new THREE.MeshStandardMaterial({ color: 0xe6d4be, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.04, roughnessMap: s.roughnessMap, roughness: 0.74, metalness: 0.03 }); })(),
          rusticPave: (() => { const s = makePBRTextureSet('rusticPave', 2.4, 3.0); return new THREE.MeshStandardMaterial({ color: 0xcfc7b8, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.075, roughnessMap: s.roughnessMap, roughness: 0.92, metalness: 0.02 }); })(),
          redHerringbone: (() => { const s = makePBRTextureSet('redHerringbone', 4.6, 1.2); return new THREE.MeshStandardMaterial({ color: 0xc8a298, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.055, roughnessMap: s.roughnessMap, roughness: 0.90, metalness: 0.02 }); })(),
          darkMetal: pbr(0x1e2428, { roughness: 0.34, metalness: 0.68 }),
          darkGlass: new THREE.MeshPhysicalMaterial({ color: 0x365466, metalness: 0.14, roughness: 0.12, transparent: true, opacity: 0.56, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }),
          curtain: new THREE.MeshStandardMaterial({ color: 0xf0ece3, roughness: 0.94, metalness: 0.0, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
          greenWallBase: (() => { const s = makePBRTextureSet('greenWallPBR', 2.4, 2.2); return new THREE.MeshStandardMaterial({ color: 0xaab4a6, map: s.map, bumpMap: s.bumpMap, bumpScale: 0.10, roughnessMap: s.roughnessMap, roughness: 0.96, metalness: 0.0 }); })(),
          ruitoqueGrass: pbr(0x4b5d3b, { roughness: 0.96, metalness: 0.0 }),
          ruitoqueFoliage: pbr(0xffffff, { roughness: 0.96, metalness: 0.0, flatShading: true, side: THREE.DoubleSide }),
          ledWarm: new THREE.MeshStandardMaterial({ color: 0xffd28e, roughness: 0.32, metalness: 0.02 }),
          carBody: pbr(0x3b424a, { roughness: 0.28, metalness: 0.65 }),
          carGlass: new THREE.MeshPhysicalMaterial({ color: 0x16222c, metalness: 0.30, roughness: 0.08, clearcoat: 1.0 }),
          carTire: pbr(0x17191c, { roughness: 0.90, metalness: 0.04 }),
          carRim: pbr(0xcad0d6, { roughness: 0.20, metalness: 0.86 }),
          carHeadlight: new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.2, metalness: 0.1 }),
          carTaillight: new THREE.MeshStandardMaterial({ color: 0x5a1818, roughness: 0.25, metalness: 0.1 })
        };

        bindCanvasEvents();
        if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
          resizeObs = new ResizeObserver(() => { if (isActive) size(); });
          resizeObs.observe(canvas.parentElement);
        }

        ready = true;
        build(active);
      } catch (e) {
        console.warn('Visor 3D no disponible:', e.message);
      }
      return ready;
    }

    function part(geometry, mat, pos, layer = 'structure', rotation = null, isFoliage = false, extra = null) {
      const obj = new THREE.Mesh(geometry, mats[mat]);
      obj.position.set(...pos);
      if (rotation) obj.rotation.set(...rotation);
      const isGlassLike = mat === 'glass' || mat === 'domeGlass' || mat === 'water' || mat === 'waterWall';
      obj.castShadow = !isGlassLike;
      obj.receiveShadow = mat !== 'glass' && mat !== 'domeGlass';
      meshGroup.add(obj);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, extra && extra.edgeAngle ? extra.edgeAngle : 24), cadMaterial(layer));
      obj.add(edges);
      edges.visible = false;
      meshes.push({
        obj, mat, layer, edges, original: mats[mat], isFoliage,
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
      const im = new THREE.InstancedMesh(geometry, mats[matKey], matrices.length);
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
      meshGroup.add(im);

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
        meshGroup.add(edges);
      }

      meshes.push({
        obj: im,
        mat: matKey,
        layer,
        edges,
        original: mats[matKey],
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

    function addSculptedChrist(cx, baseY, cz) {
      // Sculpted 3D alabaster Christ figure mounted on the +Z front face of the white Cross
      const fz = cz + 0.29;
      const ex = { edgeAngle: 30 };
      // Torso (upper chest -> narrow waist)
      cylinder(0.23, 0.17, 0.88, cx, baseY + 2.52, fz, 'cross', 'roof', 10, null, false, ex);
      // Ribcage/chest sculptural swell
      const chest = part(new THREE.SphereGeometry(0.23, 10, 8), 'cross', [cx, baseY + 2.74, fz + 0.04], 'roof', null, false, ex);
      chest.scale.set(1.18, 0.96, 0.68);
      // Shoulders
      part(new THREE.SphereGeometry(0.14, 8, 6), 'cross', [cx - 0.26, baseY + 2.90, fz + 0.01], 'roof', null, false, ex);
      part(new THREE.SphereGeometry(0.14, 8, 6), 'cross', [cx + 0.26, baseY + 2.90, fz + 0.01], 'roof', null, false, ex);
      // Neck + slightly bowed head
      cylinder(0.068, 0.082, 0.22, cx, baseY + 3.06, fz + 0.03, 'cross', 'roof', 8, [0.22, 0, -0.08], false, ex);
      const head = part(new THREE.SphereGeometry(0.155, 10, 8), 'cross', [cx + 0.02, baseY + 3.24, fz + 0.09], 'roof', [0.30, 0.12, -0.14], false, ex);
      head.scale.set(0.88, 1.12, 0.92);
      // Subtle sculpted crown/hair silhouette
      const hair = part(new THREE.SphereGeometry(0.15, 8, 6), 'cross', [cx + 0.01, baseY + 3.29, fz + 0.04], 'roof', null, false, ex);
      hair.scale.set(1.06, 0.92, 0.96);
      // Outstretched arms (upper arm + forearm + hand slightly angled upward onto crossbar)
      beam([cx - 0.28, baseY + 2.88, fz], [cx - 0.90, baseY + 2.97, fz - 0.01], 0.14, 'cross', 'roof', 0.13);
      beam([cx - 0.90, baseY + 2.97, fz - 0.01], [cx - 1.38, baseY + 3.04, fz - 0.02], 0.105, 'cross', 'roof', 0.10);
      part(new THREE.SphereGeometry(0.075, 8, 6), 'cross', [cx - 1.44, baseY + 3.05, fz - 0.02], 'roof', null, false, ex).scale.set(1.25, 0.72, 0.65);

      beam([cx + 0.28, baseY + 2.88, fz], [cx + 0.90, baseY + 2.97, fz - 0.01], 0.14, 'cross', 'roof', 0.13);
      beam([cx + 0.90, baseY + 2.97, fz - 0.01], [cx + 1.38, baseY + 3.04, fz - 0.02], 0.105, 'cross', 'roof', 0.10);
      part(new THREE.SphereGeometry(0.075, 8, 6), 'cross', [cx + 1.44, baseY + 3.05, fz - 0.02], 'roof', null, false, ex).scale.set(1.25, 0.72, 0.65);

      // Draped loincloth (paño de pureza)
      cylinder(0.21, 0.23, 0.56, cx, baseY + 1.92, fz + 0.03, 'cross', 'roof', 10, null, false, ex);
      const drapeL = box(0.11, 0.42, 0.12, cx - 0.19, baseY + 1.72, fz + 0.06, 'cross', 'roof', [0.06, 0, -0.18], false, ex);
      drapeL.castShadow = true;
      const drapeR = box(0.10, 0.34, 0.11, cx + 0.18, baseY + 1.77, fz + 0.07, 'cross', 'roof', [0.04, 0, 0.16], false, ex);
      drapeR.castShadow = true;

      // Legs joined & descending along the vertical shaft + feet
      cylinder(0.11, 0.075, 1.32, cx - 0.065, baseY + 1.06, fz + 0.02, 'cross', 'roof', 8, [0.04, 0, -0.05], false, ex);
      cylinder(0.11, 0.075, 1.32, cx + 0.065, baseY + 1.06, fz + 0.02, 'cross', 'roof', 8, [0.04, 0, 0.05], false, ex);
      const feet = box(0.18, 0.12, 0.24, cx, baseY + 0.36, fz + 0.06, 'cross', 'roof', [0.35, 0, 0], false, ex);
      feet.castShadow = true;
    }

    function addStairRun(x, yStart, zStart, yEnd, zEnd, width, steps, withRails = true) {
      for (let i = 0; i < steps; i++) {
        const t = i / Math.max(1, steps - 1);
        const sy = yStart + (yEnd - yStart) * t;
        const sz = zStart + (zEnd - zStart) * t;
        const treadD = Math.abs(zEnd - zStart) / Math.max(1, steps) + 0.04;
        box(width, 0.11, Math.max(0.22, treadD), x, sy, sz, 'cream', 'structure');
      }
      if (withRails) {
        beam([x - width * 0.48, yStart + 0.46, zStart], [x - width * 0.48, yEnd + 0.46, zEnd], 0.045, 'metal', 'structure');
        beam([x + width * 0.48, yStart + 0.46, zStart], [x + width * 0.48, yEnd + 0.46, zEnd], 0.045, 'metal', 'structure');
        box(0.045, 0.46, 0.045, x - width * 0.48, yStart + 0.23, zStart, 'metal', 'structure');
        box(0.045, 0.46, 0.045, x + width * 0.48, yStart + 0.23, zStart, 'metal', 'structure');
        box(0.045, 0.46, 0.045, x - width * 0.48, yEnd + 0.23, zEnd, 'metal', 'structure');
        box(0.045, 0.46, 0.045, x + width * 0.48, yEnd + 0.23, zEnd, 'metal', 'structure');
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

    function rails(x1, x2, z1, z2, y, front = true) {
      const height = 0.75;
      [[x1, z1, x2, z1], [x1, z2, x2, z2], [x1, z1, x1, z2], [x2, z1, x2, z2]].forEach(([a, b, c, d], i) => {
        if (!front && i === 1) return;
        beam([a, y + height, b], [c, y + height, d], 0.07, 'woodDark', 'structure');
        const steps = Math.ceil(Math.hypot(c - a, d - b) / 0.39);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps;
          box(0.045, height, 0.045, a + (c - a) * t, y + height / 2, b + (d - b) * t, 'metal', 'structure');
        }
      });
    }

    function deck(w, d, x, y, z) {
      box(w, 0.24, d, x, y, z, 'woodDark');
      for (let i = 0; i < Math.ceil(w / 0.31); i++) {
        const a = x - w / 2 + 0.15 + i * 0.31;
        if (a < x + w / 2) box(0.29, 0.06, d - 0.04, a, y + 0.15, z, 'wood', 'roof');
      }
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

    function hedge(w, h, d, x, y, z, mat = 'plant3') {
      box(w, h, d, x, y + h / 2, z, mat, 'site', null, true);
    }

    function rock(x, z, s = 0.35, y = 0.29) {
      const r = part(new THREE.DodecahedronGeometry(0.34 * s, 0), 'rock', [x, y + 0.11 * s, z], 'site', [0.3, x * 0.9, 0.15], true);
      r.scale.set(1.35, 0.62, 1.05);
    }

    function palm(x, z, s = 1, y = 0.29, lean = 0.16) {
      cylinder(0.08 * s, 0.115 * s, 0.85 * s, x, y + 0.41 * s, z, 'bark', 'site', 7, [0, 0, -lean * 0.6], true);
      const tx1 = x + lean * 0.35 * s;
      cylinder(0.068 * s, 0.085 * s, 0.85 * s, tx1, y + 1.18 * s, z, 'bark', 'site', 7, [0, 0, -lean * 0.9], true);
      const topX = tx1 + lean * 0.42 * s, topY = y + 1.62 * s;
      const frondMats = ['palmLeaf1', 'palmLeaf2', 'palmLeaf3'];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8 + (x * 0.25);
        const frond = box(0.22 * s, 0.045 * s, 1.08 * s, topX + Math.sin(a) * 0.49 * s, topY + (i % 2 === 0 ? 0.06 : -0.02) * s, z + Math.cos(a) * 0.49 * s, frondMats[i % 3], 'site', null, true);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = a;
        frond.rotation.x = i % 2 === 0 ? 0.32 : 0.48;
      }
    }

    function groundBase(w, d, green = true, ox = 0, oz = 0) {
      box(w, 0.45, d, ox, -0.015, oz, 'soil', 'site');
      box(w - 0.05, 0.07, d - 0.05, ox, 0.245, oz, green ? 'terrain' : 'cream', 'site');
    }

    // ---- Arquitectura 100% intacta; solo base compactada + capa Terreno y exteriores ----
    function chalet() {
      groundBase(9.6, 7.8, true, 0, 0.15);
      [[-2.65, 2.4], [-2.65, -2.05], [2.65, 2.4], [2.65, -2.05]].forEach(([x, z]) => {
        box(0.58, 0.22, 0.58, x, 0.37, z, 'concrete', 'site');
        beam([x, 0.48, z], [x * 0.77, 2.03, z * 0.82], 0.23, 'woodDark');
      });
      deck(6.7, 5.15, 0, 1.98, 0.32);
      deck(5.45, 4.45, -0.12, 4.1, 0.32);
      [-2.15, 1.7].forEach(x => {
        beam([x, 2.15, 1.85], [x - 0.64, 4.1, 1.72], 0.22, 'woodDark');
        beam([x, 2.15, 1.85], [x + 0.64, 4.1, 1.72], 0.22, 'woodDark');
        beam([x, 2.15, -1.7], [x - 0.25, 4.1, -1.6], 0.21, 'woodDark');
        beam([x, 2.15, -1.7], [x + 0.55, 4.1, -1.6], 0.21, 'woodDark');
      });
      rails(-3.22, 3.22, -1.87, 2.79, 2.17);
      rails(-2.68, 2.52, -1.64, 2.5, 4.27);
      const roofA = [-3.5, 4.0], ridge = [-1.82, 8.13], roofB = [3.37, 1.87], zs = [-2.55, 2.32];
      sheet([[roofA[0], roofA[1], zs[0]], [ridge[0], ridge[1], zs[0]], [ridge[0], ridge[1], zs[1]], [roofA[0], roofA[1], zs[1]]], 'thatch', 'roof');
      sheet([[ridge[0], ridge[1], zs[0]], [roofB[0], roofB[1], zs[0]], [roofB[0], roofB[1], zs[1]], [ridge[0], ridge[1], zs[1]]], 'thatch', 'roof');
      for (let j = 0; j < 9; j++) {
        const z = zs[0] + (zs[1] - zs[0]) * j / 8;
        beam([roofA[0], roofA[1] - 0.08, z], [ridge[0], ridge[1] - 0.08, z], 0.13, 'woodDark');
        beam([ridge[0], ridge[1] - 0.08, z], [roofB[0], roofB[1] - 0.09, z], 0.13, 'woodDark');
      }
      for (let j = 0; j < 24; j++) {
        const z = zs[0] + (zs[1] - zs[0]) * j / 23;
        beam([ridge[0], ridge[1] + 0.015, z], [roofB[0], roofB[1] + 0.01, z], 0.025, 'wood', 'roof');
      }
      const z = 2.14;
      sheet([[-3.12, 4.36, z], [1.45, 4.36, z], [-1.81, 7.88, z]], 'glass', 'glass');
      const topAt = x => x <= -1.81 ? 4.36 + (x + 3.12) / 1.31 * 3.52 : 7.88 - (x + 1.81) / 3.26 * 3.52;
      for (let x = -3.04; x <= 1.38; x += 0.43) {
        const top = topAt(x);
        if (top > 4.43) beam([x, 4.3, z + 0.02], [x, top, z + 0.02], 0.075, 'woodDark');
      }
      beam([-3.12, 4.36, z], [-1.81, 7.88, z], 0.15, 'woodDark');
      beam([-1.81, 7.88, z], [1.45, 4.36, z], 0.15, 'woodDark');
      box(3.2, 1.6, 0.12, -0.05, 3.17, -1.52, 'wood', 'roof');
      box(0.12, 1.6, 2.7, -1.75, 3.17, -0.15, 'glass', 'glass');
      box(3.1, 0.08, 2.75, -0.05, 2.2, -0.05, 'interior');
      box(1.28, 4.1, 1.45, 2.55, 4.09, -1.55, 'wood', 'roof');
      part(new THREE.TorusGeometry(0.39, 0.085, 12, 40), 'woodDark', [2.55, 5.08, -0.805], 'structure');
      part(new THREE.CircleGeometry(0.34, 40), 'window', [2.55, 5.08, -0.77], 'glass');
      box(1.42, 0.15, 1.57, 2.55, 6.18, -1.55, 'woodDark', 'roof');
      box(1.5, 0.42, 1.26, 1.22, 2.38, 0.81, 'woodDark', 'roof');
      box(1.27, 0.045, 1.03, 1.22, 2.61, 0.81, 'water', 'site');
      box(0.68, 0.3, 0.77, -1.58, 2.33, 0.97, 'cream', 'roof');
      box(0.72, 0.6, 0.15, -1.58, 2.64, 0.59, 'cream', 'roof');
      box(0.64, 0.32, 0.74, -0.58, 2.33, 1.03, 'cream', 'roof');
      box(0.18, 0.34, 0.77, -0.94, 2.41, 1.10, 'woodDark', 'roof');

      // Borde y cumbrera/tapajuntas en cubierta A-frame
      beam([ridge[0], ridge[1] + 0.04, zs[0] - 0.04], [ridge[0], ridge[1] + 0.04, zs[1] + 0.04], 0.14, 'woodDark', 'roof', 0.12);
      // Hamaca y pufs en el deck exterior
      beam([-2.95, 2.55, 1.85], [-2.05, 2.22, 2.15], 0.24, 'cushion', 'roof', 0.06);
      beam([-3.05, 2.95, 1.75], [-2.95, 2.55, 1.85], 0.03, 'metal', 'roof');
      beam([-1.85, 2.85, 2.25], [-2.05, 2.22, 2.15], 0.03, 'metal', 'roof');
      cylinder(0.28, 0.30, 0.26, -0.15, 2.26, 2.18, 'cushion', 'roof', 10);
      cylinder(0.26, 0.28, 0.24, 0.35, 2.25, 2.26, 'umbrella', 'roof', 10);
      // Escalera flotante exterior en L/U (zanca metálica oscura, peldaños de madera y pasos en piedra)
      for (let i = 0; i < 6; i++) {
        box(0.75, 0.06, 0.26, 3.05, 0.42 + i * 0.22, 1.55 - i * 0.22, 'wood', 'structure');
      }
      beam([3.05, 0.36, 1.62], [3.05, 1.62, 0.38], 0.10, 'metal', 'structure');
      box(0.92, 0.08, 0.92, 3.05, 1.68, 0.02, 'woodDark', 'structure');
      for (let i = 0; i < 4; i++) {
        box(0.68, 0.06, 0.42, 3.05, 0.31, 2.05 + i * 0.52, 'stone', 'site');
      }
      // Figuras humanas a escala (5 personas en deck/jacuzzi, sala y balcón superior)
      addScalePerson(1.22, 2.63, 0.81, 0.5, 'sit', 0.96, 'personWarm', 'personDark');
      addScalePerson(-1.45, 2.13, 1.55, 0.2, 'stand', 1.05, 'personLight', 'personDark');
      addScalePerson(-0.25, 2.13, 1.15, -0.4, 'admire', 1.02, 'personDark', 'personWarm');
      addScalePerson(-1.0, 4.24, 1.72, 0.15, 'admire', 1.02, 'personLight', 'personDark');
      addScalePerson(0.85, 4.24, 1.55, -0.6, 'stand', 0.98, 'personWarm', 'personDark');

      // Paisajismo boscoso de montaña (solo costados, fondo y entorno de pilotes; frente despejado)
      for (const [x, z2, s, v] of [
        [-4.05, 2.75, 0.95, 0], [-4.0, 0.25, 1.25, 1], [-4.05, -2.55, 1.1, 2],
        [-2.35, -3.1, 1.05, 1], [0.45, -3.15, 1.3, 0], [3.95, -2.5, 1.18, 2],
        [4.1, 0.3, 0.92, 1], [4.0, 2.95, 0.72, 0]
      ]) plant(x, z2, s, 0.29, v);

      for (const [x, z2, s, m, fl] of [
        [-3.45, 3.15, 0.9, 'plant2', true], [-3.4, 1.55, 0.85, 'plant3', false],
        [-3.65, -1.25, 0.95, 'plant', false], [-1.3, -2.95, 0.9, 'plant3', false],
        [1.85, -3.05, 0.92, 'plant', false], [3.45, -1.35, 0.9, 'plant3', false],
        [3.35, 1.65, 0.78, 'plant2', true], [3.35, 3.2, 0.72, 'plant', false],
        [-2.05, 2.85, 0.65, 'plant4', true], [2.05, 2.85, 0.68, 'plant2', false]
      ]) bush(x, z2, s, 0.29, m, fl);

      for (const [x, z2, s] of [
        [-3.35, 2.35, 0.95], [3.32, 2.45, 0.88], [-3.35, -2.2, 1.05],
        [3.35, -2.3, 0.95], [-0.45, -2.85, 0.82], [-2.55, 3.35, 0.62], [2.7, 3.4, 0.58]
      ]) rock(x, z2, s, 0.29);
    }

    function ruitoque() {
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

      // ---- 3. Pérgola frontal icónica en voladizo (listones madera InstancedMesh + tiras LED 2700K) ----
      const pX0 = -1.65, pX1 = 3.25, pZ0 = 1.15, pZ1 = 4.35, pY = 3.36;
      const pW = pX1 - pX0, pD = pZ1 - pZ0;
      const pCX = (pX0 + pX1) * 0.5, pCZ = (pZ0 + pZ1) * 0.5;
      // Heavy black steel perimeter frame cantilevered forward-right
      box(pW, 0.26, 0.22, pCX, pY, pZ1, 'darkMetal', 'structure');
      box(pW, 0.26, 0.22, pCX, pY, pZ0, 'darkMetal', 'structure');
      box(0.22, 0.26, pD + 0.22, pX0, pY, pCZ, 'darkMetal', 'structure');
      box(0.22, 0.26, pD + 0.22, pX1, pY, pCZ, 'darkMetal', 'structure');
      // Support columns seated squarely ON the teak entry deck (z=3.72, yBottom=0.46 -> yTop=3.30 embedded in beam!)
      box(0.14, 2.84, 0.14, 2.78, 1.88, 3.72, 'darkMetal', 'structure');
      box(0.14, 2.84, 0.14, -1.52, 1.88, 3.72, 'darkMetal', 'structure');
      // 16 instanced parallel teak wood slats + 16 warm LED strips strictly visible in Night Mode
      const frontSlatMats = [], frontLedMats = [];
      const slatCount = 16;
      for (let i = 0; i < slatCount; i++) {
        const sx = pX0 + 0.26 + ((pW - 0.52) * i) / (slatCount - 1);
        frontSlatMats.push(compose(sx, pY - 0.02, pCZ, 0.12, 0.16, pD - 0.18));
        frontLedMats.push(compose(sx, pY - 0.115, pCZ + 0.02, 0.085, 0.048, pD - 0.14));
      }
      addInstancedPart(new THREE.BoxGeometry(1, 1, 1), frontSlatMats, 'teakDeck', 'roof', { buildCadEdges: true });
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
      box(2.38, 3.24, 3.55, 3.04, 2.04, -0.02, 'greenWallBase', 'roof');
      box(2.74, 0.18, 3.92, 3.04, 3.72, -0.02, 'darkMetal', 'structure');
      box(2.58, 0.06, 3.76, 3.04, 3.60, -0.02, 'teakDeck', 'roof');
      // Vertical recessed dark glazing slot separating the two staggered volumes
      box(0.18, 2.72, 0.55, 4.24, 1.88, 1.05, 'darkGlass', 'glass');
      // Block 2 (lower stepped outer-right)
      box(1.92, 2.68, 3.15, 5.18, 1.76, -0.62, 'greenWallBase', 'roof');
      box(2.22, 0.16, 3.45, 5.18, 3.16, -0.62, 'darkMetal', 'structure');
      box(2.08, 0.06, 3.32, 5.18, 3.05, -0.62, 'teakDeck', 'roof');
      // Small discreet ground uplight housings along green wall bases
      for (const [ux, uz] of [[2.35, 1.92], [3.55, 1.92], [4.95, 1.12], [6.28, -0.05], [6.28, -1.25]]) {
        cylinder(0.06, 0.07, 0.12, ux, 0.34, uz, 'darkMetal', 'site', 8, null, false, { cadQuiet: true });
      }
      // Fine botanical micro-leaf clusters hugging PBR green walls (crisp dark forest tones, max protrusion ~0.045–0.07)
      const gwMats = [];
      const addWallMicroClusters = (x0, x1, y0, y1, wallPos, normalAxis, count) => {
        for (let i = 0; i < count; i++) {
          const a = x0 + rr() * (x1 - x0);
          const ty = y0 + rr() * (y1 - y0);
          const rW = 0.88 + rr() * 0.55;
          const rH = 0.78 + rr() * 0.50;
          const rD = 0.30 + rr() * 0.24;
          if (normalAxis === 'z') gwMats.push(compose(a, ty, wallPos + 0.012 + rr() * 0.02, rW, rH, rD, rr() * 0.5, rr() * 0.6, rr() * 6.28));
          else gwMats.push(compose(wallPos + 0.012 + rr() * 0.02, ty, a, rD, rH, rW, rr() * 6.28, rr() * 0.6, rr() * 0.5));
        }
      };
      addWallMicroClusters(1.94, 4.14, 0.54, 3.48, 1.755, 'z', 420);   // Block 1 front +Z
      addWallMicroClusters(-1.68, 1.66, 0.54, 3.48, 4.23, 'x', 260);   // Block 1 side +X
      addWallMicroClusters(4.32, 6.02, 0.54, 2.94, 0.955, 'z', 260);   // Block 2 front +Z
      addWallMicroClusters(-2.08, 0.84, 0.54, 2.94, 6.14, 'x', 280);   // Block 2 side +X
      const gwPalette = [0x152c13, 0x1e3c19, 0x294d21, 0x10240e];
      addInstancedPart(new THREE.IcosahedronGeometry(0.062, 0), gwMats, 'ruitoqueFoliage', 'site', { isFoliage: true, colors: gwPalette, castShadow: false, receiveShadow: true });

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
    }

    function cerro() {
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

      // ==== NIVEL 2 (Cota +2.05): Galería, Contemplación, Tienda y Cafetería ====
      box(7.8, 1.75, 4.4, -0.35, 1.18, -1.35, 'stone', 'glass'); // volumen principal piedra rústica
      box(2.55, 1.75, 3.8, -3.15, 1.18, -1.35, 'concrete', 'structure');
      // Grandes ventanales oscuros con perfilería vertical
      box(1.95, 1.32, 0.08, -0.15, 1.24, 0.87, 'glass', 'glass');
      for (let mx = -1.05; mx <= 0.75; mx += 0.6) box(0.06, 1.35, 0.12, mx, 1.24, 0.89, 'metal', 'glass');
      box(1.85, 1.32, 0.08, 2.05, 1.24, 0.87, 'glass', 'glass');
      for (let mx = 1.15; mx <= 2.95; mx += 0.6) box(0.06, 1.35, 0.12, mx, 1.24, 0.89, 'metal', 'glass');
      // Muro verde vertical en ala izquierda + viseras oscuras
      box(1.75, 1.48, 0.14, -2.55, 3.05, -0.02, 'greenWall', 'roof', null, false);
      box(2.2, 0.09, 0.9, 1.9, 2.12, 1.05, 'metal', 'roof');
      box(1.9, 0.09, 0.85, -3.45, 3.72, -0.55, 'metal', 'roof');
      // Muro de agua azul (caída/fachada bajo el pedestal del Cristo)
      box(2.85, 1.38, 0.12, -1.85, 1.36, 0.92, 'waterWall', 'glass');
      // Volumen superior de acceso al pedestal / mirador
      box(3.4, 1.65, 2.8, 0.35, 2.88, -1.55, 'stone', 'glass');
      box(1.4, 1.12, 0.08, 0.35, 2.88, -0.12, 'glass', 'glass');

      // ==== NIVEL 3 (Cota +3.85): Mirador Cruciforme Superior + Domo de Vidrio ====
      const y3 = 3.82;
      box(7.4, 0.24, 2.25, -0.35, y3, -0.15, 'concrete', 'structure');
      box(2.35, 0.24, 6.2, -0.35, y3, -0.15, 'concrete', 'structure');
      box(7.25, 0.08, 2.12, -0.35, y3 + 0.15, -0.15, 'cream', 'roof');
      box(2.22, 0.08, 6.08, -0.35, y3 + 0.15, -0.15, 'cream', 'roof');
      // Brazos circulares con jardineras curvas en piedra + bancas integradas + barandas
      [[-3.95, -0.15], [3.25, -0.15], [-0.35, -3.1], [-0.35, 2.85]].forEach(([bx, bz]) => {
        cylinder(1.22, 1.28, 0.24, bx, y3, bz, 'concrete', 'structure', 20);
        cylinder(1.16, 1.16, 0.07, bx, y3 + 0.15, bz, 'cream', 'roof', 20);
        // Muro curvo bajo de piedra / jardinera perimetral
        part(new THREE.TorusGeometry(1.12, 0.14, 8, 24), 'stone', [bx, y3 + 0.30, bz], 'glass', [Math.PI / 2, 0, 0]);
        part(new THREE.TorusGeometry(1.14, 0.035, 8, 28), 'metal', [bx, y3 + 0.62, bz], 'glass', [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 14; i++) {
          const a = i * Math.PI * 2 / 14;
          box(0.035, 0.32, 0.035, bx + 1.14 * Math.cos(a), y3 + 0.45, bz + 1.14 * Math.sin(a), 'metal', 'glass');
        }
      });
      // Domo/cúpula circular de vidrio en el centro del mirador superior con nervaduras radiales
      cylinder(0.98, 1.04, 0.28, -0.35, y3 + 0.28, 0.15, 'stone', 'structure', 20);
      part(new THREE.SphereGeometry(0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'domeGlass', [-0.35, y3 + 0.38, 0.15], 'roof');
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 2 / 10;
        beam([-0.35 + Math.cos(a) * 0.91, y3 + 0.39, 0.15 + Math.sin(a) * 0.91], [-0.35, y3 + 1.30, 0.15], 0.035, 'metal', 'roof');
      }

      // ==== PEDESTAL CILÍNDRICO + CRUZ MONUMENTAL + CRISTO ESCULPIDO 3D ====
      const cx = -0.35, cz = -1.65;
      cylinder(0.80, 0.94, 2.55, cx, 4.90, cz, 'concrete', 'structure', 24);
      cylinder(0.88, 0.88, 0.12, cx, 6.20, cz, 'white', 'roof', 24);
      // Aro verde discreto en remate del pedestal
      part(new THREE.TorusGeometry(0.76, 0.09, 6, 18), 'greenWall', [cx, 6.28, cz], 'site', [Math.PI / 2, 0, 0], true);
      // Cruz blanca monumental
      box(0.44, 5.95, 0.42, cx, 9.20, cz, 'cross', 'roof');
      box(3.15, 0.44, 0.42, cx, 10.62, cz, 'cross', 'roof');
      // Figura tridimensional esculpida del Cristo en cara frontal (+Z)
      addSculptedChrist(cx, 7.62, cz);

      // ==== TERRAZA / PASARELA LARGA DE CAFETERÍA VOLADA (Nivel 2, cota +2.05) + PILARES EN V ====
      const y2 = 2.02;
      box(9.8, 0.22, 2.25, 3.85, y2, 1.95, 'concrete', 'structure');
      box(9.65, 0.08, 2.12, 3.85, y2 + 0.14, 1.95, 'wood', 'roof');
      // Barandas metálicas pasarela larga
      for (let rx = -0.9; rx <= 8.6; rx += 0.65) {
        box(0.038, 0.56, 0.038, rx, y2 + 0.46, 3.04, 'metal', 'glass');
        box(0.038, 0.56, 0.038, rx, y2 + 0.46, 0.86, 'metal', 'glass');
      }
      beam([-1.0, y2 + 0.74, 3.04], [8.7, y2 + 0.74, 3.04], 0.045, 'metal', 'glass');
      beam([-1.0, y2 + 0.74, 0.86], [8.7, y2 + 0.74, 0.86], 0.045, 'metal', 'glass');
      // Pilares estructurales en "V" bajo la pasarela larga
      addVColumn([6.85, 0.26, 2.15], [5.85, y2 - 0.08, 1.35], [7.85, y2 - 0.08, 2.75], 0.24);
      addVColumn([3.35, 0.26, 1.95], [2.45, y2 - 0.08, 1.35], [4.25, y2 - 0.08, 2.55], 0.22);
      // 5 mesas + sillas + parasoles taupe sobre pasarela de cafetería
      [1.35, 2.95, 4.55, 6.15, 7.65].forEach((px, idx) => addParasolTable(px, y2 + 0.18, idx % 2 === 0 ? 1.85 : 2.15, 0.68));

      // ==== MIRADOR VOLADO IZQUIERDO (Nivel 2/3) + PILAR EN V ====
      box(3.4, 0.22, 2.8, -5.05, 3.42, 0.35, 'concrete', 'structure');
      box(3.26, 0.08, 2.66, -5.05, 3.56, 0.35, 'wood', 'roof');
      beam([-6.72, 4.10, 1.72], [-3.38, 4.10, 1.72], 0.045, 'metal', 'glass');
      beam([-6.72, 4.10, 1.72], [-6.72, 4.10, -1.02], 0.045, 'metal', 'glass');
      for (let bx = -6.65; bx <= -3.45; bx += 0.65) box(0.038, 0.56, 0.038, bx, 3.84, 1.72, 'metal', 'glass');
      addVColumn([-5.55, 0.26, 0.35], [-6.35, 3.34, 1.15], [-4.55, 3.34, -0.35], 0.24);

      // ==== NIVEL 1 (Cota +1.15): Terraza Inferior Volada de Cafetería + Pilares en V ====
      const y1 = 1.12;
      box(4.8, 0.22, 3.6, 1.05, y1, 4.35, 'concrete', 'structure');
      box(4.65, 0.08, 3.45, 1.05, y1 + 0.14, 4.35, 'wood', 'roof');
      beam([-1.32, y1 + 0.72, 6.12], [3.42, y1 + 0.72, 6.12], 0.045, 'metal', 'glass');
      beam([-1.32, y1 + 0.72, 2.58], [-1.32, y1 + 0.72, 6.12], 0.045, 'metal', 'glass');
      beam([3.42, y1 + 0.72, 2.58], [3.42, y1 + 0.72, 6.12], 0.045, 'metal', 'glass');
      for (let bx = -1.25; bx <= 3.35; bx += 0.65) box(0.038, 0.56, 0.038, bx, y1 + 0.44, 6.12, 'metal', 'glass');
      addVColumn([1.05, 0.26, 4.85], [-0.15, y1 - 0.08, 4.05], [2.25, y1 - 0.08, 5.45], 0.22);
      // 3 mesas + parasoles taupe en terraza inferior
      addParasolTable(-0.25, y1 + 0.18, 4.45, 0.66);
      addParasolTable(1.15, y1 + 0.18, 4.05, 0.66);
      addParasolTable(2.35, y1 + 0.18, 4.75, 0.66);

      // ==== ESCALERAS EXTERIORES ESCALONADAS CON PASAMANOS (conectando montaña → N1 → N2 → N3) ====
      addStairRun(-3.85, 0.30, 5.35, y1 + 0.14, 3.25, 1.35, 8, true);   // montaña → llegada
      addStairRun(-2.95, y1 + 0.14, 3.25, y2 + 0.14, 1.35, 1.15, 7, true); // N1 → N2
      addStairRun(-3.55, y2 + 0.14, 1.45, y3 + 0.14, 0.25, 1.10, 9, true); // N2 → Mirador N3
      addStairRun(1.15, y1 + 0.14, 3.15, y2 + 0.14, 2.25, 1.25, 6, true);  // Terraza N1 → Cafetería N2

      // ==== 16 FIGURAS HUMANAS A ESCALA ARQUITECTÓNICA (~1.70 m proporcional) ====
      // Mirador superior N3 (domo + Cristo)
      addScalePerson(-1.45, y3 + 0.19, 1.35, 0.3, 'admire', 0.90, 'personLight', 'personDark');
      addScalePerson(0.75, y3 + 0.19, 1.15, -0.5, 'stand', 0.92, 'personWarm', 'personDark');
      addScalePerson(-0.25, y3 + 0.19, 2.35, 0.0, 'walk', 0.90, 'personDark', 'personLight');
      addScalePerson(-3.65, y3 + 0.19, 0.15, 1.2, 'admire', 0.88, 'personLight', 'personDark');
      addScalePerson(2.85, y3 + 0.19, -0.10, -1.4, 'admire', 0.92, 'personWarm', 'personDark');
      // Mirador volado izquierdo
      addScalePerson(-5.55, 3.60, 0.85, 0.35, 'admire', 0.90, 'personLight', 'personDark');
      addScalePerson(-4.45, 3.60, 0.25, -0.8, 'walk', 0.90, 'personDark', 'personWarm');
      // Pasarela larga cafetería N2
      addScalePerson(1.75, y2 + 0.18, 2.35, -1.2, 'walk', 0.90, 'personWarm', 'personDark');
      addScalePerson(3.35, y2 + 0.18, 1.55, 0.4, 'sit', 0.90, 'personLight', 'personDark');
      addScalePerson(4.85, y2 + 0.18, 2.45, 0.2, 'admire', 0.90, 'personDark', 'personLight');
      addScalePerson(6.55, y2 + 0.18, 1.65, -0.7, 'sit', 0.90, 'personLight', 'personDark');
      addScalePerson(7.85, y2 + 0.18, 2.55, 0.1, 'admire', 0.90, 'personWarm', 'personDark');
      // Terraza inferior N1 + escaleras
      addScalePerson(-0.15, y1 + 0.18, 5.25, 0.25, 'stand', 0.90, 'personLight', 'personDark');
      addScalePerson(1.45, y1 + 0.18, 4.75, -0.4, 'sit', 0.90, 'personWarm', 'personDark');
      addScalePerson(2.55, y1 + 0.18, 3.95, 0.6, 'stand', 0.90, 'personDark', 'personLight');
      addScalePerson(-3.75, 0.72, 4.25, Math.PI, 'walk', 0.90, 'personLight', 'personDark');

      // Paisajismo del mirador en cuadrantes perimetrales (sin tapar escaleras ni vistas)
      for (const [x, z, s, v] of [
        [-6.65, 4.4, 1.25, 0], [5.95, -4.35, 1.35, 1], [-5.8, -4.35, 1.4, 2],
        [-3.25, -4.85, 0.95, 0], [3.55, -4.95, 0.90, 2], [-7.1, -1.65, 1.15, 1]
      ]) plant(x, z, s, 0.29, v);
      for (const [x, z, s, m, fl] of [
        [-5.2, 5.4, 0.82, 'plant2', true], [-2.55, 6.2, 0.72, 'plant3', false],
        [4.55, 5.85, 0.85, 'plant', false], [5.85, 3.85, 0.78, 'plant2', true],
        [-5.75, 2.35, 0.80, 'plant3', false], [4.25, -2.55, 0.84, 'plant2', false]
      ]) bush(x, z, s, 0.29, m, fl);
      for (const [x, z, s] of [
        [-4.95, 4.85, 0.72], [4.15, 5.15, 0.68], [-5.15, -3.15, 0.82], [4.65, -3.25, 0.78]
      ]) rock(x, z, s, 0.29);
    }

    function ensureBloomPipeline() {
      if (bloomReady || !renderer || !bloomAllowed) return bloomReady;
      try {
        const w = Math.max(2, canvas.width || 640);
        const h = Math.max(2, canvas.height || 360);
        const hw = Math.max(2, Math.round(w / 2));
        const hh = Math.max(2, Math.round(h / 2));
        const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
        rtScene = new THREE.WebGLRenderTarget(w, h, rtOpts);
        rtBloomA = new THREE.WebGLRenderTarget(hw, hh, rtOpts);
        rtBloomB = new THREE.WebGLRenderTarget(hw, hh, rtOpts);

        const fullVert = `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `;
        brightMat = new THREE.ShaderMaterial({
          uniforms: { tDiffuse: { value: rtScene.texture }, uThreshold: { value: 0.84 } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform float uThreshold;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(tDiffuse, vUv).rgb;
              float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
              float soft = smoothstep(0.76, 0.96, lum);
              gl_FragColor = vec4(c * soft, 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });
        blurMat = new THREE.ShaderMaterial({
          uniforms: { tDiffuse: { value: rtBloomA.texture }, uDir: { value: new THREE.Vector2(1 / hw, 0) } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform vec2 uDir;
            varying vec2 vUv;
            void main() {
              vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
              sum += texture2D(tDiffuse, vUv + uDir * 1.384615).rgb * 0.316216;
              sum += texture2D(tDiffuse, vUv - uDir * 1.384615).rgb * 0.316216;
              sum += texture2D(tDiffuse, vUv + uDir * 3.230769).rgb * 0.070270;
              sum += texture2D(tDiffuse, vUv - uDir * 3.230769).rgb * 0.070270;
              gl_FragColor = vec4(sum, 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });
        compMat = new THREE.ShaderMaterial({
          uniforms: { tScene: { value: rtScene.texture }, tBloom: { value: rtBloomA.texture }, uStrength: { value: 0.28 } },
          vertexShader: fullVert,
          fragmentShader: `
            uniform sampler2D tScene;
            uniform sampler2D tBloom;
            uniform float uStrength;
            varying vec2 vUv;
            void main() {
              // No duplicate ACES/gamma pass — rtScene is already ACES+sRGB encoded by Three.js
              vec3 col = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uStrength;
              gl_FragColor = vec4(col / (vec3(1.0) + col * 0.14), 1.0);
            }
          `,
          depthWrite: false, depthTest: false
        });

        bloomQuadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        bloomQuadScene = new THREE.Scene();
        bloomQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat);
        bloomQuadScene.add(bloomQuad);
        bloomReady = true;
      } catch (err) {
        bloomReady = false;
        bloomAllowed = false;
      }
      return bloomReady;
    }

    function resizeBloomTargets() {
      if (!bloomReady || !rtScene) return;
      const w = Math.max(2, canvas.width || 640);
      const h = Math.max(2, canvas.height || 360);
      const hw = Math.max(2, Math.round(w / 2));
      const hh = Math.max(2, Math.round(h / 2));
      rtScene.setSize(w, h);
      rtBloomA.setSize(hw, hh);
      rtBloomB.setSize(hw, hh);
    }

    function clearNightLights() {
      if (nightGroup && scene) {
        scene.remove(nightGroup);
        nightGroup = null;
      }
      ['cross', 'glass', 'darkGlass', 'domeGlass', 'window', 'water', 'waterWall', 'interior', 'cream', 'ledWarm', 'carHeadlight', 'carTaillight'].forEach(k => {
        const m = mats[k];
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
      if (!scene) return;
      nightGroup = new THREE.Group();
      const addPt = (hex, intensity, dist, x, y, z) => {
        const l = new THREE.PointLight(hex, intensity, dist, 1.5);
        l.position.set(x, y, z);
        nightGroup.add(l);
      };
      const setEm = (k, hex, intensity) => {
        const m = mats[k];
        if (!m || !m.emissive) return;
        if (!origEmissive[k]) origEmissive[k] = { c: m.emissive.clone(), i: m.emissiveIntensity || 0 };
        m.emissive.setHex(hex);
        m.emissiveIntensity = intensity;
      };

      if (key === 'cerro') {
        // Gentle warm glow on Christ/Cross (never blows out Bloom), dome, galleries & café parasols
        setEm('cross', 0xffe8cb, 0.34);
        setEm('domeGlass', 0xffbe6b, 0.48);
        setEm('glass', 0xffba68, 0.38);
        setEm('waterWall', 0x1ea7c8, 0.44);
        setEm('cream', 0x3b2c1a, 0.06);
        // Dedicated upward warm spotlights washing the sculpted Christ & monumental Cross
        const spotL = new THREE.SpotLight(0xffe0b2, 2.2, 20, Math.PI / 5, 0.55, 1.3);
        spotL.position.set(-1.95, 6.2, 1.65);
        spotL.target.position.set(-0.35, 9.6, -1.55);
        nightGroup.add(spotL);
        nightGroup.add(spotL.target);
        const spotR = new THREE.SpotLight(0xffe0b2, 1.8, 18, Math.PI / 5, 0.60, 1.3);
        spotR.position.set(1.25, 6.2, 1.65);
        spotR.target.position.set(-0.35, 9.6, -1.55);
        nightGroup.add(spotR);
        nightGroup.add(spotR.target);
        // Warm glow inside central glass dome, cafés & intermediate galleries
        addPt(0xffc67d, 2.0, 9, -0.35, 4.45, 0.15);
        addPt(0xffb86c, 1.7, 11, 1.35, 2.8, 1.95);
        addPt(0xffb86c, 1.7, 11, 4.55, 2.8, 1.95);
        addPt(0xffb86c, 1.5, 9, 1.05, 1.85, 4.35);
        addPt(0x28b8db, 1.4, 8, -1.85, 1.5, 1.65);
      } else if (key === 'charta') {
        setEm('glass', 0xffb866, 0.40);
        setEm('window', 0xffc680, 0.68);
        setEm('interior', 0xffb45c, 0.28);
        setEm('water', 0x14b8d4, 0.70);
        addPt(0xffb86c, 2.4, 12, -0.5, 5.4, 0.4);
        addPt(0xffb466, 1.8, 10, -0.2, 3.1, 0.2);
        addPt(0x1fd0ee, 2.0, 7, 1.22, 3.05, 0.81);
      } else if (key === 'ruitoque') {
        // Warm 2700K interiors, glowing pergola LED slats, green-wall uplights & turquoise underwater pool glow
        setEm('ledWarm', 0xffc878, 1.85);
        setEm('glass', 0xffc272, 0.52);
        setEm('darkGlass', 0xffbe6e, 0.48);
        setEm('interior', 0xffb860, 0.52);
        setEm('water', 0x16c6e0, 0.92);
        setEm('carHeadlight', 0xfff0d4, 1.45);
        setEm('carTaillight', 0xff2820, 1.55);
        addPt(0xffc67d, 3.0, 13, 0.2, 2.0, 0.2);       // Level 1 social interior
        addPt(0xffc070, 2.8, 12, -1.8, 2.05, -0.95);  // Warm rear living/dining glowing out open sliding doors
        addPt(0xffbe74, 2.6, 12, -3.5, 4.7, 0.2);     // Level 2 master cantilever interior
        addPt(0xffc878, 3.0, 11.5, 0.8, 2.95, 2.95);  // Strong warm glow under front pergola slats
        addPt(0xffb866, 2.1, 9.5, -3.5, 2.7, 0.4);    // Carport ceiling glow under cantilever
        addPt(0xffc272, 2.5, 8.5, 2.9, 1.25, 2.45);   // Green wall Block 1 uplight
        addPt(0xffc272, 2.2, 8.0, 5.1, 1.15, 1.65);   // Green wall Block 2 uplight
        addPt(0xffc272, 2.0, 7.5, 6.75, 1.15, -0.7);  // Green wall Block 2 side uplight
        addPt(0xffbc70, 1.8, 8.5, -1.9, 1.6, 2.5);    // Stone wall & driveway grazing glow
        addPt(0x1cd2f0, 3.2, 12, 2.0, 1.35, -4.62);   // Underwater turquoise pool glow
        addPt(0xffba6c, 2.4, 10, -1.7, 2.9, -3.2);    // Rear terrace pergola warm wash
      }
      scene.add(nightGroup);
    }

    // ---- Instanced Architectural Context Ring (3D / BIM translucent / CAD faint wireframe) ----
    function mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function disposeContext() {
      if (contextGroup && scene) scene.remove(contextGroup);
      if (contextCadGroup && scene) scene.remove(contextCadGroup);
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
      const showSite = !!layerStates.site;
      const isCad = mode === 'CAD';
      const isBim = mode === 'BIM';
      const is3dNight = isNight && mode === '3D';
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
      if (!renderer || !scene) return;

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
        const hFn = (x, z) => {
          const d = Math.max(0, padDist(x, z, 9.6, 7.8, 0, 0.15));
          const blend = smoothstep(0.2, 4.4, d);
          const slope = -z * 0.095 - x * 0.04;
          const wave = Math.sin(x * 0.13) * 0.75 + Math.cos(z * 0.12) * 0.7 + Math.sin((x + z) * 0.08) * 0.45;
          const r = Math.hypot(x, z);
          return -0.24 + (slope + wave) * blend - Math.max(0, r - 30) * 0.045;
        };
        const cFn = (x, z, r) => {
          const n = 0.5 + 0.5 * Math.sin(x * 0.18 + Math.cos(z * 0.14) * 1.6);
          const inner = blendHex(0x46583b, 0x526243, n);
          const mid = blendHex(0x3f5038, 0x4f5f42, n * 0.85);
          const tMid = smoothstep(5.5, 16, r);
          const tEdge = smoothstep(26, 54, r);
          return blendHex(blendHex(inner, mid, tMid), 0x5b6a58, tEdge);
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
          for (let j = 0; j < n && trk.length < 110; j++) {
            const ox = (rand() - 0.5) * 6.5, oz = (rand() - 0.5) * 6.5;
            const x = hx + ox, z = hz + oz;
            if (padDist(x, z, 9.6, 7.8, 0, 0.15) < 1.35) continue;
            if (x > 1 && z > 2 && Math.hypot(x, z) < 14.5) continue;
            const s = 0.65 + rand() * 1.15;
            const y = hFn(x, z);
            const lean = (rand() - 0.5) * 0.14;
            trk.push(composeMat(x, y + 0.72 * s, z, 0.12 * s, 1.55 * s, 0.12 * s, 0, rand() * 6.28, lean));
            // 3 overlapping slightly tilted organic foliage lobes per tree
            crown.push(composeMat(x, y + 1.8 * s, z, 1.05 * s, 0.85 * s, 0.98 * s, rand() * 0.3, rand() * 6.28, rand() * 0.3));
            crown.push(composeMat(x + (rand() - 0.5) * 0.4 * s, y + 2.55 * s, z + (rand() - 0.5) * 0.4 * s, 0.82 * s, 0.78 * s, 0.78 * s, rand() * 0.3, rand() * 6.28, rand() * 0.3));
            crown.push(composeMat(x + (rand() - 0.5) * 0.25 * s, y + 3.15 * s, z + (rand() - 0.5) * 0.25 * s, 0.55 * s, 0.55 * s, 0.52 * s, rand() * 0.3, rand() * 6.28, rand() * 0.3));
          }
          // Clustered undergrowth mounds around each grove
          for (let j = 0; j < 4 && shrubs.length < 72; j++) {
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
        const pinePalette = [0x3c4f3b, 0x4a5c46, 0x334433, 0x586951];
        addInst(new THREE.CylinderGeometry(0.55, 1, 1, 6), trk, dayTrunk, nightTrunk, bimFoliage, 'foliage', true, false, 0);
        addInst(makeFacetedCrownGeo(0.95, 11), crown, mkMat(0xffffff, { roughness: 0.94, flatShading: true }), mkMat(0x4b5c58, { roughness: 0.96, flatShading: true }), bimFoliage, 'foliage', true, true, 0, pinePalette);
        addInst(makeFacetedCrownGeo(0.7, 17), shrubs, mkMat(0xffffff, { roughness: 0.95, flatShading: true }), mkMat(0x465a52, { roughness: 0.97, flatShading: true }), bimFoliage, 'prop', false, true, 0, pinePalette);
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
          const inner = blendHex(0x47593d, 0x546446, n);
          const mid = blendHex(0x405139, 0x4e5e44, n * 0.8);
          const tMid = smoothstep(8.5, 19, r);
          const tEdge = smoothstep(28, 54, r);
          return blendHex(blendHex(inner, mid, tMid), 0x5a6957, tEdge);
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
          const inner = blendHex(0x49583c, 0x415037, n);
          const outer = blendHex(0x405039, 0x4e5d46, n * 0.7);
          const tMid = smoothstep(7, 19, r);
          const tEdge = smoothstep(26, 54, r);
          return blendHex(blendHex(inner, outer, tMid), 0x596756, tEdge);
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
        const andeanPalette = [0x435641, 0x52644e, 0x384937, 0x5f6f58];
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

      scene.add(contextGroup);
      scene.add(contextCadGroup);
      applyContextMode();
    }

    function applyLightingAndNight() {
      if (!ready || !scene) return;
      const is3dNight = isNight && mode === '3D';
      const isCad = mode === 'CAD';
      const isBim = mode === 'BIM';
      scene.background.copy(isCad ? cadBgColor : (isBim ? bimBgColor : (is3dNight ? nightBgColor : studioBgColor)));
      scene.fog.color.copy(scene.background);
      if (scene.fog.isFogExp2) {
        scene.fog.density = isCad ? 0.016 : (isBim ? 0.020 : (is3dNight ? 0.026 : 0.0115));
      }
      if (skyDome && skyDome.material && skyDome.material.uniforms) {
        skyDome.visible = !isCad && !isBim;
        if (is3dNight) {
          skyDome.material.uniforms.uZenith.value.setHex(0x03060d);
          skyDome.material.uniforms.uHorizon.value.copy(nightBgColor);
          skyDome.material.uniforms.uBottom.value.setHex(0x050911);
        } else {
          skyDome.material.uniforms.uZenith.value.copy(dayZenithColor);
          skyDome.material.uniforms.uHorizon.value.copy(studioBgColor);
          skyDome.material.uniforms.uBottom.value.copy(dayBottomColor);
        }
      }

      if (hemiLight && keyLight && fillLight) {
        if (is3dNight) {
          hemiLight.color.setHex(0x284168);
          hemiLight.groundColor.setHex(0x0c1118);
          hemiLight.intensity = 0.55;
          keyLight.color.setHex(0x6d8ec9);
          keyLight.intensity = 0.96;
          fillLight.color.setHex(0x1d3150);
          fillLight.intensity = 0.28;
          if (renderer) renderer.toneMappingExposure = 1.12;
          if (grid && grid.material) grid.material.opacity = 0.14;
          buildNightLightsFor(active);
        } else {
          hemiLight.color.setHex(0xf7fbff);
          hemiLight.groundColor.setHex(0x6d776a);
          hemiLight.intensity = 0.92;
          keyLight.color.setHex(0xfff5e4);
          keyLight.intensity = 1.65;
          fillLight.color.setHex(0x9fc4e2);
          fillLight.intensity = 0.48;
          if (renderer) renderer.toneMappingExposure = 1.0;
          if (grid && grid.material) grid.material.opacity = isCad ? 0.72 : 0.14;
          clearNightLights();
        }
      }
      bloomActive = is3dNight && !!renderer && ensureBloomPipeline();
      for (const p of meshes) {
        if (p.nightOnly) {
          p.obj.visible = layerStates[p.layer] && is3dNight;
          if (p.edges) p.edges.visible = false;
        }
      }
      applyContextMode();
      needDraw = true;
    }

    function applyMode() {
      if (!ready) return;
      const isCad = mode === 'CAD';
      // Hide flat studio ground & grid squares in 3D so continuous organic terrain replaces them cleanly
      ground.visible = false;
      grid.visible = isCad || mode === 'BIM';

      if (!cadFillMat) {
        cadFillMat = new THREE.MeshBasicMaterial({ color: 0x0a161f, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
      }

      for (const p of meshes) {
        if (p.nightOnly) {
          p.obj.visible = layerStates[p.layer] && mode === '3D' && isNight;
          if (p.edges) p.edges.visible = false;
          continue;
        }
        p.obj.visible = layerStates[p.layer];
        if (isCad) {
          if (p.isFoliage || p.cadQuiet) {
            // Keep CAD clean and readable without dense foliage/figure wireframe clutter
            p.obj.visible = false;
            if (p.edges) p.edges.visible = false;
          } else {
            p.obj.material = cadFillMat;
            p.obj.castShadow = false;
            if (p.edges) {
              p.edges.visible = true;
              p.edges.material.color.setHex(cadLineColor(p.layer));
              p.edges.material.opacity = p.layer === 'site' ? 0.42 : 0.92;
            }
          }
        } else if (mode === 'BIM') {
          if (p.isFoliage) {
            // Hide trees/palms/shrubs/3D green-wall leaves in BIM for clean volumetric read
            p.obj.visible = false;
            if (p.edges) p.edges.visible = false;
            continue;
          }
          if (p.isPerson) {
            if (!bimPersonMat) {
              bimPersonMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.7, metalness: 0.05, transparent: true, opacity: 0.62, depthWrite: false });
            }
            p.obj.material = bimPersonMat;
            p.obj.castShadow = false;
            if (p.edges) p.edges.visible = false;
            continue;
          }
          if (!BIM[p.layer]) {
            BIM[p.layer] = new THREE.MeshStandardMaterial({
              color: { structure: 0xf4771b, glass: 0x56a8c4, roof: 0x3b6f8c, site: 0x5c7f62 }[p.layer],
              roughness: 0.56,
              metalness: 0.12,
              transparent: p.layer === 'glass',
              opacity: p.layer === 'glass' ? 0.46 : 1,
              depthWrite: p.layer !== 'glass'
            });
          }
          p.obj.material = BIM[p.layer];
          if (p.edges) {
            p.edges.visible = p.layer !== 'site';
            p.edges.material.color.setHex(0xffffff);
            p.edges.material.opacity = 0.26;
          }
          p.obj.castShadow = p.layer !== 'glass';
        } else {
          p.obj.material = p.original;
          p.obj.castShadow = p.mat !== 'glass' && p.mat !== 'darkGlass' && p.mat !== 'curtain' && p.mat !== 'domeGlass' && p.mat !== 'water' && p.mat !== 'waterWall' && p.mat !== 'ledWarm' && p.mat !== 'carHeadlight' && p.mat !== 'carTaillight';
          if (p.edges) p.edges.visible = false;
        }
      }
      applyLightingAndNight();
    }

    function build(key) {
      active = specs[key] ? key : 'cerro';
      if (!ready) return;
      if (meshGroup) {
        scene.remove(meshGroup);
        for (const p of meshes) {
          if (p.obj && p.obj.geometry) p.obj.geometry.dispose();
          if (p.edges) {
            p.edges.geometry.dispose();
            p.edges.material.dispose();
          }
        }
      }
      meshGroup = new THREE.Group();
      scene.add(meshGroup);
      meshes = [];
      ({ charta: chalet, ruitoque, cerro }[active])();
      buildContext(active);
      builtKey = active;
      reset();
      applyMode();
    }

    function cameraUpdate() {
      if (!ready) return;
      const t = vec(specs[active].target);
      camera.position.set(
        t.x + distance * Math.cos(pitch) * Math.sin(yaw),
        t.y + distance * Math.sin(pitch),
        t.z + distance * Math.cos(pitch) * Math.cos(yaw)
      );
      camera.lookAt(t);
      needDraw = true;
    }

    function size() {
      if (!ready) return;
      const r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const rw = Math.round(r.width), rh = Math.round(r.height);
      if (renderer) {
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.setSize(rw, rh, false);
        resizeBloomTargets();
      } else {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(rw * dpr);
        canvas.height = Math.round(rh * dpr);
      }
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      needDraw = true;
    }

    function reset() {
      const s = specs[active];
      yaw = s.yaw;
      pitch = 0.37;
      distance = s.distance;
      const w = canvas.clientWidth || (canvas.parentElement ? canvas.parentElement.clientWidth : 0);
      if (w > 0 && w < 480) distance *= 1.32;
      cameraUpdate();
    }

    // Software CPU fallback for environments without WebGL
    function renderCPU() {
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
        personWarm: [158, 140, 120], towel: [242, 239, 233], cushion: [220, 213, 199],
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
    }

    function renderFrame() {
      if (!renderer) { renderCPU(); return; }
      if (bloomActive && bloomReady && rtScene && rtBloomA && rtBloomB) {
        const hw = Math.max(2, rtBloomA.width), hh = Math.max(2, rtBloomA.height);
        renderer.setRenderTarget(rtScene);
        renderer.render(scene, camera);

        bloomQuad.material = brightMat;
        brightMat.uniforms.tDiffuse.value = rtScene.texture;
        renderer.setRenderTarget(rtBloomA);
        renderer.render(bloomQuadScene, bloomQuadCam);

        bloomQuad.material = blurMat;
        blurMat.uniforms.tDiffuse.value = rtBloomA.texture;
        blurMat.uniforms.uDir.value.set(1 / hw, 0);
        renderer.setRenderTarget(rtBloomB);
        renderer.render(bloomQuadScene, bloomQuadCam);

        blurMat.uniforms.tDiffuse.value = rtBloomB.texture;
        blurMat.uniforms.uDir.value.set(0, 1 / hh);
        renderer.setRenderTarget(rtBloomA);
        renderer.render(bloomQuadScene, bloomQuadCam);

        bloomQuad.material = compMat;
        compMat.uniforms.tScene.value = rtScene.texture;
        compMat.uniforms.tBloom.value = rtBloomA.texture;
        renderer.setRenderTarget(null);
        renderer.render(bloomQuadScene, bloomQuadCam);
      } else {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
    }

    function tick() {
      if (!isActive || !ready) { rafId = null; return; }
      rafId = requestAnimationFrame(tick);
      if (needDraw) {
        needDraw = false;
        renderFrame();
      }
    }

    function setActive(flag) {
      isActive = !!flag;
      if (isActive) {
        if (!ensureInitialized()) return;
        if (builtKey !== active) build(active);
        size();
        needDraw = true;
        if (!rafId) rafId = requestAnimationFrame(tick);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function zoomBy(mult) {
      if (!ready) return;
      distance = Math.max(specs[active].distance * 0.52, Math.min(specs[active].distance * 2, distance * mult));
      cameraUpdate();
    }

    function getDiagnostics() {
      const r = canvas.getBoundingClientRect();
      return {
        initialized,
        engine: initialized ? (renderer ? 'webgl' : 'cpu') : 'lazy-paused',
        antialias: true,
        dpr: Math.min(devicePixelRatio || 1, 2),
        cssW: Math.round(r.width),
        cssH: Math.round(r.height),
        bufW: canvas.width,
        bufH: canvas.height,
        maxAnisotropy: renderer ? renderer.capabilities.getMaxAnisotropy() : 1,
        nightMode: isNight,
        bloomActive: bloomActive && bloomReady,
        contextInstances: contextInstanceCount,
        contextMeshes: contextItems.length
      };
    }

    return {
      setModel(key) {
        active = specs[key] ? key : 'cerro';
        if (ready && isActive) build(active);
      },
      setMode(m) {
        mode = m;
        if (ready) applyMode();
      },
      setNightMode(flag) {
        isNight = !!flag;
        if (ready) applyLightingAndNight();
      },
      setLayer(k, v) {
        layerStates[k] = v;
        if (ready) applyMode();
      },
      setActive,
      reset,
      zoom: zoomBy,
      rotate(delta) { if (!ready) return; yaw += delta; cameraUpdate(); },
      resize: size,
      getDiagnostics
    };
  }

  window.initBuenSitioStudio3D = initStudio3D;
})();
