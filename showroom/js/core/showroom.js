/* Buen Sitio — recorrido virtual: estado, vistas y API pública */
(function () {
  function initShowroom(opts) {
    const BS = window.BuenSitioTour;
    const root = document.getElementById(opts.rootId);
    const data = window.__SHOWROOM_DATA__;
    if (!root || !data) return null;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileMQ = () => window.innerWidth <= 768;
    const S = {
      projectId: data.defaultProject || 'cerro',
      isActive: false,
      viewState: 'opening',
      selectedZoneId: null,
      currentSceneId: null,
      planBimMode: false,
      cleanMode: false,
      showInfo: false,
      sheetOpen: false,
      menuOpen: false,
      miniOpen: false,
      stripOpen: false,
      loadedImages: new Set(),
      fScale: 1,
      fX: 0,
      fY: 0,
      activeImgSlot: 'A',
      pointers: new Map(),
      dragStart: null,
      dragMoved: false,
      lastPinch: null,
      panoRenderer: null,
      panoScene: null,
      panoCamera: null,
      panoSphere: null,
      panoRaf: null,
      panoPrevRT: null,
      panoFadeScene: null,
      panoFadeCam: null,
      panoFadeMat: null,
      panoFadeQuad: null,
      panoTransAlpha: 0,
      panoTransStart: 0,
      panoActiveScene: null,
      panoIsLive: false,
      panoSceneLoadToken: 0,
      pYaw: 0,
      pPitch: 0,
      pFov: 76,
      tYaw: 0,
      tPitch: 0,
      tFov: 76,
      vYaw: 0,
      vPitch: 0,
      pMinFov: 56,
      pMaxFov: 86,
      pMinPitch: -1.05,
      pMaxPitch: 1.05,
      panoDrag: null,
      panoMoved: false,
      panoPointers: new Map(),
      panoPinch: null,
      toastTimer: null,
      isTransitioning: false,
      swipeHintDismissed: false,
      isNightMode: false,
      nightMix: 0,
      targetNightMix: 0,
      nightAnimStart: 0,
      nightAnimFrom: 0,
      panoUniforms: null,
      dayTexCache: null,
      nightTexCache: null,
      currentNightSrcLoaded: null,
      cmpOpen: false,
      cmpIdx: 0,
      cmpScale: 1,
      cmpX: 0,
      cmpY: 0,
      cmpDrag: null,
      cmpPinch: null,
      cmpPointers: new Map()
    };

    const { esc } = BS;
    const $ = sel => root.querySelector(sel);
    const $$ = sel => [...root.querySelectorAll(sel)];
    const project = () => data.projects[S.projectId];
    const sceneById = id => (project().scenes || []).find(s => s.id === id);

    const host = {
      data, project, sceneById,
      get projectId() { return S.projectId; },
      get isActive() { return S.isActive; },
      get loadedImages() { return S.loadedImages; },
      get isNightMode() { return S.isNightMode; }
    };
    const { decodedImgCache, preloadUrl, loadDecodedImage, cancelIdlePreload, scheduleIdlePreload, preloadAdjacent } = BS.createImageCache(host);

    BS.renderTemplate(root, data);

    const shell = $('.sr-shell');
    const flatA = $('.sr-flat-a');
    const flatB = $('.sr-flat-b');
    const flatStage = $('.sr-flat-stage');
    const hotspotsLayer = $('.sr-hotspots');

    S.panoCanvas = $('.sr-pano-canvas');
    function showToast(msg) {
      const el = $('.sr-toast');
      if (!el) return;
      el.textContent = msg;
      el.hidden = false;
      clearTimeout(S.toastTimer);
      S.toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
    }

    function applyFlatNightVisuals() {
      shell.classList.toggle('is-night', S.isNightMode);
      const p = project();
      if (!p) return;

      // Opening night overlay
      const opNight = $('.sr-opening-night');
      const opDay = $('.sr-opening-img');
      if (opNight && opDay) {
        const src = p.opening && (p.opening.nightSrc || p.opening.nightImage);
        if (S.isNightMode && src) {
          if (opNight.getAttribute('src') !== src) opNight.src = src;
          opNight.classList.add('has-src');
          opDay.classList.remove('is-css-night');
        } else {
          opNight.classList.remove('has-src');
          opDay.classList.toggle('is-css-night', S.isNightMode && !src);
        }
      }

      // Plan night overlay (disabled while BIM layer is active)
      const plNight = $('.sr-plan-night');
      const plDay = $('.sr-plan-img');
      if (plNight && plDay) {
        const src = !S.planBimMode && p.plan && (p.plan.nightSrc || p.plan.nightImage);
        if (S.isNightMode && src) {
          if (plNight.getAttribute('src') !== src) plNight.src = src;
          plNight.classList.add('has-src');
          plDay.classList.remove('is-css-night');
        } else {
          plNight.classList.remove('has-src');
          plDay.classList.toggle('is-css-night', S.isNightMode && !S.planBimMode && !src);
        }
      }

      // Flat scene night overlay
      const flNight = $('.sr-flat-night');
      const flStage = $('.sr-flat-stage');
      const sc = sceneById(S.currentSceneId);
      if (flNight && flStage && sc && sc.mode !== 'panorama360') {
        const src = sc.nightSrc;
        if (S.isNightMode && src) {
          if (flNight.getAttribute('src') !== src) flNight.src = src;
          flNight.classList.add('has-src');
          flStage.classList.remove('is-css-night');
        } else {
          flNight.classList.remove('has-src');
          flStage.classList.toggle('is-css-night', S.isNightMode && !src);
        }
      } else if (flNight && flStage) {
        flNight.classList.remove('has-src');
        flStage.classList.remove('is-css-night');
      }
    }

    function setLayerVisibility(mode) {
      S.viewState = mode;
      shell.dataset.view = mode;
      $('.sr-opening').hidden = mode !== 'opening';
      $('.sr-plan').hidden = mode !== 'plan';
      $('.sr-scene').hidden = mode !== 'scene';
      $('.sr-phase2').hidden = mode !== 'phase2';
      if (mode !== 'scene') {
        disposePano();
        closeOverlays();
        closeCompare();
        const ld = $('.sr-loading-overlay'); if (ld) ld.hidden = true;
        const er = $('.sr-error-overlay'); if (er) er.hidden = true;
      }
    }

    function closeOverlays() {
      S.sheetOpen = false; S.menuOpen = false; S.showInfo = false;
      $('.sr-sheet').hidden = true;
      $('.sr-sheet-backdrop').hidden = true;
      $('.sr-more-menu').hidden = true;
      $('.sr-info-pop').hidden = true;
      $('.sr-open-sheet').setAttribute('aria-expanded', 'false');
      $('.sr-open-menu').setAttribute('aria-expanded', 'false');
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
      const maxP = Math.max(0, (S.fScale - 1) * 42);
      S.fScale = Math.max(1, Math.min(2.2, S.fScale));
      S.fX = Math.max(-maxP, Math.min(maxP, S.fX));
      S.fY = Math.max(-maxP, Math.min(maxP, S.fY));
      const tr = `translate3d(${S.fX.toFixed(2)}%, ${S.fY.toFixed(2)}%, 0) scale(${S.fScale.toFixed(3)})`;
      flatA.style.transform = tr;
      flatB.style.transform = tr;
      const flNight = $('.sr-flat-night');
      if (flNight) flNight.style.transform = tr;
      // Keep flat hotspots anchored to exact image coordinates during pan/zoom
      const sc = sceneById(S.currentSceneId);
      if (sc && sc.mode === 'flat_linked') {
        [...hotspotsLayer.children].forEach((el, idx) => {
          const h = sc.hotspots[idx];
          if (!h) return;
          const xPct = (h.x - 50) * S.fScale + 50 + S.fX;
          const yPct = (h.y - 50) * S.fScale + 50 + S.fY;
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
        $('.sr-p2-chips').innerHTML = (p.plannedSpaces || []).map(s => `<span class="sr-p2-chip">${esc(s)}</span>`).join('');
        setLayerVisibility('phase2');
        return;
      }
      const img = $('.sr-opening-img');
      const wantSrcset = p.opening.mobileImage ? `${p.opening.mobileImage} 720w, ${p.opening.image} 1280w` : '';
      if (wantSrcset) {
        if (img.getAttribute('srcset') !== wantSrcset) img.setAttribute('srcset', wantSrcset);
        if (img.getAttribute('sizes') !== '(max-width: 768px) 100vw, 1280px') img.setAttribute('sizes', '(max-width: 768px) 100vw, 1280px');
      } else if (img.hasAttribute('srcset')) {
        img.removeAttribute('srcset');
        img.removeAttribute('sizes');
      }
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
      if (!hasBim) S.planBimMode = false;
      const planImg = $('.sr-plan-img');
      const planNight = $('.sr-plan-night');
      planImg.style.transform = 'scale(1) translate3d(0,0,0)';
      if (planNight) planNight.style.transform = 'scale(1) translate3d(0,0,0)';
      planImg.src = S.planBimMode && hasBim ? p.plan.bimImage : p.plan.image;
      planImg.classList.toggle('is-bim', S.planBimMode);
      $('.sr-toggle-bim').hidden = !hasBim;
      $('.sr-toggle-bim').setAttribute('aria-pressed', String(S.planBimMode));
      $('.sr-bim-label').textContent = S.planBimMode ? 'Vista aérea' : 'Capa BIM';
      $('.sr-bim-note').hidden = !S.planBimMode;
      $('.sr-bim-note').textContent = p.plan.bimNote || '';
      const hintEl = $('.sr-plan-hint');
      if (hintEl) hintEl.textContent = p.plan.hint || 'Toca una zona para ver el espacio';
      syncProjectUiFlags();

      const zonesWrap = $('.sr-plan-zones');
      zonesWrap.innerHTML = '';
      p.plan.zones.forEach(z => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sr-zone-pin' + (z.id === S.selectedZoneId ? ' is-selected' : '');
        btn.style.left = z.x + '%';
        btn.style.top = z.y + '%';
        btn.innerHTML = `<span class="sr-zone-dot"></span><span class="sr-zone-label">${esc(z.label)}</span>`;
        btn.addEventListener('click', () => selectPlanZone(z.id));
        zonesWrap.appendChild(btn);
      });

      $('.sr-plan-zones').hidden = S.planBimMode;
      $('.sr-zone-card').hidden = !S.selectedZoneId || S.planBimMode;
      if (S.selectedZoneId && !S.planBimMode) fillZoneCard(S.selectedZoneId);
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
      S.selectedZoneId = id;
      $$('.sr-zone-pin').forEach((el, idx) => {
        el.classList.toggle('is-selected', project().plan.zones[idx].id === id);
      });
      fillZoneCard(id);
      $('.sr-zone-card').hidden = false;
    }

    function enterFromPlan(id) {
      const z = (project().plan.zones || []).find(item => item.id === id);
      const planImg = $('.sr-plan-img');
      if (z && !prefersReduced && S.viewState === 'plan') {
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
      S.currentSceneId = sc.id;
      S.selectedZoneId = sc.id;
      S.cleanMode = false;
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
          bHtml.push(`<span class="sr-badge-pill">${esc(sc.mobileBadgeText)}</span>`);
        } else if (sc.badgeText) {
          bHtml.push(`<span class="sr-badge-pill">${esc(isMobileMQ() ? sc.badgeText.replace('Propuesta conceptual de interior · 360° conceptual', 'Propuesta conceptual · 360°') : sc.badgeText)}</span>`);
        } else {
          if (sc.conceptual) bHtml.push(`<span class="sr-badge-pill">${isMobileMQ() ? 'Propuesta conceptual' : 'Propuesta conceptual de interior'}</span>`);
          if (sc.mode === 'panorama360' && sc.conceptual) bHtml.push('<span class="sr-badge-pill sr-badge-muted">360° conceptual</span>');
        }
        $('.sr-badges').innerHTML = bHtml.join('');

        const hintEl = $('.sr-swipe-hint');
        if (hintEl) {
          if (sc.mode === 'panorama360' && !S.swipeHintDismissed) {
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
          btn.innerHTML = `<span class="sr-hs-dot"></span><span class="sr-hs-label">${esc(h.label)}</span>`;
          if (sc.mode === 'flat_linked') {
            btn.style.left = h.x + '%';
            btn.style.top = h.y + '%';
          }
          btn.addEventListener('pointerdown', e => e.stopPropagation());
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const dest = sceneById(h.target);
            if (sc.mode === 'panorama360' && S.panoRenderer && dest && dest.mode === 'panorama360' && !dest.pendingPreview) {
              // Subtle forward impulse while keeping previous pano visible until next 4K texture is decoded + GPU-uploaded
              if (!prefersReduced) {
                S.tYaw = ((h.yaw || 0) * Math.PI) / 180;
                S.tPitch = Math.max(S.pMinPitch, Math.min(S.pMaxPitch, ((h.pitch || 0) * Math.PI) / 180));
                S.tFov = Math.max(S.pMinFov, S.pFov - 4);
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
      S.fScale = 1; S.fX = 0; S.fY = 0;
      if (sc.mode === 'panorama360') {
        const wasLive = S.panoIsLive && !!S.panoRenderer;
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
        const nextEl = S.activeImgSlot === 'A' ? flatB : flatA;
        const prevEl = S.activeImgSlot === 'A' ? flatA : flatB;
        S.activeImgSlot = S.activeImgSlot === 'A' ? 'B' : 'A';
        nextEl.src = sc.image;
        S.loadedImages.add(sc.image);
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
          b.className = 'sr-mini-dot' + (z.id === S.currentSceneId ? ' is-current' : '');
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
        b.className = 'sr-strip-item' + (sc.id === S.currentSceneId ? ' is-current' : '');
        b.innerHTML = `<img src="${esc(sc.thumb || sc.image)}" alt="" loading="lazy" decoding="async" /><span>${esc(sc.shortName)}</span>`;
        b.addEventListener('click', () => openScene(sc.id));
        strip.appendChild(b);
      });

      const list = $('.sr-sheet-list');
      list.innerHTML = '';
      scenes.forEach(sc => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sr-sheet-item' + (sc.id === S.currentSceneId ? ' is-current' : '');
        const sub = sc.pendingPreview ? 'Próximo espacio' : (sc.mode === 'panorama360' ? 'Recorrido 360° conceptual' : (sc.conceptual ? 'Propuesta conceptual' : 'Render real'));
        b.innerHTML = `<img src="${esc(sc.thumb || sc.image)}" alt="" loading="lazy" decoding="async" /><div><strong>${esc(sc.name)}</strong><span>${sub}</span></div>`;
        b.addEventListener('click', () => openScene(sc.id));
        list.appendChild(b);
      });
    }

    // Los módulos se llaman entre sí a través de ctx
    const ctx = {
      S, opts, root, data, prefersReduced, isMobileMQ, $, $$, project, sceneById, shell, flatA, flatB, flatStage, hotspotsLayer, decodedImgCache, preloadUrl, loadDecodedImage, cancelIdlePreload, scheduleIdlePreload, preloadAdjacent
    };
    const panorama = BS.createPanorama(ctx);
    const compare = BS.createCompare(ctx);
    const gestures = BS.createGestures(ctx);
    Object.assign(ctx, panorama, compare, { applyFlatTransform, closeOverlays, renderOpening, renderPlan });
    const { applyCmpTransform, closeCompare, disposePano, ensureNightTextureLoaded, openCompare, renderCompare, startPanorama360, syncPanoSize, updatePanoHotspots } = ctx;

    // --- Event Wiring ---
    const retrySceneBtn = $('.sr-retry-scene');
    if (retrySceneBtn) {
      retrySceneBtn.addEventListener('click', () => {
        const errEl = $('.sr-error-overlay');
        if (errEl) errEl.hidden = true;
        if (S.currentSceneId) openScene(S.currentSceneId);
      });
    }
    $('.sr-enter-plan').addEventListener('click', () => renderPlan());
    $('.sr-enter-direct').addEventListener('click', () => {
      const first = (project().scenes || []).find(s => !s.pendingPreview) || (project().scenes || [])[0];
      if (first) enterFromPlan(first.id);
    });
    $('.sr-back-opening').addEventListener('click', () => renderOpening());
    $('.sr-toggle-bim').addEventListener('click', () => { S.planBimMode = !S.planBimMode; renderPlan(); });
    $('.sr-zone-close').addEventListener('click', () => { S.selectedZoneId = null; $('.sr-zone-card').hidden = true; $$('.sr-zone-pin').forEach(e => e.classList.remove('is-selected')); });
    $('.sr-zone-enter').addEventListener('click', () => { if (S.selectedZoneId) enterFromPlan(S.selectedZoneId); });
    $$('.sr-to-plan').forEach(b => b.addEventListener('click', () => renderPlan()));
    $('.sr-go-cerro').addEventListener('click', () => { if (opts.onRequestProject) opts.onRequestProject('cerro'); else setProject('cerro'); });
    $('.sr-open-render').addEventListener('click', () => { if (opts.onRequestRender) opts.onRequestRender(); });

    $('.sr-toggle-mini').addEventListener('click', () => {
      S.miniOpen = !S.miniOpen;
      $('.sr-miniplan').hidden = !S.miniOpen;
      $('.sr-toggle-mini').setAttribute('aria-pressed', String(S.miniOpen));
    });
    $('.sr-toggle-strip').addEventListener('click', () => {
      S.stripOpen = !S.stripOpen;
      $('.sr-strip').hidden = !S.stripOpen;
      $('.sr-toggle-strip').setAttribute('aria-expanded', String(S.stripOpen));
    });
    $$('.sr-toggle-info').forEach(b => b.addEventListener('click', () => {
      S.menuOpen = false; $('.sr-more-menu').hidden = true;
      S.showInfo = !S.showInfo;
      $('.sr-info-pop').hidden = !S.showInfo;
    }));
    $$('.sr-open-compare').forEach(b => b.addEventListener('click', () => openCompare()));
    $('.sr-cmp-close').addEventListener('click', () => closeCompare());
    $('.sr-cmp-reset').addEventListener('click', () => { S.cmpScale = 1; S.cmpX = 0; S.cmpY = 0; applyCmpTransform(); });
    $('.sr-info-close').addEventListener('click', () => { S.showInfo = false; $('.sr-info-pop').hidden = true; });
    $('.sr-menu-bim').addEventListener('click', () => { S.planBimMode = true; renderPlan(); });
    compare.bind();

    $('.sr-open-sheet').addEventListener('click', () => {
      S.menuOpen = false; $('.sr-more-menu').hidden = true;
      S.sheetOpen = !S.sheetOpen;
      $('.sr-sheet').hidden = !S.sheetOpen;
      $('.sr-sheet-backdrop').hidden = !S.sheetOpen;
      $('.sr-open-sheet').setAttribute('aria-expanded', String(S.sheetOpen));
    });
    $('.sr-sheet-close').addEventListener('click', closeOverlays);
    $('.sr-sheet-backdrop').addEventListener('click', closeOverlays);
    $('.sr-open-menu').addEventListener('click', () => {
      S.sheetOpen = false; $('.sr-sheet').hidden = true; $('.sr-sheet-backdrop').hidden = true;
      S.menuOpen = !S.menuOpen;
      $('.sr-more-menu').hidden = !S.menuOpen;
      $('.sr-open-menu').setAttribute('aria-expanded', String(S.menuOpen));
    });

    $$('.sr-toggle-fs').forEach(b => b.addEventListener('click', () => {
      S.menuOpen = false; $('.sr-more-menu').hidden = true;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
      } else {
        const reqFn = shell.requestFullscreen || shell.webkitRequestFullscreen;
        if (reqFn) Promise.resolve(reqFn.call(shell)).catch(() => {});
      }
    }));
    gestures.bind();

    function setProject(id) {
      S.projectId = data.projects[id] ? id : 'cerro';
      S.selectedZoneId = null; S.currentSceneId = null; S.planBimMode = false; S.cmpIdx = 0;
      closeCompare();
      disposePano();
      syncProjectUiFlags();
      if (S.isActive) renderOpening();
    }

    function setActive(flag, targetSceneId) {
      S.isActive = !!flag;
      if (S.isActive) {
        syncProjectUiFlags();
        if (targetSceneId && sceneById(targetSceneId)) openScene(targetSceneId);
        else if (S.viewState === 'scene' && S.currentSceneId) openScene(S.currentSceneId);
        else if (S.viewState === 'plan') renderPlan();
        else renderOpening();
      } else {
        closeCompare();
        disposePano();
      }
    }

    function setPanoView(yawDeg, pitchDeg, fov) {
      if (!S.panoRenderer || !S.panoCamera) return false;
      S.vYaw = 0; S.vPitch = 0;
      S.tYaw = S.pYaw = (yawDeg * Math.PI) / 180;
      S.tPitch = S.pPitch = Math.max(S.pMinPitch, Math.min(S.pMaxPitch, ((pitchDeg || 0) * Math.PI) / 180));
      if (typeof fov === 'number') S.tFov = S.pFov = Math.max(S.pMinFov, Math.min(S.pMaxFov, fov));
      S.panoCamera.fov = S.pFov;
      S.panoCamera.updateProjectionMatrix();
      S.panoCamera.rotation.set(S.pPitch, S.pYaw, 0, 'YXZ');
      S.panoRenderer.render(S.panoScene, S.panoCamera);
      const sc = sceneById(S.currentSceneId);
      if (sc) updatePanoHotspots(sc);
      return true;
    }

    function getPanoView() {
      return {
        yawDeg: Number(((S.pYaw * 180) / Math.PI).toFixed(1)),
        pitchDeg: Number(((S.pPitch * 180) / Math.PI).toFixed(1)),
        fov: Number(S.pFov.toFixed(1))
      };
    }

    function setNightMode(flag) {
      S.isNightMode = !!flag;
      S.targetNightMix = S.isNightMode ? 1.0 : 0.0;
      S.nightAnimFrom = S.nightMix;
      S.nightAnimStart = performance.now();
      if (prefersReduced) {
        S.nightMix = S.targetNightMix;
        if (S.panoUniforms) S.panoUniforms.uNightMix.value = S.nightMix;
      }
      if (S.viewState === 'scene') {
        const sc = sceneById(S.currentSceneId);
        if (sc) {
          if (sc.mode === 'panorama360' && sc.nightSrc && S.isNightMode) ensureNightTextureLoaded(sc);
          scheduleIdlePreload(sc);
        }
      }
      applyFlatNightVisuals();
      if (S.panoRenderer && S.panoScene && S.panoCamera && S.panoIsLive) {
        syncPanoSize();
      }
    }

    function getRenderDiagnostics() {
      const r = shell.getBoundingClientRect();
      const rr = r.width >= 2 && r.height >= 2 ? r : root.getBoundingClientRect();
      const tex = S.panoUniforms ? S.panoUniforms.uDayTex.value : (S.panoSphere && S.panoSphere.material ? S.panoSphere.material.map : null);
      return {
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        cssW: Math.round(rr.width),
        cssH: Math.round(rr.height),
        bufW: S.panoCanvas ? S.panoCanvas.width : 0,
        bufH: S.panoCanvas ? S.panoCanvas.height : 0,
        maxTextureSize: S.panoRenderer && S.panoRenderer.capabilities ? S.panoRenderer.capabilities.maxTextureSize : 0,
        isFullscreen: !!(document.fullscreenElement || document.webkitFullscreenElement),
        nightMode: S.isNightMode,
        hasNightTex: S.panoUniforms ? S.panoUniforms.uHasNightTex.value > 0.5 : false,
        isTransitioning: S.isTransitioning,
        decodedCacheSize: decodedImgCache.size,
        panoOpacity: S.panoCanvas ? S.panoCanvas.style.opacity : '',
        maxAnisotropy: S.panoRenderer && S.panoRenderer.capabilities.getMaxAnisotropy ? S.panoRenderer.capabilities.getMaxAnisotropy() : 1,
        texAnisotropy: tex ? tex.anisotropy : 0,
        generateMipmaps: tex ? tex.generateMipmaps : null,
        fov: Number(S.pFov.toFixed(1)),
        minFov: S.pMinFov,
        maxFov: S.pMaxFov
      };
    }

    return { setActive, setProject, setNightMode, openScene, openPlan: renderPlan, setPanoView, getPanoView, getRenderDiagnostics, getState: () => ({ projectId: S.projectId, viewState: S.viewState, currentSceneId: S.currentSceneId, isNightMode: S.isNightMode }) };
  }

  window.initBuenSitioShowroom = initShowroom;
})();
