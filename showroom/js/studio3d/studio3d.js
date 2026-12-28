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
        distance: 21,
        target: [-0.4, 2.9, 0.4],
        yaw: 0.4,
        pitch: 0.24
      },
      ruitoque: {
        name: 'Ruitoque Ocean House',
        desc: 'Vivienda contemporánea en voladizo con piedra laja, pérgola frontal listonada con LED, muros verdes 3D, garaje con columnas en V y terraza trasera con piscina.',
        distance: 20.5,
        target: [-0.1, 2.25, 0.65],
        yaw: 0.44,
        narrow: 1.55
      },
      cerro: {
        name: 'Cerro de la Cruz',
        desc: 'Parque temático y mirador escalonado en Manaure con Cristo monumental sobre pedestal, domo de vidrio, columnas tipo árbol, terraza de cafetería con parasoles y personas a escala.',
        distance: 29.0,
        target: [0.7, 6.1, 0.4],
        yaw: 0.36,
        pitch: 0.24,
        narrow: 1.6
      }
    };

    let active = 'cerro';
    let builtKey = null;
    let mode = '3D';
    let layerStates = { structure: true, glass: true, roof: true, site: true };
    let renderer = null, scene = null, camera = null, meshGroup = null, grid = null, ground = null, skyDome = null;
    let yaw = 0.68, pitch = 0.30, distance = 29.0, drag = null, ready = false, initialized = false;
    let mats = {}, meshes = [], needDraw = true;
    let cadBgColor, studioBgColor, bimBgColor, dayZenithColor, dayBottomColor;
    let isActive = false, rafId = null;
    let isNight = false, nightBgColor = null;
    let hemiLight = null, keyLight = null, fillLight = null;
    let bloomActive = false;
    const BIM = {};
    let bimPersonMat = null;
    let cadFillMat = null;
    let resizeObs = null;

    // Acceso de los módulos al estado vigente del visor
    const host = {
      get canvas() { return canvas; },
      get renderer() { return renderer; },
      get scene() { return scene; },
      get meshGroup() { return meshGroup; },
      get meshes() { return meshes; },
      get mats() { return mats; },
      get mode() { return mode; },
      get isNight() { return isNight; },
      get layerStates() { return layerStates; }
    };
    const BS = window.BuenSitioStudio3D;
    const kit = BS.createGeometryKit(host);
    const { vec, cadLineColor } = kit;
    const context = BS.createContext(host, kit);
    const nightLights = BS.createNightLights(host);
    const bloom = BS.createBloom(host);

    function bindCanvasEvents() {
      // Un dedo (o el ratón) gira; dos dedos acercan y alejan
      const touches = new Map();
      let gap = 0;
      canvas.addEventListener('pointerdown', e => {
        if (!ready || !isActive) return;
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        drag = touches.size === 1 ? [e.clientX, e.clientY] : null;
        gap = 0;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!isActive || !touches.has(e.pointerId)) return;
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size === 2) {
          const [a, b] = [...touches.values()];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (gap && d) zoomBy(gap / d);
          gap = d;
          return;
        }
        if (!drag) return;
        yaw -= (e.clientX - drag[0]) * 0.008;
        pitch = Math.max(0.11, Math.min(1.15, pitch + (e.clientY - drag[1]) * 0.007));
        drag = [e.clientX, e.clientY];
        cameraUpdate();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => canvas.addEventListener(n, e => {
        touches.delete(e.pointerId);
        gap = 0;
        drag = touches.size === 1 ? [...touches.values()][0] : null;
      }));
      canvas.addEventListener('wheel', e => {
        if (!ready || !isActive) return;
        e.preventDefault();
        zoomBy(Math.exp(e.deltaY * 0.0008));
      }, { passive: false });
      // El visor solo dibuja cuando algo cambia: al recuperar el contexto WebGL hay que pedirlo
      canvas.addEventListener('webglcontextrestored', () => { needDraw = true; });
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
        const shadowSize = (typeof window !== 'undefined' && window.innerWidth < 768) ? 1024 : 2048;
        keyLight.shadow.mapSize.set(shadowSize, shadowSize);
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
          bloom.allow(maxTex >= 4096 && !/Mobi|Android/i.test(navigator.userAgent || ''));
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

        mats = BS.createMaterials(renderer);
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
          {
            // Hora azul como el render nocturno: cielo y ladera se siguen leyendo
            scene.background.setHex(0x1b2c52);
            scene.fog.color.setHex(0x1b2c52);
            scene.fog.density = 0.016;
            if (skyDome && skyDome.material.uniforms) {
              skyDome.material.uniforms.uZenith.value.setHex(0x0a1836);
              skyDome.material.uniforms.uHorizon.value.setHex(0x2c416e);
              skyDome.material.uniforms.uBottom.value.setHex(0x101a30);
            }
            hemiLight.color.setHex(0x6c8ac8);
            hemiLight.groundColor.setHex(0x283020);
            hemiLight.intensity = 0.8;
            keyLight.color.setHex(0x8ea8e0);
            keyLight.intensity = 0.75;
            fillLight.color.setHex(0x3a527c);
            fillLight.intensity = 0.35;
            if (renderer) renderer.toneMappingExposure = active === 'ruitoque' ? 1.0 : 1.25;
          }
          nightLights.build(active);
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
          nightLights.clear();
          {
            // Sol de tarde más marcado (las tres maquetas) para que materiales y volúmenes no se laven
            hemiLight.intensity = 0.62;
            keyLight.color.setHex(0xffe6bd);
            keyLight.intensity = 2.05;
            fillLight.intensity = 0.3;
            if (renderer) renderer.toneMappingExposure = active === 'charta' ? 0.9 : 0.8;
          }
        }
      }
      bloomActive = is3dNight && !!renderer && bloom.ensure();
      for (const p of meshes) {
        if (p.nightOnly) {
          p.obj.visible = layerStates[p.layer] && is3dNight;
          if (p.edges) p.edges.visible = false;
        }
      }
      context.applyMode();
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
      if (keyLight) {
        const ext = active === 'charta' ? 17 : 24, cam = keyLight.shadow.camera;
        cam.left = cam.bottom = -ext;
        cam.right = cam.top = ext;
        cam.updateProjectionMatrix();
      }
      BS.models[active]({ ...kit, renderer, meshes });
      context.build(active);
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
        bloom.resize();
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
      pitch = s.pitch || 0.37;
      distance = s.distance;
      const w = canvas.clientWidth || (canvas.parentElement ? canvas.parentElement.clientWidth : 0);
      if (w > 0 && w < 480) distance *= s.narrow || 1.32;
      cameraUpdate();
    }

    function renderFrame() {
      if (!renderer) {
        BS.renderCPU({ canvas, cpu, mode, layerStates, scene, camera, meshGroup, vec, meshes, isNight });
        return;
      }
      if (bloomActive && bloom.render(scene, camera)) return;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    function tick() {
      if (!isActive || !ready) { rafId = null; return; }
      rafId = requestAnimationFrame(tick);
      if (needDraw) {
        needDraw = false;
        renderFrame();
      }
    }

    function disposeActiveModel() {
      if (meshGroup) {
        scene.remove(meshGroup);
        for (const p of meshes) {
          if (p.obj && p.obj.geometry) p.obj.geometry.dispose();
          if (p.edges) {
            p.edges.geometry.dispose();
            p.edges.material.dispose();
          }
        }
        meshGroup = null;
        meshes = [];
      }
      if (context && context.dispose) context.dispose();
      if (bloom && bloom.dispose) bloom.dispose();
      builtKey = null;
    }

    function setActive(flag) {
      isActive = !!flag;
      if (isActive) {
        if (!ensureInitialized()) return;
        if (builtKey !== active) build(active);
        size();
        needDraw = true;
        if (!rafId && !document.hidden) rafId = requestAnimationFrame(tick);
      } else {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (ready) disposeActiveModel();
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      } else if (isActive && ready && !rafId) {
        needDraw = true;
        rafId = requestAnimationFrame(tick);
      }
    });

    canvas.addEventListener('webglcontextlost', () => {
      if (bloom && bloom.dispose) bloom.dispose();
    });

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
        bloomActive: bloomActive && bloom.ready,
        contextInstances: context.instances,
        contextMeshes: context.meshes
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
