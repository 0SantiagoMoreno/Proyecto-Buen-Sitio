/* Buen Sitio — Showroom Virtual Dual-Mode Engine (panorama360 + flat_linked) */
'use strict';
(function () {
  function initShowroom(opts) {
    const root = document.getElementById(opts.rootId);
    const data = window.__SHOWROOM_DATA__;
    if (!root || !data) return null;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileMQ = () => window.innerWidth <= 768;

    let projectId = data.defaultProject || 'cerro';
    let isActive = false;
    let viewState = 'opening';      // 'opening' | 'plan' | 'scene'
    let selectedZoneId = null;
    let currentSceneId = null;
    let planBimMode = false;
    let cleanMode = false;
    let showInfo = false;
    let sheetOpen = false;
    let menuOpen = false;
    let miniOpen = false;
    let stripOpen = false;
    let loadedImages = new Set();

    // Flat linked pan/zoom state (subtle, calm, never slideshow)
    let fScale = 1, fX = 0, fY = 0;
    let activeImgSlot = 'A';
    const pointers = new Map();
    let dragStart = null, dragMoved = false, lastPinch = null;

    // Real panorama360 Three.js engine (lazy persistent renderer + seamless GPU crossfade)
    let panoRenderer = null, panoScene = null, panoCamera = null, panoSphere = null, panoRaf = null;
    let panoPrevRT = null, panoFadeScene = null, panoFadeCam = null, panoFadeMat = null, panoFadeQuad = null;
    let panoTransAlpha = 0, panoTransStart = 0, panoActiveScene = null, panoIsLive = false, panoSceneLoadToken = 0;
    let pYaw = 0, pPitch = 0, pFov = 76;
    let tYaw = 0, tPitch = 0, tFov = 76;
    let vYaw = 0, vPitch = 0;
    let pMinFov = 56, pMaxFov = 86;
    let pMinPitch = -1.05, pMaxPitch = 1.05;
    let panoDrag = null, panoMoved = false, panoPointers = new Map(), panoPinch = null, toastTimer = null;
    let isTransitioning = false, swipeHintDismissed = false;
    let isNightMode = false, nightMix = 0, targetNightMix = 0, nightAnimStart = 0, nightAnimFrom = 0;
    let panoUniforms = null, dayTexCache = null, nightTexCache = null, currentNightSrcLoaded = null;
    let cmpOpen = false, cmpIdx = 0, cmpScale = 1, cmpX = 0, cmpY = 0, cmpDrag = null, cmpPinch = null;
    const cmpPointers = new Map();

    // LRU decoded image cache (max 12) + idle sequential preload queue
    const DECODED_CACHE_MAX = 12;
    const decodedImgCache = new Map();
    const inflightImgLoads = new Map();
    let idleQueue = [];
    let idleHandle = null;
    let idleUsesRIC = false;

    const $ = sel => root.querySelector(sel);
    const $$ = sel => [...root.querySelectorAll(sel)];
    const project = () => data.projects[projectId];
    const sceneById = id => (project().scenes || []).find(s => s.id === id);

    // Preload helper (lazy — called ONLY after entering Recorrido)
    function preloadUrl(url) {
      if (!url || loadedImages.has(url)) return;
      loadedImages.add(url);
      const im = new Image();
      im.src = url;
    }

    function loadDecodedImage(url) {
      if (!url) return Promise.reject(new Error('Empty URL'));
      const cached = decodedImgCache.get(url);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        // Refresh LRU position
        decodedImgCache.delete(url);
        decodedImgCache.set(url, cached);
        return Promise.resolve(cached);
      }
      if (inflightImgLoads.has(url)) return inflightImgLoads.get(url);
      const p = new Promise((resolve, reject) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => {
          const fin = () => {
            inflightImgLoads.delete(url);
            loadedImages.add(url);
            if (decodedImgCache.has(url)) decodedImgCache.delete(url);
            decodedImgCache.set(url, im);
            while (decodedImgCache.size > DECODED_CACHE_MAX) {
              const oldestKey = decodedImgCache.keys().next().value;
              decodedImgCache.delete(oldestKey);
            }
            resolve(im);
          };
          if (im.decode) im.decode().then(fin, fin);
          else fin();
        };
        im.onerror = err => {
          inflightImgLoads.delete(url);
          reject(err || new Error('Failed to load ' + url));
        };
        im.src = url;
      });
      inflightImgLoads.set(url, p);
      return p;
    }

    function cancelIdlePreload() {
      idleQueue = [];
      if (idleHandle !== null) {
        if (idleUsesRIC && window.cancelIdleCallback) window.cancelIdleCallback(idleHandle);
        else clearTimeout(idleHandle);
        idleHandle = null;
      }
    }

    function pumpIdleQueue() {
      idleHandle = null;
      if (!isActive || !idleQueue.length) return;
      const run = () => {
        idleHandle = null;
        if (!isActive || !idleQueue.length) return;
        const url = idleQueue.shift();
        if (decodedImgCache.has(url) || inflightImgLoads.has(url)) {
          pumpIdleQueue();
          return;
        }
        loadDecodedImage(url).catch(() => {}).then(() => {
          if (isActive && idleQueue.length) pumpIdleQueue();
        });
      };
      if (window.requestIdleCallback) {
        idleUsesRIC = true;
        idleHandle = window.requestIdleCallback(run, { timeout: 1500 });
      } else {
        idleUsesRIC = false;
        idleHandle = setTimeout(run, 220);
      }
    }

    function scheduleIdlePreload(scene) {
      if (!scene || !scene.hotspots) return;
      const seen = new Set(idleQueue);
      const addUrl = u => {
        if (!u || decodedImgCache.has(u) || seen.has(u)) return;
        seen.add(u);
        idleQueue.push(u);
      };
      // Prioritize panorama360 adjacent targets first (nightSrc first when in night mode)
      const targets = scene.hotspots
        .map(h => (h.target && h.target !== '__plan__') ? sceneById(h.target) : null)
        .filter(t => t && !t.pendingPreview);
      targets.forEach(t => {
        if (t.mode === 'panorama360') {
          if (isNightMode) { addUrl(t.nightSrc); addUrl(t.image); }
          else { addUrl(t.image); addUrl(t.nightSrc); }
        }
      });
      targets.forEach(t => {
        if (t.mode !== 'panorama360') {
          if (isNightMode && t.nightSrc) preloadUrl(t.nightSrc);
          if (t.image) preloadUrl(t.image);
        }
      });
      if (idleHandle === null && idleQueue.length) pumpIdleQueue();
    }

    function preloadAdjacent(scene) {
      scheduleIdlePreload(scene);
    }

    // Build clean minimal DOM inside root
    root.innerHTML = `
      <div class="sr-shell" data-view="opening">
        <!-- 1. OPENING EXTERIOR -->
        <section class="sr-layer sr-opening" aria-label="Apertura del showroom">
          <img class="sr-opening-img" alt="" decoding="async" />
          <img class="sr-night-overlay sr-opening-night" alt="" aria-hidden="true" decoding="async" />
          <div class="sr-opening-scrim"></div>
          <div class="sr-opening-content">
            <span class="sr-eyebrow"></span>
            <h3 class="sr-opening-title"></h3>
            <p class="sr-opening-caption"></p>
            <div class="sr-opening-actions">
              <button type="button" class="sr-btn-primary sr-enter-plan">Explorar espacios</button>
              <button type="button" class="sr-btn-ghost sr-enter-direct">Entrar directo</button>
            </div>
          </div>
        </section>

        <!-- 2. INTERACTIVE ARCHITECTURAL PLAN -->
        <section class="sr-layer sr-plan" aria-label="Planta interactiva" hidden>
          <div class="sr-plan-stage">
            <img class="sr-plan-img" alt="Planta aérea del proyecto" decoding="async" />
            <img class="sr-night-overlay sr-plan-night" alt="" aria-hidden="true" decoding="async" />
            <div class="sr-plan-zones"></div>
          </div>

          <div class="sr-plan-top">
            <button type="button" class="sr-pill-btn sr-back-opening" aria-label="Volver a la portada">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
              <span>Portada</span>
            </button>
            <button type="button" class="sr-pill-btn sr-toggle-bim" aria-pressed="false">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2L3 7l9 5 9-5-9-5z"/><path d="M3 17l9 5 9-5M3 12l9 5 9-5"/></svg>
              <span class="sr-bim-label">Capa BIM</span>
            </button>
          </div>

          <div class="sr-plan-hint">Toca una zona para ver el espacio</div>

          <!-- Minimal translucent floating card (Desktop) / Compact bottom card (Mobile) -->
          <div class="sr-zone-card" hidden>
            <button type="button" class="sr-zone-close" aria-label="Cerrar ficha">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
            <div class="sr-zone-body">
              <img class="sr-zone-thumb" alt="" />
              <div class="sr-zone-meta">
                <div class="sr-zone-badges"></div>
                <h4 class="sr-zone-title"></h4>
                <p class="sr-zone-desc"></p>
              </div>
            </div>
            <button type="button" class="sr-btn-primary sr-zone-enter">Entrar al espacio</button>
          </div>
          <div class="sr-bim-note" hidden></div>
        </section>

        <!-- 3. IMMERSIVE SPACE VIEWER (panorama360 + flat_linked) -->
        <section class="sr-layer sr-scene" aria-label="Recorrido del espacio" hidden>
          <!-- Dual image layers for serene crossfade in flat_linked mode -->
          <div class="sr-flat-stage">
            <img class="sr-flat-img sr-flat-a" alt="" draggable="false" />
            <img class="sr-flat-img sr-flat-b" alt="" draggable="false" />
            <img class="sr-night-overlay sr-flat-night" alt="" aria-hidden="true" draggable="false" />
          </div>

          <!-- Dedicated WebGL canvas container for real 2:1 panorama360 scenes -->
          <canvas class="sr-pano-canvas" hidden></canvas>

          <!-- Unified hotspots layer above both flat_linked and WebGL panorama360 -->
          <div class="sr-hotspots"></div>
          <div class="sr-swipe-hint" hidden>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M9 8l-4 4 4 4"/><path d="M15 8l4 4-4 4"/></svg>
            <span>Desliza para explorar 360°</span>
          </div>
          <div class="sr-toast" role="status" aria-live="polite" hidden></div>

          <!-- Subtle top HUD: mobile shows ← Planta + title; desktop moves them solely to bottom bar (zero duplication) -->
          <div class="sr-hud-top sr-hud">
            <div class="sr-hud-top-left sr-mobile-only">
              <button type="button" class="sr-pill-btn sr-to-plan" aria-label="Volver a la planta">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                <span>Planta</span>
              </button>
              <span class="sr-scene-title"></span>
            </div>

            <div class="sr-hud-top-right sr-desktop-only" style="margin-left:auto;">
              <button type="button" class="sr-pill-btn sr-toggle-mini" aria-pressed="false">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15M15 6v15"/></svg>
                <span>Miniplano</span>
              </button>
            </div>
          </div>

          <!-- Discreet translucent honesty badges -->
          <div class="sr-badges sr-hud"></div>

          <!-- Desktop collapsible miniplan -->
          <div class="sr-miniplan sr-desktop-only" hidden>
            <img class="sr-mini-img" alt="Miniplano" />
            <div class="sr-mini-dots"></div>
          </div>

          <!-- Optional Info Card (toggled from desktop or mobile ··· menu) -->
          <div class="sr-info-pop" hidden>
            <div class="sr-info-head">
              <strong class="sr-info-title"></strong>
              <button type="button" class="sr-info-close" aria-label="Cerrar información">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <p class="sr-info-text"></p>
            <span class="sr-info-meta"></span>
          </div>

          <!-- Desktop minimal bottom bar -->
          <div class="sr-hud-bottom sr-hud sr-desktop-only">
            <button type="button" class="sr-bar-btn sr-to-plan">← Planta</button>
            <span class="sr-bar-sep">·</span>
            <span class="sr-bar-name"></span>
            <span class="sr-bar-sep">·</span>
            <button type="button" class="sr-bar-btn sr-toggle-strip" aria-expanded="false">Vistas</button>
            <button type="button" class="sr-bar-btn sr-open-compare" hidden>Comparar</button>
            <button type="button" class="sr-bar-btn sr-toggle-info" aria-pressed="false">Info</button>
            <button type="button" class="sr-bar-btn sr-toggle-fs" aria-label="Pantalla completa">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/></svg>
            </button>
          </div>

          <!-- Optional desktop thumbnail strip -->
          <div class="sr-strip sr-desktop-only" hidden></div>

          <!-- Mobile bottom thumb-zone: ONLY 2 controls (Espacios + ⋯) -->
          <div class="sr-mobile-bar sr-hud sr-mobile-only">
            <button type="button" class="sr-pill-btn sr-open-sheet" aria-expanded="false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>
              <span>Espacios</span>
            </button>
            <button type="button" class="sr-pill-btn sr-open-menu" aria-label="Más opciones" aria-expanded="false">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
            </button>
          </div>

          <!-- Mobile overflow menu (⋯) -->
          <div class="sr-more-menu" hidden>
            <button type="button" class="sr-menu-item sr-toggle-info">Info del espacio</button>
            <button type="button" class="sr-menu-item sr-open-compare" hidden>Comparar vistas</button>
            <button type="button" class="sr-menu-item sr-menu-bim">Ver capa BIM en planta</button>
            <button type="button" class="sr-menu-item sr-toggle-fs">Pantalla completa</button>
          </div>

          <!-- Discrete Side-by-Side Compare Overlay -->
          <div class="sr-compare" role="dialog" aria-label="Comparar vistas" hidden>
            <div class="sr-cmp-bar">
              <div class="sr-cmp-tabs"></div>
              <div class="sr-cmp-right">
                <span class="sr-badge-pill sr-badge-muted sr-cmp-mode"></span>
                <button type="button" class="sr-bar-btn sr-cmp-reset" hidden>Restablecer</button>
                <button type="button" class="sr-cmp-close" aria-label="Cerrar comparación">Cerrar</button>
              </div>
            </div>
            <div class="sr-cmp-grid">
              <div class="sr-cmp-pane sr-cmp-left">
                <img class="sr-cmp-img-l" alt="" draggable="false" />
                <span class="sr-cmp-label sr-cmp-lbl-l"></span>
              </div>
              <div class="sr-cmp-pane sr-cmp-right-pane">
                <img class="sr-cmp-img-r" alt="" draggable="false" />
                <span class="sr-cmp-label sr-cmp-lbl-r"></span>
              </div>
            </div>
          </div>

          <!-- Mobile Bottom Sheet (Espacios + Miniplano bajo demanda) -->
          <div class="sr-sheet-backdrop" hidden></div>
          <div class="sr-sheet" role="dialog" aria-label="Lista de espacios" hidden>
            <div class="sr-sheet-handle"><span></span></div>
            <div class="sr-sheet-header">
              <strong>Espacios</strong>
              <button type="button" class="sr-sheet-close" aria-label="Cerrar lista">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div class="sr-sheet-mini">
              <img class="sr-sheet-mini-img" alt="Miniplano" />
              <div class="sr-sheet-mini-dots"></div>
            </div>
            <div class="sr-sheet-list"></div>
          </div>
        </section>

        <!-- 4. PHASE 2 PLACEHOLDER (Chalet Charta & Ruitoque Ocean House) -->
        <section class="sr-layer sr-phase2" aria-label="Próximamente" hidden>
          <img class="sr-p2-img" alt="" />
          <div class="sr-opening-scrim"></div>
          <div class="sr-opening-content">
            <span class="sr-eyebrow">Arquitectura lista · Fase 2</span>
            <h3 class="sr-p2-title"></h3>
            <p class="sr-p2-desc"></p>
            <div class="sr-p2-chips"></div>
            <div class="sr-opening-actions">
              <button type="button" class="sr-btn-primary sr-go-cerro">Ver piloto Cerro de la Cruz</button>
              <button type="button" class="sr-btn-ghost sr-open-render">Ver Render</button>
            </div>
          </div>
        </section>
      </div>
    `;

    const shell = $('.sr-shell');
    const flatA = $('.sr-flat-a');
    const flatB = $('.sr-flat-b');
    const flatStage = $('.sr-flat-stage');
    let panoCanvas = $('.sr-pano-canvas');
    const hotspotsLayer = $('.sr-hotspots');

    // WebGL cleanup for panorama360 (replaces canvas element on dispose so subsequent WebGL re-entry never hits permanent loseContext)
    function disposePano() {
      panoSceneLoadToken++;
      cancelIdlePreload();
      isTransitioning = false;
      panoTransAlpha = 0;
      panoIsLive = false;
      panoActiveScene = null;
      if (panoRaf) { cancelAnimationFrame(panoRaf); panoRaf = null; }
      if (dayTexCache) { try { dayTexCache.dispose(); } catch (e) {} dayTexCache = null; }
      if (nightTexCache) { try { nightTexCache.dispose(); } catch (e) {} nightTexCache = null; }
      currentNightSrcLoaded = null;
      if (panoPrevRT) { try { panoPrevRT.dispose(); } catch (e) {} panoPrevRT = null; }
      if (panoFadeQuad) {
        if (panoFadeQuad.geometry) try { panoFadeQuad.geometry.dispose(); } catch (e) {}
        panoFadeQuad = null;
      }
      if (panoFadeMat) { try { panoFadeMat.dispose(); } catch (e) {} panoFadeMat = null; }
      panoFadeScene = null; panoFadeCam = null;
      if (panoSphere) {
        if (panoSphere.material) {
          if (panoSphere.material.uniforms && panoSphere.material.uniforms.uDayTex && panoSphere.material.uniforms.uDayTex.value) {
            try { panoSphere.material.uniforms.uDayTex.value.dispose(); } catch (e) {}
          }
          if (panoSphere.material.map) panoSphere.material.map.dispose();
          panoSphere.material.dispose();
        }
        if (panoSphere.geometry) panoSphere.geometry.dispose();
        panoSphere = null;
      }
      panoUniforms = null;
      if (panoRenderer) {
        try {
          panoRenderer.dispose();
          const ext = panoRenderer.getContext && panoRenderer.getContext().getExtension('WEBGL_lose_context');
          if (ext) ext.loseContext();
        } catch (e) {}
        panoRenderer = null;
      }
      panoScene = null; panoCamera = null;
      if (panoCanvas && panoCanvas.parentNode) {
        const fresh = document.createElement('canvas');
        fresh.className = 'sr-pano-canvas';
        fresh.hidden = true;
        panoCanvas.parentNode.replaceChild(fresh, panoCanvas);
        panoCanvas = fresh;
      } else if (panoCanvas) {
        panoCanvas.hidden = true;
      }
    }

    function showToast(msg) {
      const el = $('.sr-toast');
      if (!el) return;
      el.textContent = msg;
      el.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
    }

    function syncPanoSize() {
      if (!panoRenderer || !panoCamera) return;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      const rectEl = isFs ? shell : shell;
      const r = rectEl.getBoundingClientRect();
      const fallR = r.width >= 2 && r.height >= 2 ? r : root.getBoundingClientRect();
      if (fallR.width < 2 || fallR.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.round(fallR.width), rh = Math.round(fallR.height);
      panoRenderer.setPixelRatio(dpr);
      panoRenderer.setSize(rw, rh, false);
      panoCamera.aspect = Math.max(0.45, rw / Math.max(1, rh));
      panoCamera.updateProjectionMatrix();
      if (panoScene && viewState === 'scene' && panoIsLive) {
        panoCamera.rotation.set(pPitch, pYaw, 0, 'YXZ');
        panoRenderer.render(panoScene, panoCamera);
        const sc = panoActiveScene || sceneById(currentSceneId);
        if (sc) updatePanoHotspots(sc);
      }
      const maxAniso = panoRenderer.capabilities.getMaxAnisotropy ? panoRenderer.capabilities.getMaxAnisotropy() : 1;
      const maxTex = panoRenderer.capabilities.maxTextureSize || 0;
      const hasNight = panoUniforms ? panoUniforms.uHasNightTex.value > 0.5 : false;
      shell.dataset.renderDiag = `${panoCanvas.width}x${panoCanvas.height} css=${rw}x${rh} dpr=${dpr} maxTex=${maxTex} aniso=${maxAniso} fs=${isFs} night=${isNightMode} nightTex=${hasNight} cache=${decodedImgCache.size}`;
    }

    function applyFlatNightVisuals() {
      shell.classList.toggle('is-night', isNightMode);
      const p = project();
      if (!p) return;

      // Opening night overlay
      const opNight = $('.sr-opening-night');
      const opDay = $('.sr-opening-img');
      if (opNight && opDay) {
        const src = p.opening && (p.opening.nightSrc || p.opening.nightImage);
        if (isNightMode && src) {
          if (opNight.getAttribute('src') !== src) opNight.src = src;
          opNight.classList.add('has-src');
          opDay.classList.remove('is-css-night');
        } else {
          opNight.classList.remove('has-src');
          opDay.classList.toggle('is-css-night', isNightMode && !src);
        }
      }

      // Plan night overlay (disabled while BIM layer is active)
      const plNight = $('.sr-plan-night');
      const plDay = $('.sr-plan-img');
      if (plNight && plDay) {
        const src = !planBimMode && p.plan && (p.plan.nightSrc || p.plan.nightImage);
        if (isNightMode && src) {
          if (plNight.getAttribute('src') !== src) plNight.src = src;
          plNight.classList.add('has-src');
          plDay.classList.remove('is-css-night');
        } else {
          plNight.classList.remove('has-src');
          plDay.classList.toggle('is-css-night', isNightMode && !planBimMode && !src);
        }
      }

      // Flat scene night overlay
      const flNight = $('.sr-flat-night');
      const flStage = $('.sr-flat-stage');
      const sc = sceneById(currentSceneId);
      if (flNight && flStage && sc && sc.mode !== 'panorama360') {
        const src = sc.nightSrc;
        if (isNightMode && src) {
          if (flNight.getAttribute('src') !== src) flNight.src = src;
          flNight.classList.add('has-src');
          flStage.classList.remove('is-css-night');
        } else {
          flNight.classList.remove('has-src');
          flStage.classList.toggle('is-css-night', isNightMode && !src);
        }
      } else if (flNight && flStage) {
        flNight.classList.remove('has-src');
        flStage.classList.remove('is-css-night');
      }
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
      if (panoRenderer && panoRenderer.initTexture) {
        try { panoRenderer.initTexture(t); } catch (e) {}
      }
      return t;
    }

    function ensureNightTextureLoaded(scene) {
      if (!scene || !scene.nightSrc || !panoUniforms || !panoRenderer) return;
      if (currentNightSrcLoaded === scene.nightSrc && nightTexCache) return;
      const targetSrc = scene.nightSrc;
      currentNightSrcLoaded = targetSrc;
      loadDecodedImage(targetSrc).then(img => {
        if (!panoRenderer || !panoUniforms || currentNightSrcLoaded !== targetSrc) return;
        const maxAniso = panoRenderer.capabilities.getMaxAnisotropy ? panoRenderer.capabilities.getMaxAnisotropy() : 1;
        const nt = makePanoTexture(img, maxAniso);
        if (nightTexCache && nightTexCache !== nt) { try { nightTexCache.dispose(); } catch (e) {} }
        nightTexCache = nt;
        panoUniforms.uNightTex.value = nt;
        panoUniforms.uHasNightTex.value = 1.0;
        syncPanoSize();
        if (panoIsLive && panoScene && panoCamera) panoRenderer.render(panoScene, panoCamera);
      }).catch(() => {
        if (currentNightSrcLoaded === targetSrc) currentNightSrcLoaded = null;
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
      if (panoRenderer && panoScene && panoCamera && panoSphere && panoUniforms) return true;
      const r0 = shell.getBoundingClientRect();
      const r = r0.width >= 2 && r0.height >= 2 ? r0 : root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.max(2, Math.round(r.width)), rh = Math.max(2, Math.round(r.height));
      panoRenderer = new THREE.WebGLRenderer({ canvas: panoCanvas, antialias: true, powerPreference: 'high-performance' });
      panoRenderer.setPixelRatio(dpr);
      panoRenderer.setSize(rw, rh, false);
      panoRenderer.outputEncoding = THREE.sRGBEncoding;

      panoScene = new THREE.Scene();
      panoCamera = new THREE.PerspectiveCamera(76, Math.max(0.45, rw / Math.max(1, rh)), 0.1, 200);
      panoCamera.rotation.order = 'YXZ';

      // Exact equirectangular alignment: u=0.5 -> yaw 0 (-Z), u=0.75 -> right (+X), u=0/1 -> ±180 (+Z), u=0.25 -> left (-X)
      const geo = new THREE.SphereGeometry(50, 72, 48);
      geo.scale(-1, 1, 1);
      geo.rotateY(-Math.PI / 2);

      const blankData = new Uint8Array([16, 16, 18, 255]);
      const blankTex = new THREE.DataTexture(blankData, 1, 1, THREE.RGBAFormat);
      blankTex.needsUpdate = true;

      panoUniforms = {
        uDayTex: { value: blankTex },
        uNightTex: { value: blankTex },
        uHasNightTex: { value: 0.0 },
        uNightMix: { value: isNightMode ? 1.0 : 0.0 },
        uLightCount: { value: 0 },
        uLightDir: { value: [new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,-1)] },
        uLightCol: { value: [new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52), new THREE.Vector3(1,0.78,0.52)] },
        uLightParams: { value: [new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0), new THREE.Vector2(0.45,0)] }
      };

      const panoMat = new THREE.ShaderMaterial({
        uniforms: panoUniforms,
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

      panoSphere = new THREE.Mesh(geo, panoMat);
      panoScene.add(panoSphere);

      // Fullscreen crossfade overlay scene (samples previous rendered frame without double-gamma)
      panoFadeScene = new THREE.Scene();
      panoFadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      panoFadeMat = new THREE.ShaderMaterial({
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
      panoFadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), panoFadeMat);
      panoFadeScene.add(panoFadeQuad);

      return true;
    }

    function ensurePanoPrevRT() {
      if (!panoRenderer) return null;
      const w = Math.max(2, panoCanvas.width || 640);
      const h = Math.max(2, panoCanvas.height || 360);
      if (panoPrevRT && panoPrevRT.width === w && panoPrevRT.height === h) return panoPrevRT;
      if (panoPrevRT) { try { panoPrevRT.dispose(); } catch (e) {} }
      panoPrevRT = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat
      });
      return panoPrevRT;
    }

    function startPanoLoop() {
      if (panoRaf) return;
      const renderPano = () => {
        if (!panoRenderer || !isActive || viewState !== 'scene') { panoRaf = null; return; }
        panoRaf = requestAnimationFrame(renderPano);
        if (!panoIsLive) return;
        // Smooth 500ms GPU crossfade uNightMix
        if (panoUniforms && Math.abs(nightMix - targetNightMix) > 0.001) {
          if (prefersReduced) {
            nightMix = targetNightMix;
          } else {
            const t = Math.min(1, (performance.now() - nightAnimStart) / 500);
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            nightMix = nightAnimFrom + (targetNightMix - nightAnimFrom) * ease;
          }
          panoUniforms.uNightMix.value = nightMix;
        }
        // Smooth inertia glide after releasing drag (respects prefers-reduced-motion)
        if (!panoDrag && !prefersReduced) {
          if (Math.abs(vYaw) > 0.00008 || Math.abs(vPitch) > 0.00008) {
            tYaw += vYaw;
            tPitch = Math.max(pMinPitch, Math.min(pMaxPitch, tPitch + vPitch));
            vYaw *= 0.88;
            vPitch *= 0.88;
          } else { vYaw = 0; vPitch = 0; }
        }
        const k = prefersReduced ? 1 : 0.16;
        pYaw += (tYaw - pYaw) * k;
        pPitch += (tPitch - pPitch) * k;
        pFov += (tFov - pFov) * k;
        panoCamera.fov = pFov;
        panoCamera.updateProjectionMatrix();
        panoCamera.rotation.set(pPitch, pYaw, 0, 'YXZ');
        panoRenderer.render(panoScene, panoCamera);

        // Seamless GPU 300ms crossfade from previous scene snapshot (no black frame!)
        if (panoTransAlpha > 0.001 && panoPrevRT && panoFadeScene && panoFadeMat) {
          if (prefersReduced) {
            panoTransAlpha = 0;
            isTransitioning = false;
          } else {
            const t = Math.min(1, (performance.now() - panoTransStart) / 300);
            const ease = 1 - Math.pow(1 - t, 3);
            panoTransAlpha = Math.max(0, 1 - ease);
            if (t >= 1) { panoTransAlpha = 0; isTransitioning = false; }
          }
          if (panoTransAlpha > 0.001) {
            panoFadeMat.uniforms.tPrev.value = panoPrevRT.texture;
            panoFadeMat.uniforms.uAlpha.value = panoTransAlpha;
            const prevAuto = panoRenderer.autoClear;
            panoRenderer.autoClear = false;
            panoRenderer.render(panoFadeScene, panoFadeCam);
            panoRenderer.autoClear = prevAuto;
          }
        } else if (isTransitioning) {
          isTransitioning = false;
        }

        if (panoActiveScene) updatePanoHotspots(panoActiveScene);
      };
      panoRaf = requestAnimationFrame(renderPano);
    }

    function startPanorama360(scene, onCommitted) {
      if (typeof THREE === 'undefined') return false;
      const token = ++panoSceneLoadToken;
      const keepVisible = panoIsLive && !!panoRenderer;
      if (keepVisible) {
        isTransitioning = true;
        panoCanvas.hidden = false;
        panoCanvas.style.opacity = '1';
      } else {
        panoCanvas.hidden = false;
        panoCanvas.style.opacity = '0';
      }

      const dayPromise = loadDecodedImage(scene.image);
      const nightPromise = (isNightMode && scene.nightSrc)
        ? loadDecodedImage(scene.nightSrc).catch(() => null)
        : Promise.resolve(null);

      Promise.all([dayPromise, nightPromise]).then(([dayImg, nightImg]) => {
        if (token !== panoSceneLoadToken || !isActive || viewState !== 'scene') return;
        try {
          ensurePanoEngine();
          const maxAniso = panoRenderer.capabilities.getMaxAnisotropy ? panoRenderer.capabilities.getMaxAnisotropy() : 1;

          // Snapshot previous rendered frame BEFORE swapping textures/camera for seamless crossfade
          let startedFade = false;
          if (panoIsLive && panoActiveScene) {
            syncPanoSize();
            const rt = ensurePanoPrevRT();
            if (rt) {
              panoCamera.rotation.set(pPitch, pYaw, 0, 'YXZ');
              panoCamera.fov = pFov;
              panoCamera.updateProjectionMatrix();
              panoRenderer.setRenderTarget(rt);
              panoRenderer.render(panoScene, panoCamera);
              panoRenderer.setRenderTarget(null);
              panoTransAlpha = prefersReduced ? 0 : 1.0;
              panoTransStart = performance.now();
              startedFade = panoTransAlpha > 0;
            }
          }

          // Upload new textures to GPU immediately BEFORE displaying
          const prevDay = dayTexCache;
          const prevNight = nightTexCache;
          const newDay = makePanoTexture(dayImg, maxAniso);
          dayTexCache = newDay;
          panoUniforms.uDayTex.value = newDay;

          if (nightImg) {
            const newNight = makePanoTexture(nightImg, maxAniso);
            nightTexCache = newNight;
            currentNightSrcLoaded = scene.nightSrc;
            panoUniforms.uNightTex.value = newNight;
            panoUniforms.uHasNightTex.value = 1.0;
          } else {
            nightTexCache = null;
            currentNightSrcLoaded = null;
            panoUniforms.uNightTex.value = newDay;
            panoUniforms.uHasNightTex.value = 0.0;
          }

          const lu = buildLightUniformArrays(scene);
          panoUniforms.uLightCount.value = lu.count;
          panoUniforms.uLightDir.value = lu.lDirs;
          panoUniforms.uLightCol.value = lu.lCols;
          panoUniforms.uLightParams.value = lu.lParams;

          nightMix = isNightMode ? 1.0 : 0.0;
          targetNightMix = nightMix;
          nightAnimFrom = nightMix;
          nightAnimStart = performance.now();
          panoUniforms.uNightMix.value = nightMix;

          // Dispose old GPU textures safely after swap
          if (prevDay && prevDay !== newDay) { try { prevDay.dispose(); } catch (e) {} }
          if (prevNight && prevNight !== nightTexCache && prevNight !== newDay) { try { prevNight.dispose(); } catch (e) {} }

          // Apply new scene camera framing
          const mob = isMobileMQ();
          const startFov = mob && typeof scene.mobileFov === 'number' ? scene.mobileFov : (typeof scene.fov === 'number' ? scene.fov : 76);
          const startYaw = mob && typeof scene.mobileYaw === 'number' ? scene.mobileYaw : (scene.initialYaw || 0);
          const startPitch = mob && typeof scene.mobilePitch === 'number' ? scene.mobilePitch : (scene.initialPitch || 0);
          pMinFov = typeof scene.minFov === 'number' ? scene.minFov : 62;
          pMaxFov = Math.max(typeof scene.maxFov === 'number' ? scene.maxFov : 86, mob ? 92 : 86);
          pMinPitch = typeof scene.minPitch === 'number' ? scene.minPitch : -1.05;
          pMaxPitch = typeof scene.maxPitch === 'number' ? scene.maxPitch : 1.05;
          pYaw = tYaw = (startYaw * Math.PI) / 180;
          pPitch = tPitch = (startPitch * Math.PI) / 180;
          pFov = tFov = Math.max(pMinFov, Math.min(pMaxFov, startFov));
          vYaw = 0; vPitch = 0;
          panoCamera.fov = pFov;
          panoCamera.updateProjectionMatrix();
          panoCamera.rotation.set(pPitch, pYaw, 0, 'YXZ');

          panoActiveScene = scene;
          panoIsLive = true;
          isTransitioning = startedFade;

          if (onCommitted) onCommitted();

          syncPanoSize();
          panoRenderer.render(panoScene, panoCamera);
          if (startedFade && panoPrevRT && panoFadeScene && panoFadeMat) {
            panoFadeMat.uniforms.tPrev.value = panoPrevRT.texture;
            panoFadeMat.uniforms.uAlpha.value = panoTransAlpha;
            const prevAuto = panoRenderer.autoClear;
            panoRenderer.autoClear = false;
            panoRenderer.render(panoFadeScene, panoFadeCam);
            panoRenderer.autoClear = prevAuto;
          }
          panoCanvas.style.opacity = '1';
          updatePanoHotspots(scene);
          startPanoLoop();

          // If night mode active and night image was not loaded yet (rare), load silently
          if (isNightMode && scene.nightSrc && !nightImg) ensureNightTextureLoaded(scene);
        } catch (err) {
          isTransitioning = false;
          disposePano();
        }
      }).catch(() => {
        if (token === panoSceneLoadToken) isTransitioning = false;
      });
      return true;
    }

    function updatePanoHotspots(scene) {
      if (!panoCamera || !scene.hotspots) return;
      const r = panoCanvas.getBoundingClientRect();
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(panoCamera.quaternion).normalize();
      scene.hotspots.forEach((h, i) => {
        const el = hotspotsLayer.children[i];
        if (!el) return;
        const yr = ((h.yaw || 0) * Math.PI) / 180;
        const pr = ((h.pitch || 0) * Math.PI) / 180;
        const ptDir = new THREE.Vector3(-Math.sin(yr) * Math.cos(pr), Math.sin(pr), -Math.cos(yr) * Math.cos(pr)).normalize();
        if (camDir.dot(ptDir) <= 0.12) { el.style.display = 'none'; return; }
        const v = ptDir.clone().multiplyScalar(40).project(panoCamera);
        if (v.z > 1 || v.z < -1) { el.style.display = 'none'; return; }
        const sx = (v.x * 0.5 + 0.5) * r.width;
        const sy = (-v.y * 0.5 + 0.5) * r.height;
        el.style.display = (sx < 18 || sx > r.width - 18 || sy < 18 || sy > r.height - 18) ? 'none' : 'flex';
        el.style.left = sx + 'px';
        el.style.top = sy + 'px';
        el.classList.toggle('is-flip-left', sx > r.width - 180);
      });
    }

    function setLayerVisibility(mode) {
      viewState = mode;
      shell.dataset.view = mode;
      $('.sr-opening').hidden = mode !== 'opening';
      $('.sr-plan').hidden = mode !== 'plan';
      $('.sr-scene').hidden = mode !== 'scene';
      $('.sr-phase2').hidden = mode !== 'phase2';
      if (mode !== 'scene') {
        disposePano();
        closeOverlays();
        closeCompare();
      }
    }

    function closeOverlays() {
      sheetOpen = false; menuOpen = false; showInfo = false;
      $('.sr-sheet').hidden = true;
      $('.sr-sheet-backdrop').hidden = true;
      $('.sr-more-menu').hidden = true;
      $('.sr-info-pop').hidden = true;
      $('.sr-open-sheet').setAttribute('aria-expanded', 'false');
      $('.sr-open-menu').setAttribute('aria-expanded', 'false');
    }

    function applyCmpTransform() {
      const pair = (project().comparePairs || [])[cmpIdx];
      const synced = !!(pair && pair.synced);
      if (!synced) {
        cmpScale = 1; cmpX = 0; cmpY = 0;
        $('.sr-cmp-img-l').style.transform = '';
        $('.sr-cmp-img-r').style.transform = '';
        $('.sr-cmp-reset').hidden = true;
        return;
      }
      cmpScale = Math.max(1, Math.min(2.4, cmpScale));
      const maxP = Math.max(0, (cmpScale - 1) * 44);
      cmpX = Math.max(-maxP, Math.min(maxP, cmpX));
      cmpY = Math.max(-maxP, Math.min(maxP, cmpY));
      const tr = `translate3d(${cmpX.toFixed(2)}%, ${cmpY.toFixed(2)}%, 0) scale(${cmpScale.toFixed(3)})`;
      $('.sr-cmp-img-l').style.transform = tr;
      $('.sr-cmp-img-r').style.transform = tr;
      $('.sr-cmp-reset').hidden = cmpScale <= 1.01;
    }

    function renderCompare() {
      const pairs = project().comparePairs || [];
      if (!pairs.length) { closeCompare(); return; }
      if (cmpIdx >= pairs.length) cmpIdx = 0;
      const pair = pairs[cmpIdx];
      const tabs = $('.sr-cmp-tabs');
      tabs.innerHTML = '';
      pairs.forEach((item, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sr-cmp-tab' + (idx === cmpIdx ? ' is-active' : '');
        b.textContent = (isMobileMQ() && item.mobileLabel) ? item.mobileLabel : item.label;
        b.addEventListener('click', () => { cmpIdx = idx; cmpScale = 1; cmpX = 0; cmpY = 0; renderCompare(); });
        tabs.appendChild(b);
      });
      $('.sr-cmp-mode').textContent = pair.synced ? 'Paneo sincronizado' : 'Vista lado a lado';
      $('.sr-cmp-grid').classList.toggle('is-synced', !!pair.synced);
      $('.sr-cmp-img-l').src = pair.left.image;
      $('.sr-cmp-img-l').alt = pair.left.label;
      $('.sr-cmp-lbl-l').textContent = pair.left.label;
      $('.sr-cmp-img-r').src = pair.right.image;
      $('.sr-cmp-img-r').alt = pair.right.label;
      $('.sr-cmp-lbl-r').textContent = pair.right.label;
      applyCmpTransform();
    }

    function openCompare() {
      const pairs = project().comparePairs || [];
      if (!pairs.length) return;
      closeOverlays();
      cmpOpen = true;
      cmpScale = 1; cmpX = 0; cmpY = 0;
      $('.sr-compare').hidden = false;
      renderCompare();
    }

    function closeCompare() {
      cmpOpen = false;
      cmpPointers.clear(); cmpDrag = null; cmpPinch = null;
      const el = $('.sr-compare');
      if (el) el.hidden = true;
    }

    function syncProjectUiFlags() {
      const p = project();
      const hasCmp = (p.comparePairs || []).length > 0;
      $$('.sr-open-compare').forEach(b => { b.hidden = !hasCmp; });
      const backTxt = (p.plan && p.plan.backLabel) || 'Planta';
      const topBack = $('.sr-hud-top-left .sr-to-plan span');
      if (topBack) topBack.textContent = backTxt;
      const botBack = $('.sr-hud-bottom .sr-to-plan');
      if (botBack) botBack.textContent = '← ' + backTxt;
      const hasBim = !!(p.plan && p.plan.bimImage);
      const bimMenu = $('.sr-menu-bim');
      if (bimMenu) bimMenu.hidden = !hasBim;
    }

    function applyFlatTransform() {
      const maxP = Math.max(0, (fScale - 1) * 42);
      fScale = Math.max(1, Math.min(2.2, fScale));
      fX = Math.max(-maxP, Math.min(maxP, fX));
      fY = Math.max(-maxP, Math.min(maxP, fY));
      const tr = `translate3d(${fX.toFixed(2)}%, ${fY.toFixed(2)}%, 0) scale(${fScale.toFixed(3)})`;
      flatA.style.transform = tr;
      flatB.style.transform = tr;
      const flNight = $('.sr-flat-night');
      if (flNight) flNight.style.transform = tr;
      // Keep flat hotspots anchored to exact image coordinates during pan/zoom
      const sc = sceneById(currentSceneId);
      if (sc && sc.mode === 'flat_linked') {
        [...hotspotsLayer.children].forEach((el, idx) => {
          const h = sc.hotspots[idx];
          if (!h) return;
          const xPct = (h.x - 50) * fScale + 50 + fX;
          const yPct = (h.y - 50) * fScale + 50 + fY;
          el.style.left = xPct + '%';
          el.style.top = yPct + '%';
          el.style.display = (xPct < 4 || xPct > 96 || yPct < 6 || yPct > 92) ? 'none' : 'flex';
        });
      }
    }

    function renderOpening() {
      const p = project();
      if (p.phase2) {
        const img = $('.sr-p2-img');
        if (img.getAttribute('src') !== p.renderGalleryImage) img.src = p.renderGalleryImage;
        $('.sr-p2-title').textContent = p.name;
        $('.sr-p2-desc').textContent = 'Arquitectura de datos preparada para incorporar este proyecto residencial (incluyendo vista Comparar sincronizada).';
        $('.sr-p2-chips').innerHTML = (p.plannedSpaces || []).map(s => `<span class="sr-p2-chip">${s}</span>`).join('');
        setLayerVisibility('phase2');
        return;
      }
      const img = $('.sr-opening-img');
      if (img.getAttribute('src') !== p.opening.image) img.src = p.opening.image;
      $('.sr-eyebrow').textContent = p.opening.eyebrow;
      $('.sr-opening-title').textContent = p.opening.title;
      $('.sr-opening-caption').textContent = p.opening.caption;
      setLayerVisibility('opening');
      applyFlatNightVisuals();
    }

    function renderPlan() {
      const p = project();
      if (p.phase2) { renderOpening(); return; }
      const hasBim = !!(p.plan && p.plan.bimImage);
      if (!hasBim) planBimMode = false;
      const planImg = $('.sr-plan-img');
      const planNight = $('.sr-plan-night');
      planImg.style.transform = 'scale(1) translate3d(0,0,0)';
      if (planNight) planNight.style.transform = 'scale(1) translate3d(0,0,0)';
      planImg.src = planBimMode && hasBim ? p.plan.bimImage : p.plan.image;
      planImg.classList.toggle('is-bim', planBimMode);
      $('.sr-toggle-bim').hidden = !hasBim;
      $('.sr-toggle-bim').setAttribute('aria-pressed', String(planBimMode));
      $('.sr-bim-label').textContent = planBimMode ? 'Vista aérea' : 'Capa BIM';
      $('.sr-bim-note').hidden = !planBimMode;
      $('.sr-bim-note').textContent = p.plan.bimNote || '';
      const hintEl = $('.sr-plan-hint');
      if (hintEl) hintEl.textContent = p.plan.hint || 'Toca una zona para ver el espacio';
      syncProjectUiFlags();

      const zonesWrap = $('.sr-plan-zones');
      zonesWrap.innerHTML = '';
      p.plan.zones.forEach(z => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sr-zone-pin' + (z.id === selectedZoneId ? ' is-selected' : '');
        btn.style.left = z.x + '%';
        btn.style.top = z.y + '%';
        btn.innerHTML = `<span class="sr-zone-dot"></span><span class="sr-zone-label">${z.label}</span>`;
        btn.addEventListener('click', () => selectPlanZone(z.id));
        zonesWrap.appendChild(btn);
      });

      $('.sr-plan-zones').hidden = planBimMode;
      $('.sr-zone-card').hidden = !selectedZoneId || planBimMode;
      if (selectedZoneId && !planBimMode) fillZoneCard(selectedZoneId);
      setLayerVisibility('plan');
      applyFlatNightVisuals();

      // Lazy preload scene thumbnails once user actively opens plan
      preloadUrl(p.plan.image);
      (p.scenes || []).forEach(s => { if (s.thumb) preloadUrl(s.thumb); });
    }

    function fillZoneCard(id) {
      const sc = sceneById(id);
      if (!sc) return;
      $('.sr-zone-thumb').src = sc.thumb || sc.image;
      $('.sr-zone-thumb').alt = sc.name;
      $('.sr-zone-title').textContent = sc.name;
      $('.sr-zone-desc').textContent = sc.summary;
      $('.sr-zone-enter').textContent = sc.mode === 'panorama360' ? 'Recorrer 360' : 'Entrar al espacio';
      const badges = [];
      if (sc.conceptual) badges.push('<span class="sr-badge-pill">Propuesta conceptual de interior</span>');
      if (sc.mode === 'panorama360' && sc.conceptual) badges.push('<span class="sr-badge-pill sr-badge-muted">360° conceptual</span>');
      $('.sr-zone-badges').innerHTML = badges.join('');
    }

    function selectPlanZone(id) {
      selectedZoneId = id;
      $$('.sr-zone-pin').forEach((el, idx) => {
        el.classList.toggle('is-selected', project().plan.zones[idx].id === id);
      });
      fillZoneCard(id);
      $('.sr-zone-card').hidden = false;
    }

    function enterFromPlan(id) {
      const z = (project().plan.zones || []).find(item => item.id === id);
      const planImg = $('.sr-plan-img');
      if (z && !prefersReduced && viewState === 'plan') {
        const dx = (50 - z.x) * 0.35;
        const dy = (50 - z.y) * 0.35;
        const planTr = `translate3d(${dx}%, ${dy}%, 0) scale(1.24)`;
        planImg.style.transform = planTr;
        const planNight = $('.sr-plan-night');
        if (planNight) planNight.style.transform = planTr;
        setTimeout(() => openScene(id), 340);
      } else {
        openScene(id);
      }
    }

    function openScene(id, arrivalYawOverride) {
      if (id === '__plan__') {
        renderPlan();
        return;
      }
      const p = project();
      const target = sceneById(id);
      if (target && target.pendingPreview) {
        showToast(target.name + ' · Disponible al completar este proyecto');
        closeOverlays();
        return;
      }
      const scBase = target || (p.scenes || []).find(s => !s.pendingPreview) || p.scenes[0];
      if (!scBase) return;
      const sc = typeof arrivalYawOverride === 'number' ? Object.assign({}, scBase, { initialYaw: arrivalYawOverride }) : scBase;
      currentSceneId = sc.id;
      selectedZoneId = sc.id;
      cleanMode = false;
      shell.classList.remove('is-clean');
      closeOverlays();
      closeCompare();
      syncProjectUiFlags();
      setLayerVisibility('scene');

      const commitSceneHud = () => {
        // Labels & clean commercial badges (no D5 pending notices)
        $('.sr-scene-title').textContent = isMobileMQ() ? sc.shortName : sc.name;
        $('.sr-bar-name').textContent = sc.name;
        $('.sr-info-title').textContent = sc.name;
        $('.sr-info-text').textContent = sc.summary;
        $('.sr-info-meta').textContent = sc.meta || '';

        const bHtml = [];
        if (isMobileMQ() && sc.mobileBadgeText) {
          bHtml.push(`<span class="sr-badge-pill">${sc.mobileBadgeText}</span>`);
        } else if (sc.badgeText) {
          bHtml.push(`<span class="sr-badge-pill">${isMobileMQ() ? sc.badgeText.replace('Propuesta conceptual de interior · 360° conceptual', 'Propuesta conceptual · 360°') : sc.badgeText}</span>`);
        } else {
          if (sc.conceptual) bHtml.push(`<span class="sr-badge-pill">${isMobileMQ() ? 'Propuesta conceptual' : 'Propuesta conceptual de interior'}</span>`);
          if (sc.mode === 'panorama360' && sc.conceptual) bHtml.push('<span class="sr-badge-pill sr-badge-muted">360° conceptual</span>');
        }
        $('.sr-badges').innerHTML = bHtml.join('');

        const hintEl = $('.sr-swipe-hint');
        if (hintEl) {
          if (sc.mode === 'panorama360' && !swipeHintDismissed) {
            hintEl.classList.remove('is-gone');
            hintEl.hidden = false;
          } else {
            hintEl.hidden = true;
          }
        }

        // Hotspots DOM
        hotspotsLayer.innerHTML = '';
        (sc.hotspots || []).forEach(h => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sr-hotspot';
          btn.setAttribute('aria-label', 'Ir a ' + h.label);
          btn.innerHTML = `<span class="sr-hs-dot"></span><span class="sr-hs-label">${h.label}</span>`;
          if (sc.mode === 'flat_linked') {
            btn.style.left = h.x + '%';
            btn.style.top = h.y + '%';
          }
          btn.addEventListener('pointerdown', e => e.stopPropagation());
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const dest = sceneById(h.target);
            if (sc.mode === 'panorama360' && panoRenderer && dest && dest.mode === 'panorama360' && !dest.pendingPreview) {
              // Subtle forward impulse while keeping previous pano visible until next 4K texture is decoded + GPU-uploaded
              if (!prefersReduced) {
                tYaw = ((h.yaw || 0) * Math.PI) / 180;
                tPitch = Math.max(pMinPitch, Math.min(pMaxPitch, ((h.pitch || 0) * Math.PI) / 180));
                tFov = Math.max(pMinFov, pFov - 4);
              }
              openScene(h.target, h.arrivalYaw);
            } else {
              openScene(h.target, h.arrivalYaw);
            }
          });
          hotspotsLayer.appendChild(btn);
        });

        renderMiniDots();
        renderStripAndSheet();
        applyFlatNightVisuals();
        preloadAdjacent(sc);
      };

      // Dual mode switch
      fScale = 1; fX = 0; fY = 0;
      if (sc.mode === 'panorama360' && typeof THREE !== 'undefined') {
        const wasLive = panoIsLive && !!panoRenderer;
        if (!wasLive) commitSceneHud();
        flatStage.classList.add('is-pano-hidden');
        startPanorama360(sc, () => {
          if (wasLive) commitSceneHud();
          else {
            applyFlatNightVisuals();
            preloadAdjacent(sc);
          }
        });
      } else {
        disposePano();
        commitSceneHud();
        flatStage.classList.remove('is-pano-hidden');
        const nextEl = activeImgSlot === 'A' ? flatB : flatA;
        const prevEl = activeImgSlot === 'A' ? flatA : flatB;
        activeImgSlot = activeImgSlot === 'A' ? 'B' : 'A';
        nextEl.src = sc.image;
        loadedImages.add(sc.image);
        nextEl.style.opacity = '1';
        prevEl.style.opacity = '0';
        applyFlatTransform();
      }
    }

    function renderMiniDots() {
      const p = project();
      [['.sr-mini-img', '.sr-mini-dots'], ['.sr-sheet-mini-img', '.sr-sheet-mini-dots']].forEach(([imgSel, dotSel]) => {
        const im = $(imgSel); if (im && p.plan) im.src = p.plan.image;
        const wrap = $(dotSel); if (!wrap || !p.plan) return;
        wrap.innerHTML = '';
        p.plan.zones.forEach(z => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'sr-mini-dot' + (z.id === currentSceneId ? ' is-current' : '');
          b.style.left = z.x + '%'; b.style.top = z.y + '%';
          b.title = z.label;
          b.setAttribute('aria-label', z.label);
          b.addEventListener('click', e => { e.stopPropagation(); openScene(z.id); });
          wrap.appendChild(b);
        });
      });
    }

    function renderStripAndSheet() {
      const scenes = project().scenes || [];
      const strip = $('.sr-strip');
      strip.innerHTML = '';
      scenes.forEach(sc => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sr-strip-item' + (sc.id === currentSceneId ? ' is-current' : '');
        b.innerHTML = `<img src="${sc.thumb || sc.image}" alt="" /><span>${sc.shortName}</span>`;
        b.addEventListener('click', () => openScene(sc.id));
        strip.appendChild(b);
      });

      const list = $('.sr-sheet-list');
      list.innerHTML = '';
      scenes.forEach(sc => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sr-sheet-item' + (sc.id === currentSceneId ? ' is-current' : '');
        const sub = sc.pendingPreview ? 'Próximo espacio' : (sc.mode === 'panorama360' ? 'Recorrido 360° conceptual' : (sc.conceptual ? 'Propuesta conceptual' : 'Render real'));
        b.innerHTML = `<img src="${sc.thumb || sc.image}" alt="" /><div><strong>${sc.name}</strong><span>${sub}</span></div>`;
        b.addEventListener('click', () => openScene(sc.id));
        list.appendChild(b);
      });
    }

    // --- Event Wiring ---
    $('.sr-enter-plan').addEventListener('click', () => renderPlan());
    $('.sr-enter-direct').addEventListener('click', () => {
      const first = (project().scenes || []).find(s => !s.pendingPreview) || (project().scenes || [])[0];
      if (first) enterFromPlan(first.id);
    });
    $('.sr-back-opening').addEventListener('click', () => renderOpening());
    $('.sr-toggle-bim').addEventListener('click', () => { planBimMode = !planBimMode; renderPlan(); });
    $('.sr-zone-close').addEventListener('click', () => { selectedZoneId = null; $('.sr-zone-card').hidden = true; $$('.sr-zone-pin').forEach(e => e.classList.remove('is-selected')); });
    $('.sr-zone-enter').addEventListener('click', () => { if (selectedZoneId) enterFromPlan(selectedZoneId); });
    $$('.sr-to-plan').forEach(b => b.addEventListener('click', () => renderPlan()));
    $('.sr-go-cerro').addEventListener('click', () => { if (opts.onRequestProject) opts.onRequestProject('cerro'); else setProject('cerro'); });
    $('.sr-open-render').addEventListener('click', () => { if (opts.onRequestRender) opts.onRequestRender(); });

    $('.sr-toggle-mini').addEventListener('click', () => {
      miniOpen = !miniOpen;
      $('.sr-miniplan').hidden = !miniOpen;
      $('.sr-toggle-mini').setAttribute('aria-pressed', String(miniOpen));
    });
    $('.sr-toggle-strip').addEventListener('click', () => {
      stripOpen = !stripOpen;
      $('.sr-strip').hidden = !stripOpen;
      $('.sr-toggle-strip').setAttribute('aria-expanded', String(stripOpen));
    });
    $$('.sr-toggle-info').forEach(b => b.addEventListener('click', () => {
      menuOpen = false; $('.sr-more-menu').hidden = true;
      showInfo = !showInfo;
      $('.sr-info-pop').hidden = !showInfo;
    }));
    $$('.sr-open-compare').forEach(b => b.addEventListener('click', () => openCompare()));
    $('.sr-cmp-close').addEventListener('click', () => closeCompare());
    $('.sr-cmp-reset').addEventListener('click', () => { cmpScale = 1; cmpX = 0; cmpY = 0; applyCmpTransform(); });
    $('.sr-info-close').addEventListener('click', () => { showInfo = false; $('.sr-info-pop').hidden = true; });
    $('.sr-menu-bim').addEventListener('click', () => { planBimMode = true; renderPlan(); });

    // Compare synchronized pan/zoom handlers (only active when pair.synced === true)
    const cmpGrid = $('.sr-cmp-grid');
    cmpGrid.addEventListener('pointerdown', e => {
      e.stopPropagation();
      const pair = (project().comparePairs || [])[cmpIdx];
      if (!pair || !pair.synced) return;
      cmpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      cmpGrid.setPointerCapture(e.pointerId);
      if (cmpPointers.size === 1) cmpDrag = { x: e.clientX, y: e.clientY };
      else if (cmpPointers.size === 2) {
        const pts = [...cmpPointers.values()];
        cmpPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });
    cmpGrid.addEventListener('pointermove', e => {
      e.stopPropagation();
      const pair = (project().comparePairs || [])[cmpIdx];
      if (!pair || !pair.synced || !cmpPointers.has(e.pointerId)) return;
      const prev = cmpPointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      cmpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (cmpPointers.size === 2) {
        const pts = [...cmpPointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (cmpPinch) { cmpScale *= d / Math.max(10, cmpPinch); applyCmpTransform(); }
        cmpPinch = d; return;
      }
      if (cmpDrag && cmpScale > 1.01) {
        const pane = cmpGrid.querySelector('.sr-cmp-pane').getBoundingClientRect();
        cmpX += (dx / Math.max(1, pane.width)) * 100;
        cmpY += (dy / Math.max(1, pane.height)) * 100;
        applyCmpTransform();
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => {
      cmpGrid.addEventListener(ev, e => {
        e.stopPropagation();
        cmpPointers.delete(e.pointerId);
        if (cmpPointers.size < 2) cmpPinch = null;
        if (cmpPointers.size === 0) cmpDrag = null;
      });
    });
    cmpGrid.addEventListener('wheel', e => {
      e.stopPropagation();
      const pair = (project().comparePairs || [])[cmpIdx];
      if (!pair || !pair.synced) return;
      e.preventDefault();
      cmpScale *= Math.exp(-e.deltaY * 0.0014);
      applyCmpTransform();
    }, { passive: false });

    $('.sr-open-sheet').addEventListener('click', () => {
      menuOpen = false; $('.sr-more-menu').hidden = true;
      sheetOpen = !sheetOpen;
      $('.sr-sheet').hidden = !sheetOpen;
      $('.sr-sheet-backdrop').hidden = !sheetOpen;
      $('.sr-open-sheet').setAttribute('aria-expanded', String(sheetOpen));
    });
    $('.sr-sheet-close').addEventListener('click', closeOverlays);
    $('.sr-sheet-backdrop').addEventListener('click', closeOverlays);
    $('.sr-open-menu').addEventListener('click', () => {
      sheetOpen = false; $('.sr-sheet').hidden = true; $('.sr-sheet-backdrop').hidden = true;
      menuOpen = !menuOpen;
      $('.sr-more-menu').hidden = !menuOpen;
      $('.sr-open-menu').setAttribute('aria-expanded', String(menuOpen));
    });

    $$('.sr-toggle-fs').forEach(b => b.addEventListener('click', () => {
      menuOpen = false; $('.sr-more-menu').hidden = true;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
      } else {
        const reqFn = shell.requestFullscreen || shell.webkitRequestFullscreen;
        if (reqFn) Promise.resolve(reqFn.call(shell)).catch(() => {});
      }
    }));

    // Flat linked pan/zoom + tap-to-toggle-clean-mode
    const sceneEl = $('.sr-scene');
    sceneEl.addEventListener('pointerdown', e => {
      if (e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) return;
      if (panoRenderer) {
        panoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        sceneEl.setPointerCapture(e.pointerId);
        if (panoPointers.size === 1) { panoDrag = [e.clientX, e.clientY]; panoMoved = false; vYaw = 0; vPitch = 0; }
        else if (panoPointers.size === 2) {
          const pts = [...panoPointers.values()];
          panoPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
        return;
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      sceneEl.setPointerCapture(e.pointerId);
      if (pointers.size === 1) { dragStart = { x: e.clientX, y: e.clientY }; dragMoved = false; }
      else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });
    sceneEl.addEventListener('pointermove', e => {
      if (panoRenderer && panoPointers.has(e.pointerId)) {
        panoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (panoPointers.size === 2) {
          const pts = [...panoPointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (panoPinch) tFov = Math.max(pMinFov, Math.min(pMaxFov, tFov - (d - panoPinch) * 0.12));
          panoPinch = d; panoMoved = true; return;
        }
        if (panoDrag) {
          const dx = e.clientX - panoDrag[0], dy = e.clientY - panoDrag[1];
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            panoMoved = true;
            if (!swipeHintDismissed) {
              swipeHintDismissed = true;
              const h = $('.sr-swipe-hint');
              if (h) { h.classList.add('is-gone'); setTimeout(() => { h.hidden = true; }, 340); }
            }
          }
          const dYaw = dx * 0.0052;
          const dPitch = dy * 0.0046;
          tYaw += dYaw;
          tPitch = Math.max(pMinPitch, Math.min(pMaxPitch, tPitch + dPitch));
          vYaw = dYaw * 0.72;
          vPitch = dPitch * 0.65;
          panoDrag = [e.clientX, e.clientY];
        }
        return;
      }
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const pts = [...pointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch) { fScale *= d / Math.max(10, lastPinch); applyFlatTransform(); }
        lastPinch = d; dragMoved = true; return;
      }
      if (dragStart && (Math.abs(e.clientX - dragStart.x) > 6 || Math.abs(e.clientY - dragStart.y) > 6)) dragMoved = true;
      if (dragMoved && fScale > 1.02) {
        const r = sceneEl.getBoundingClientRect();
        fX += (dx / r.width) * 100; fY += (dy / r.height) * 100;
        applyFlatTransform();
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => {
      sceneEl.addEventListener(ev, e => {
        if (panoRenderer && panoPointers.has(e.pointerId)) {
          if (ev === 'pointerup' && panoPointers.size === 1 && !panoMoved && viewState === 'scene') {
            if (!e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) {
              if (sheetOpen || menuOpen) closeOverlays();
              else { cleanMode = !cleanMode; shell.classList.toggle('is-clean', cleanMode); }
            }
          }
          panoPointers.delete(e.pointerId);
          if (panoPointers.size < 2) panoPinch = null;
          if (panoPointers.size === 0) panoDrag = null;
          return;
        }
        if (ev === 'pointerup' && pointers.size === 1 && !dragMoved && viewState === 'scene') {
          if (!e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) {
            if (sheetOpen || menuOpen) closeOverlays();
            else { cleanMode = !cleanMode; shell.classList.toggle('is-clean', cleanMode); }
          }
        }
        pointers.delete(e.pointerId);
        if (pointers.size < 2) lastPinch = null;
      });
    });
    sceneEl.addEventListener('wheel', e => {
      if (viewState !== 'scene') return;
      e.preventDefault();
      if (panoRenderer) { tFov = Math.max(pMinFov, Math.min(pMaxFov, tFov + e.deltaY * 0.04)); }
      else { fScale *= Math.exp(-e.deltaY * 0.0012); applyFlatTransform(); }
    }, { passive: false });

    // Keyboard accessibility
    window.addEventListener('keydown', e => {
      if (!isActive || e.target.matches('input, textarea, select')) return;
      if (e.key === 'Escape') {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) {
          const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
          if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
        }
        else if (cmpOpen) closeCompare();
        else if (sheetOpen || menuOpen || showInfo) closeOverlays();
        else if (viewState === 'scene') renderPlan();
        else if (viewState === 'plan') renderOpening();
      } else if (viewState === 'scene' && panoRenderer && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        tYaw += e.key === 'ArrowLeft' ? 0.22 : -0.22;
      }
    });

    window.addEventListener('resize', () => {
      if (!isActive) return;
      if (cmpOpen) renderCompare();
      if (viewState === 'scene') {
        const sc = sceneById(currentSceneId);
        if (sc) {
          $('.sr-scene-title').textContent = isMobileMQ() ? sc.shortName : sc.name;
          const bHtml = [];
          if (isMobileMQ() && sc.mobileBadgeText) bHtml.push(`<span class="sr-badge-pill">${sc.mobileBadgeText}</span>`);
          else if (sc.badgeText) bHtml.push(`<span class="sr-badge-pill">${sc.badgeText}</span>`);
          $('.sr-badges').innerHTML = bHtml.join('');
        }
        syncPanoSize();
      }
    });

    function handleFullscreenChange() {
      if (!isActive || !panoRenderer) return;
      syncPanoSize();
      requestAnimationFrame(() => { if (isActive && panoRenderer) syncPanoSize(); });
      setTimeout(() => { if (isActive && panoRenderer) syncPanoSize(); }, 100);
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => { if (isActive && panoRenderer) syncPanoSize(); });
      ro.observe(shell);
      ro.observe(root);
    }

    function setProject(id) {
      projectId = data.projects[id] ? id : 'cerro';
      selectedZoneId = null; currentSceneId = null; planBimMode = false; cmpIdx = 0;
      closeCompare();
      disposePano();
      syncProjectUiFlags();
      if (isActive) renderOpening();
    }

    function setActive(flag, targetSceneId) {
      isActive = !!flag;
      if (isActive) {
        syncProjectUiFlags();
        if (targetSceneId && sceneById(targetSceneId)) openScene(targetSceneId);
        else if (viewState === 'scene' && currentSceneId) openScene(currentSceneId);
        else if (viewState === 'plan') renderPlan();
        else renderOpening();
      } else {
        closeCompare();
        disposePano();
      }
    }

    function setPanoView(yawDeg, pitchDeg, fov) {
      if (!panoRenderer || !panoCamera) return false;
      vYaw = 0; vPitch = 0;
      tYaw = pYaw = (yawDeg * Math.PI) / 180;
      tPitch = pPitch = Math.max(pMinPitch, Math.min(pMaxPitch, ((pitchDeg || 0) * Math.PI) / 180));
      if (typeof fov === 'number') tFov = pFov = Math.max(pMinFov, Math.min(pMaxFov, fov));
      panoCamera.fov = pFov;
      panoCamera.updateProjectionMatrix();
      panoCamera.rotation.set(pPitch, pYaw, 0, 'YXZ');
      panoRenderer.render(panoScene, panoCamera);
      const sc = sceneById(currentSceneId);
      if (sc) updatePanoHotspots(sc);
      return true;
    }

    function getPanoView() {
      return {
        yawDeg: Number(((pYaw * 180) / Math.PI).toFixed(1)),
        pitchDeg: Number(((pPitch * 180) / Math.PI).toFixed(1)),
        fov: Number(pFov.toFixed(1))
      };
    }

    function setNightMode(flag) {
      isNightMode = !!flag;
      targetNightMix = isNightMode ? 1.0 : 0.0;
      nightAnimFrom = nightMix;
      nightAnimStart = performance.now();
      if (prefersReduced) {
        nightMix = targetNightMix;
        if (panoUniforms) panoUniforms.uNightMix.value = nightMix;
      }
      if (viewState === 'scene') {
        const sc = sceneById(currentSceneId);
        if (sc) {
          if (sc.mode === 'panorama360' && sc.nightSrc && isNightMode) ensureNightTextureLoaded(sc);
          scheduleIdlePreload(sc);
        }
      }
      applyFlatNightVisuals();
      if (panoRenderer && panoScene && panoCamera && panoIsLive) {
        syncPanoSize();
      }
    }

    function getRenderDiagnostics() {
      const r = shell.getBoundingClientRect();
      const rr = r.width >= 2 && r.height >= 2 ? r : root.getBoundingClientRect();
      const tex = panoUniforms ? panoUniforms.uDayTex.value : (panoSphere && panoSphere.material ? panoSphere.material.map : null);
      return {
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        cssW: Math.round(rr.width),
        cssH: Math.round(rr.height),
        bufW: panoCanvas ? panoCanvas.width : 0,
        bufH: panoCanvas ? panoCanvas.height : 0,
        maxTextureSize: panoRenderer && panoRenderer.capabilities ? panoRenderer.capabilities.maxTextureSize : 0,
        isFullscreen: !!(document.fullscreenElement || document.webkitFullscreenElement),
        nightMode: isNightMode,
        hasNightTex: panoUniforms ? panoUniforms.uHasNightTex.value > 0.5 : false,
        isTransitioning,
        decodedCacheSize: decodedImgCache.size,
        panoOpacity: panoCanvas ? panoCanvas.style.opacity : '',
        maxAnisotropy: panoRenderer && panoRenderer.capabilities.getMaxAnisotropy ? panoRenderer.capabilities.getMaxAnisotropy() : 1,
        texAnisotropy: tex ? tex.anisotropy : 0,
        generateMipmaps: tex ? tex.generateMipmaps : null,
        fov: Number(pFov.toFixed(1)),
        minFov: pMinFov,
        maxFov: pMaxFov
      };
    }

    return { setActive, setProject, setNightMode, openScene, openPlan: renderPlan, setPanoView, getPanoView, getRenderDiagnostics, getState: () => ({ projectId, viewState, currentSceneId, isNightMode }) };
  }

  window.initBuenSitioShowroom = initShowroom;
})();
