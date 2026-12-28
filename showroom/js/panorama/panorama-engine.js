/* Buen Sitio — motor panorama 360 (WebGL) */
(function (BS) {
  'use strict';
  BS.createPanorama = function (ctx) {
    const S = ctx.S;
    const { $, root, prefersReduced, isMobileMQ, sceneById, shell, hotspotsLayer, decodedImgCache, loadDecodedImage, cancelIdlePreload } = ctx;

    // WebGL cleanup for panorama360 (replaces canvas element on dispose so subsequent WebGL re-entry never hits permanent loseContext)
    function disposePano() {
      S.panoSceneLoadToken++;
      cancelIdlePreload();
      S.isTransitioning = false;
      S.panoTransAlpha = 0;
      S.panoIsLive = false;
      S.panoActiveScene = null;
      if (S.panoRaf) { cancelAnimationFrame(S.panoRaf); S.panoRaf = null; }
      if (S.dayTexCache) { try { S.dayTexCache.dispose(); } catch (e) {} S.dayTexCache = null; }
      if (S.nightTexCache) { try { S.nightTexCache.dispose(); } catch (e) {} S.nightTexCache = null; }
      S.currentNightSrcLoaded = null;
      if (S.panoPrevRT) { try { S.panoPrevRT.dispose(); } catch (e) {} S.panoPrevRT = null; }
      if (S.panoFadeQuad) {
        if (S.panoFadeQuad.geometry) try { S.panoFadeQuad.geometry.dispose(); } catch (e) {}
        S.panoFadeQuad = null;
      }
      if (S.panoFadeMat) { try { S.panoFadeMat.dispose(); } catch (e) {} S.panoFadeMat = null; }
      S.panoFadeScene = null; S.panoFadeCam = null;
      if (S.panoSphere) {
        if (S.panoSphere.material) {
          if (S.panoSphere.material.uniforms && S.panoSphere.material.uniforms.uDayTex && S.panoSphere.material.uniforms.uDayTex.value) {
            try { S.panoSphere.material.uniforms.uDayTex.value.dispose(); } catch (e) {}
          }
          if (S.panoSphere.material.map) S.panoSphere.material.map.dispose();
          S.panoSphere.material.dispose();
        }
        if (S.panoSphere.geometry) S.panoSphere.geometry.dispose();
        S.panoSphere = null;
      }
      S.panoUniforms = null;
      if (S.panoRenderer) {
        try {
          S.panoRenderer.dispose();
          const ext = S.panoRenderer.getContext && S.panoRenderer.getContext().getExtension('WEBGL_lose_context');
          if (ext) ext.loseContext();
        } catch (e) {}
        S.panoRenderer = null;
      }
      S.panoScene = null; S.panoCamera = null;
      if (S.panoCanvas && S.panoCanvas.parentNode) {
        const fresh = document.createElement('canvas');
        fresh.className = 'sr-pano-canvas';
        fresh.hidden = true;
        S.panoCanvas.parentNode.replaceChild(fresh, S.panoCanvas);
        S.panoCanvas = fresh;
      } else if (S.panoCanvas) {
        S.panoCanvas.hidden = true;
      }
      const loadingEl = $('.sr-loading-overlay');
      if (loadingEl) loadingEl.hidden = true;
    }

    function syncPanoSize() {
      if (!S.panoRenderer || !S.panoCamera) return;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      const rectEl = isFs ? shell : shell;
      const r = rectEl.getBoundingClientRect();
      const fallR = r.width >= 2 && r.height >= 2 ? r : root.getBoundingClientRect();
      if (fallR.width < 2 || fallR.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.round(fallR.width), rh = Math.round(fallR.height);
      S.panoRenderer.setPixelRatio(dpr);
      S.panoRenderer.setSize(rw, rh, false);
      S.panoCamera.aspect = Math.max(0.45, rw / Math.max(1, rh));
      S.panoCamera.updateProjectionMatrix();
      if (S.panoScene && S.viewState === 'scene' && S.panoIsLive) {
        S.panoCamera.rotation.set(S.pPitch, S.pYaw, 0, 'YXZ');
        S.panoRenderer.render(S.panoScene, S.panoCamera);
        const sc = S.panoActiveScene || sceneById(S.currentSceneId);
        if (sc) updatePanoHotspots(sc);
      }
      const maxAniso = S.panoRenderer.capabilities.getMaxAnisotropy ? S.panoRenderer.capabilities.getMaxAnisotropy() : 1;
      const maxTex = S.panoRenderer.capabilities.maxTextureSize || 0;
      const hasNight = S.panoUniforms ? S.panoUniforms.uHasNightTex.value > 0.5 : false;
      shell.dataset.renderDiag = `${S.panoCanvas.width}x${S.panoCanvas.height} css=${rw}x${rh} dpr=${dpr} maxTex=${maxTex} aniso=${maxAniso} fs=${isFs} night=${S.isNightMode} nightTex=${hasNight} cache=${decodedImgCache.size}`;
    }

    function makePanoTexture(img, maxAniso) {
      const t = new THREE.Texture(img);
      t.encoding = THREE.LinearEncoding;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.anisotropy = maxAniso;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.needsUpdate = true;
      if (S.panoRenderer && S.panoRenderer.initTexture) {
        try { S.panoRenderer.initTexture(t); } catch (e) {}
      }
      return t;
    }

    function ensureNightTextureLoaded(scene) {
      if (!scene || !scene.nightSrc || !S.panoUniforms || !S.panoRenderer) return;
      if (S.currentNightSrcLoaded === scene.nightSrc && S.nightTexCache) return;
      const targetSrc = scene.nightSrc;
      S.currentNightSrcLoaded = targetSrc;
      loadDecodedImage(targetSrc).then(img => {
        if (!S.panoRenderer || !S.panoUniforms || S.currentNightSrcLoaded !== targetSrc) return;
        const maxAniso = S.panoRenderer.capabilities.getMaxAnisotropy ? S.panoRenderer.capabilities.getMaxAnisotropy() : 1;
        const nt = makePanoTexture(img, maxAniso);
        if (S.nightTexCache && S.nightTexCache !== nt) { try { S.nightTexCache.dispose(); } catch (e) {} }
        S.nightTexCache = nt;
        S.panoUniforms.uNightTex.value = nt;
        S.panoUniforms.uHasNightTex.value = 1.0;
        syncPanoSize();
        if (S.panoIsLive && S.panoScene && S.panoCamera) S.panoRenderer.render(S.panoScene, S.panoCamera);
      }).catch(() => {
        if (S.currentNightSrcLoaded === targetSrc) S.currentNightSrcLoaded = null;
      });
    }

    function dirFromYawPitch(yawDeg, pitchDeg) {
      const yr = ((yawDeg || 0) * Math.PI) / 180;
      const pr = ((pitchDeg || 0) * Math.PI) / 180;
      return new THREE.Vector3(-Math.sin(yr) * Math.cos(pr), Math.sin(pr), -Math.cos(yr) * Math.cos(pr)).normalize();
    }

    function buildLightUniformArrays(scene) {
      const nl = scene.nightLights || [];
      const lDirs = [new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1)];
      const lCols = [new THREE.Vector3(1.0,0.78,0.52), new THREE.Vector3(1.0,0.78,0.52), new THREE.Vector3(1.0,0.78,0.52), new THREE.Vector3(1.0,0.78,0.52)];
      const lParams = [new THREE.Vector2(0.45,0.0), new THREE.Vector2(0.45,0.0), new THREE.Vector2(0.45,0.0), new THREE.Vector2(0.45,0.0)];
      for (let i = 0; i < Math.min(4, nl.length); i++) {
        const item = nl[i];
        lDirs[i] = dirFromYawPitch(item.yaw, item.pitch);
        const col = new THREE.Color(item.color || 0xffc987);
        lCols[i].set(col.r, col.g, col.b);
        lParams[i].set(typeof item.radius === 'number' ? item.radius : 0.48, typeof item.intensity === 'number' ? item.intensity : 0.65);
      }
      return { count: Math.min(4, nl.length), lDirs, lCols, lParams };
    }

    function ensurePanoEngine() {
      if (S.panoRenderer && S.panoScene && S.panoCamera && S.panoSphere && S.panoUniforms) return true;
      const r0 = shell.getBoundingClientRect();
      const r = r0.width >= 2 && r0.height >= 2 ? r0 : root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.max(2, Math.round(r.width)), rh = Math.max(2, Math.round(r.height));
      S.panoRenderer = new THREE.WebGLRenderer({ canvas: S.panoCanvas, antialias: true, powerPreference: 'high-performance' });
      S.panoRenderer.setPixelRatio(dpr);
      S.panoRenderer.setSize(rw, rh, false);
      S.panoRenderer.outputEncoding = THREE.sRGBEncoding;

      S.panoScene = new THREE.Scene();
      S.panoCamera = new THREE.PerspectiveCamera(76, Math.max(0.45, rw / Math.max(1, rh)), 0.1, 200);
      S.panoCamera.rotation.order = 'YXZ';

      // Exact equirectangular alignment: u=0.5 -> yaw 0 (-Z), u=0.75 -> right (+X), u=0/1 -> ±180 (+Z), u=0.25 -> left (-X)
      const geo = new THREE.SphereGeometry(50, 72, 48);
      geo.scale(-1, 1, 1);
      geo.rotateY(-Math.PI / 2);

      const blankData = new Uint8Array([16, 16, 18, 255]);
      const blankTex = new THREE.DataTexture(blankData, 1, 1, THREE.RGBAFormat);
      blankTex.needsUpdate = true;

      S.panoUniforms = {
        uDayTex: { value: blankTex },
        uNightTex: { value: blankTex },
        uHasNightTex: { value: 0.0 },
        uNightMix: { value: S.isNightMode ? 1.0 : 0.0 },
        uLightCount: { value: 0 },
        uLightDir: { value: [new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1)] },
        uLightCol: { value: [new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52)] },
        uLightParams: { value: [new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0)] }
      };

      const panoMat = new THREE.ShaderMaterial({
        uniforms: S.panoUniforms,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldDir;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uDayTex;
          uniform sampler2D uNightTex;
          uniform float uHasNightTex;
          uniform float uNightMix;
          uniform int uLightCount;
          uniform vec3 uLightDir[4];
          uniform vec3 uLightCol[4];
          uniform vec2 uLightParams[4];
          varying vec2 vUv;
          varying vec3 vWorldDir;

          vec3 acesFilm(vec3 x) {
            return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
          }

          void main() {
            vec3 dayCol = texture2D(uDayTex, vUv).rgb;
            vec3 nightTarget;
            if (uHasNightTex > 0.5) {
              nightTarget = texture2D(uNightTex, vUv).rgb;
            } else {
              // GLSL blue-hour + ACES + selective warm 2700K glow fallback
              vec3 lin = pow(max(dayCol, vec3(0.0)), vec3(2.2));
              float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
              float upMask = smoothstep(-0.08, 0.42, vWorldDir.y);
              vec3 blueHour = mix(vec3(0.08, 0.12, 0.24), vec3(0.06, 0.11, 0.28), upMask);
              vec3 nightLin = lin * mix(vec3(0.32, 0.42, 0.66), vec3(0.20, 0.30, 0.56), upMask) + blueHour * 0.06;
              float warmMask = smoothstep(0.38, 0.90, lum) * (1.0 - upMask * 0.65);
              nightLin += vec3(1.0, 0.64, 0.28) * warmMask * 0.34;
              vec3 wDir = normalize(vWorldDir);
              for (int i = 0; i < 4; i++) {
                if (i >= uLightCount) break;
                float ang = acos(clamp(dot(wDir, normalize(uLightDir[i])), -1.0, 1.0));
                float rad = max(0.08, uLightParams[i].x);
                float g = exp(-(ang * ang) / (rad * rad));
                nightLin += uLightCol[i] * g * uLightParams[i].y * (0.28 + 0.72 * lum);
              }
              nightTarget = pow(acesFilm(nightLin * 1.48), vec3(1.0 / 2.2));
            }
            gl_FragColor = vec4(mix(dayCol, nightTarget, clamp(uNightMix, 0.0, 1.0)), 1.0);
          }
        `,
        depthWrite: false
      });

      S.panoSphere = new THREE.Mesh(geo, panoMat);
      S.panoScene.add(S.panoSphere);

      // Fullscreen crossfade overlay scene (samples previous rendered frame without double-gamma)
      S.panoFadeScene = new THREE.Scene();
      S.panoFadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      S.panoFadeMat = new THREE.ShaderMaterial({
        uniforms: { tPrev: { value: null }, uAlpha: { value: 0.0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `,
        fragmentShader: `
          uniform sampler2D tPrev;
          uniform float uAlpha;
          varying vec2 vUv;
          void main() {
            gl_FragColor = vec4(texture2D(tPrev, vUv).rgb, uAlpha);
          }
        `,
        transparent: true,
        depthTest: false,
        depthWrite: false
      });
      S.panoFadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.panoFadeMat);
      S.panoFadeScene.add(S.panoFadeQuad);

      return true;
    }

    function ensurePanoPrevRT() {
      if (!S.panoRenderer) return null;
      const w = Math.max(2, S.panoCanvas.width || 640);
      const h = Math.max(2, S.panoCanvas.height || 360);
      if (S.panoPrevRT && S.panoPrevRT.width === w && S.panoPrevRT.height === h) return S.panoPrevRT;
      if (S.panoPrevRT) { try { S.panoPrevRT.dispose(); } catch (e) {} }
      S.panoPrevRT = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat
      });
      return S.panoPrevRT;
    }

    function startPanoLoop() {
      if (S.panoRaf) return;
      const renderPano = () => {
        if (!S.panoRenderer || !S.isActive || S.viewState !== 'scene') { S.panoRaf = null; return; }
        S.panoRaf = requestAnimationFrame(renderPano);
        if (!S.panoIsLive) return;
        // Smooth 500ms GPU crossfade uNightMix
        if (S.panoUniforms && Math.abs(S.nightMix - S.targetNightMix) > 0.001) {
          if (prefersReduced) {
            S.nightMix = S.targetNightMix;
          } else {
            const t = Math.min(1, (performance.now() - S.nightAnimStart) / 500);
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            S.nightMix = S.nightAnimFrom + (S.targetNightMix - S.nightAnimFrom) * ease;
          }
          S.panoUniforms.uNightMix.value = S.nightMix;
        }
        // Smooth inertia glide after releasing drag (respects prefers-reduced-motion)
        if (!S.panoDrag && !prefersReduced) {
          if (Math.abs(S.vYaw) > 0.00008 || Math.abs(S.vPitch) > 0.00008) {
            S.tYaw += S.vYaw;
            S.tPitch = Math.max(S.pMinPitch, Math.min(S.pMaxPitch, S.tPitch + S.vPitch));
            S.vYaw *= 0.88;
            S.vPitch *= 0.88;
          } else { S.vYaw = 0; S.vPitch = 0; }
        }
        const k = prefersReduced ? 1 : 0.16;
        S.pYaw += (S.tYaw - S.pYaw) * k;
        S.pPitch += (S.tPitch - S.pPitch) * k;
        S.pFov += (S.tFov - S.pFov) * k;
        S.panoCamera.fov = S.pFov;
        S.panoCamera.updateProjectionMatrix();
        S.panoCamera.rotation.set(S.pPitch, S.pYaw, 0, 'YXZ');
        S.panoRenderer.render(S.panoScene, S.panoCamera);

        // Seamless GPU 300ms crossfade from previous scene snapshot (no black frame!)
        if (S.panoTransAlpha > 0.001 && S.panoPrevRT && S.panoFadeScene && S.panoFadeMat) {
          if (prefersReduced) {
            S.panoTransAlpha = 0;
            S.isTransitioning = false;
          } else {
            const t = Math.min(1, (performance.now() - S.panoTransStart) / 300);
            const ease = 1 - Math.pow(1 - t, 3);
            S.panoTransAlpha = Math.max(0, 1 - ease);
            if (t >= 1) { S.panoTransAlpha = 0; S.isTransitioning = false; }
          }
          if (S.panoTransAlpha > 0.001) {
            S.panoFadeMat.uniforms.tPrev.value = S.panoPrevRT.texture;
            S.panoFadeMat.uniforms.uAlpha.value = S.panoTransAlpha;
            const prevAuto = S.panoRenderer.autoClear;
            S.panoRenderer.autoClear = false;
            S.panoRenderer.render(S.panoFadeScene, S.panoFadeCam);
            S.panoRenderer.autoClear = prevAuto;
          }
        } else if (S.isTransitioning) {
          S.isTransitioning = false;
        }

        if (S.panoActiveScene) updatePanoHotspots(S.panoActiveScene);
      };
      S.panoRaf = requestAnimationFrame(renderPano);
    }

    function startPanorama360(scene, onCommitted) {
      const token = ++S.panoSceneLoadToken;
      const keepVisible = S.panoIsLive && !!S.panoRenderer;
      if (keepVisible) {
        S.isTransitioning = true;
        S.panoCanvas.hidden = false;
        S.panoCanvas.style.opacity = '1';
      } else {
        S.panoCanvas.hidden = false;
        S.panoCanvas.style.opacity = '0';
      }

      const loadingEl = $('.sr-loading-overlay');
      const errorEl = $('.sr-error-overlay');
      if (errorEl) errorEl.hidden = true;
      if (!keepVisible && loadingEl) {
        const prevImg = loadingEl.querySelector('.sr-loading-preview');
        if (prevImg && scene.thumb) prevImg.src = scene.thumb;
        loadingEl.hidden = false;
      }

      const threePromise = (typeof window.THREE !== 'undefined')
        ? Promise.resolve(window.THREE)
        : (BS.ensureThree ? BS.ensureThree() : Promise.reject(new Error('Three.js loader unavailable')));
      const dayPromise = loadDecodedImage(scene.image);
      const nightPromise = (S.isNightMode && scene.nightSrc)
        ? loadDecodedImage(scene.nightSrc).catch(() => null)
        : Promise.resolve(null);

      Promise.all([threePromise, dayPromise, nightPromise]).then(([, dayImg, nightImg]) => {
        if (token !== S.panoSceneLoadToken || !S.isActive || S.viewState !== 'scene') return;
        try {
          ensurePanoEngine();
          const maxAniso = S.panoRenderer.capabilities.getMaxAnisotropy ? S.panoRenderer.capabilities.getMaxAnisotropy() : 1;

          // Snapshot previous rendered frame BEFORE swapping textures/camera for seamless crossfade
          let startedFade = false;
          if (S.panoIsLive && S.panoActiveScene) {
            syncPanoSize();
            const rt = ensurePanoPrevRT();
            if (rt) {
              S.panoCamera.rotation.set(S.pPitch, S.pYaw, 0, 'YXZ');
              S.panoCamera.fov = S.pFov;
              S.panoCamera.updateProjectionMatrix();
              S.panoRenderer.setRenderTarget(rt);
              S.panoRenderer.render(S.panoScene, S.panoCamera);
              S.panoRenderer.setRenderTarget(null);
              S.panoTransAlpha = prefersReduced ? 0 : 1.0;
              S.panoTransStart = performance.now();
              startedFade = S.panoTransAlpha > 0;
            }
          }

          // Upload new textures to GPU immediately BEFORE displaying
          const prevDay = S.dayTexCache;
          const prevNight = S.nightTexCache;
          const newDay = makePanoTexture(dayImg, maxAniso);
          S.dayTexCache = newDay;
          S.panoUniforms.uDayTex.value = newDay;

          if (nightImg) {
            const newNight = makePanoTexture(nightImg, maxAniso);
            S.nightTexCache = newNight;
            S.currentNightSrcLoaded = scene.nightSrc;
            S.panoUniforms.uNightTex.value = newNight;
            S.panoUniforms.uHasNightTex.value = 1.0;
          } else {
            S.nightTexCache = null;
            S.currentNightSrcLoaded = null;
            S.panoUniforms.uNightTex.value = newDay;
            S.panoUniforms.uHasNightTex.value = 0.0;
          }

          const lu = buildLightUniformArrays(scene);
          S.panoUniforms.uLightCount.value = lu.count;
          S.panoUniforms.uLightDir.value = lu.lDirs;
          S.panoUniforms.uLightCol.value = lu.lCols;
          S.panoUniforms.uLightParams.value = lu.lParams;

          S.nightMix = S.isNightMode ? 1.0 : 0.0;
          S.targetNightMix = S.nightMix;
          S.nightAnimFrom = S.nightMix;
          S.nightAnimStart = performance.now();
          S.panoUniforms.uNightMix.value = S.nightMix;

          // Dispose old GPU textures safely after swap
          if (prevDay && prevDay !== newDay) { try { prevDay.dispose(); } catch (e) {} }
          if (prevNight && prevNight !== S.nightTexCache && prevNight !== newDay) { try { prevNight.dispose(); } catch (e) {} }

          // Apply new scene camera framing
          const mob = isMobileMQ();
          const startFov = mob && typeof scene.mobileFov === 'number' ? scene.mobileFov : (typeof scene.fov === 'number' ? scene.fov : 76);
          const startYaw = mob && typeof scene.mobileYaw === 'number' ? scene.mobileYaw : (scene.initialYaw || 0);
          const startPitch = mob && typeof scene.mobilePitch === 'number' ? scene.mobilePitch : (scene.initialPitch || 0);
          S.pMinFov = typeof scene.minFov === 'number' ? scene.minFov : 62;
          S.pMaxFov = Math.max(typeof scene.maxFov === 'number' ? scene.maxFov : 86, mob ? 92 : 86);
          S.pMinPitch = typeof scene.minPitch === 'number' ? scene.minPitch : -1.05;
          S.pMaxPitch = typeof scene.maxPitch === 'number' ? scene.maxPitch : 1.05;
          S.pYaw = S.tYaw = (startYaw * Math.PI) / 180;
          S.pPitch = S.tPitch = (startPitch * Math.PI) / 180;
          S.pFov = S.tFov = Math.max(S.pMinFov, Math.min(S.pMaxFov, startFov));
          S.vYaw = 0; S.vPitch = 0;
          S.panoCamera.fov = S.pFov;
          S.panoCamera.updateProjectionMatrix();
          S.panoCamera.rotation.set(S.pPitch, S.pYaw, 0, 'YXZ');

          S.panoActiveScene = scene;
          S.panoIsLive = true;
          S.isTransitioning = startedFade;

          if (onCommitted) onCommitted();

          syncPanoSize();
          S.panoRenderer.render(S.panoScene, S.panoCamera);
          if (startedFade && S.panoPrevRT && S.panoFadeScene && S.panoFadeMat) {
            S.panoFadeMat.uniforms.tPrev.value = S.panoPrevRT.texture;
            S.panoFadeMat.uniforms.uAlpha.value = S.panoTransAlpha;
            const prevAuto = S.panoRenderer.autoClear;
            S.panoRenderer.autoClear = false;
            S.panoRenderer.render(S.panoFadeScene, S.panoFadeCam);
            S.panoRenderer.autoClear = prevAuto;
          }
          if (loadingEl) loadingEl.hidden = true;
          S.panoCanvas.style.opacity = '1';
          updatePanoHotspots(scene);
          startPanoLoop();

          // If night mode active and night image was not loaded yet (rare), load silently
          if (S.isNightMode && scene.nightSrc && !nightImg) ensureNightTextureLoaded(scene);
        } catch (err) {
          S.isTransitioning = false;
          disposePano();
          if (errorEl) {
            const msgEl = errorEl.querySelector('.sr-error-msg');
            if (msgEl) msgEl.textContent = 'No se pudo inicializar el visor 360° en este navegador.';
            errorEl.hidden = false;
          }
        }
      }).catch(() => {
        if (token === S.panoSceneLoadToken) {
          S.isTransitioning = false;
          if (loadingEl) loadingEl.hidden = true;
          if (errorEl) {
            const msgEl = errorEl.querySelector('.sr-error-msg');
            if (msgEl) msgEl.textContent = navigator.onLine === false
              ? 'Sin conexión a internet. Conéctate y pulsa Reintentar.'
              : 'No se pudo cargar esta escena 360°. Intenta nuevamente.';
            errorEl.hidden = false;
          }
        }
      });
      return true;
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (S.panoRaf) { cancelAnimationFrame(S.panoRaf); S.panoRaf = null; }
      } else if (S.panoRenderer && S.isActive && S.viewState === 'scene' && S.panoIsLive) {
        startPanoLoop();
      }
    });

    function updatePanoHotspots(scene) {
      if (!S.panoCamera || !scene.hotspots) return;
      const r = S.panoCanvas.getBoundingClientRect();
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(S.panoCamera.quaternion).normalize();
      scene.hotspots.forEach((h, i) => {
        const el = hotspotsLayer.children[i];
        if (!el) return;
        const yr = ((h.yaw || 0) * Math.PI) / 180;
        const pr = ((h.pitch || 0) * Math.PI) / 180;
        const ptDir = new THREE.Vector3(-Math.sin(yr) * Math.cos(pr), Math.sin(pr), -Math.cos(yr) * Math.cos(pr)).normalize();
        if (camDir.dot(ptDir) <= 0.12) { el.style.display = 'none'; return; }
        const v = ptDir.clone().multiplyScalar(40).project(S.panoCamera);
        if (v.z > 1 || v.z < -1) { el.style.display = 'none'; return; }
        const sx = (v.x * 0.5 + 0.5) * r.width;
        const sy = (-v.y * 0.5 + 0.5) * r.height;
        el.style.display = (sx < 18 || sx > r.width - 18 || sy < 18 || sy > r.height - 18) ? 'none' : 'flex';
        el.style.left = sx + 'px';
        el.style.top = sy + 'px';
        el.classList.toggle('is-flip-left', sx > r.width - 180);
      });
    }

    return { disposePano, syncPanoSize, makePanoTexture, ensureNightTextureLoaded, dirFromYawPitch, buildLightUniformArrays, ensurePanoEngine, ensurePanoPrevRT, startPanoLoop, startPanorama360, updatePanoHotspots };
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
