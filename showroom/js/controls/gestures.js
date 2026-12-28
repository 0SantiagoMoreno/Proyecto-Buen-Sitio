/* Buen Sitio — gestos, teclado y pantalla completa */
(function (BS) {
  'use strict';
  BS.createGestures = function (ctx) {
    const S = ctx.S;
    const { root, isMobileMQ, $, sceneById, shell } = ctx;

    function bind() {
      // Flat linked pan/zoom + tap-to-toggle-clean-mode
      const sceneEl = $('.sr-scene');
      sceneEl.addEventListener('pointerdown', e => {
        if (e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) return;
        if (S.panoRenderer) {
          S.panoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          sceneEl.setPointerCapture(e.pointerId);
          if (S.panoPointers.size === 1) { S.panoDrag = [e.clientX, e.clientY]; S.panoMoved = false; S.vYaw = 0; S.vPitch = 0; }
          else if (S.panoPointers.size === 2) {
            const pts = [...S.panoPointers.values()];
            S.panoPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          }
          return;
        }
        S.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        sceneEl.setPointerCapture(e.pointerId);
        if (S.pointers.size === 1) { S.dragStart = { x: e.clientX, y: e.clientY }; S.dragMoved = false; }
        else if (S.pointers.size === 2) {
          const pts = [...S.pointers.values()];
          S.lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
      });
      sceneEl.addEventListener('pointermove', e => {
        if (S.panoRenderer && S.panoPointers.has(e.pointerId)) {
          S.panoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (S.panoPointers.size === 2) {
            const pts = [...S.panoPointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (S.panoPinch) S.tFov = Math.max(S.pMinFov, Math.min(S.pMaxFov, S.tFov - (d - S.panoPinch) * 0.12));
            S.panoPinch = d; S.panoMoved = true; return;
          }
          if (S.panoDrag) {
            const dx = e.clientX - S.panoDrag[0], dy = e.clientY - S.panoDrag[1];
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
              S.panoMoved = true;
              if (!S.swipeHintDismissed) {
                S.swipeHintDismissed = true;
                const h = $('.sr-swipe-hint');
                if (h) { h.classList.add('is-gone'); setTimeout(() => { h.hidden = true; }, 340); }
              }
            }
            const dYaw = dx * 0.0052;
            const dPitch = dy * 0.0046;
            S.tYaw += dYaw;
            S.tPitch = Math.max(S.pMinPitch, Math.min(S.pMaxPitch, S.tPitch + dPitch));
            S.vYaw = dYaw * 0.72;
            S.vPitch = dPitch * 0.65;
            S.panoDrag = [e.clientX, e.clientY];
          }
          return;
        }
        if (!S.pointers.has(e.pointerId)) return;
        const prev = S.pointers.get(e.pointerId);
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        S.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (S.pointers.size === 2) {
          const pts = [...S.pointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (S.lastPinch) { S.fScale *= d / Math.max(10, S.lastPinch); ctx.applyFlatTransform(); }
          S.lastPinch = d; S.dragMoved = true; return;
        }
        if (S.dragStart && (Math.abs(e.clientX - S.dragStart.x) > 6 || Math.abs(e.clientY - S.dragStart.y) > 6)) S.dragMoved = true;
        if (S.dragMoved && S.fScale > 1.02) {
          const r = sceneEl.getBoundingClientRect();
          S.fX += (dx / r.width) * 100; S.fY += (dy / r.height) * 100;
          ctx.applyFlatTransform();
        }
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => {
        sceneEl.addEventListener(ev, e => {
          if (S.panoRenderer && S.panoPointers.has(e.pointerId)) {
            if (ev === 'pointerup' && S.panoPointers.size === 1 && !S.panoMoved && S.viewState === 'scene') {
              if (!e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) {
                if (S.sheetOpen || S.menuOpen) ctx.closeOverlays();
                else { S.cleanMode = !S.cleanMode; shell.classList.toggle('is-clean', S.cleanMode); }
              }
            }
            S.panoPointers.delete(e.pointerId);
            if (S.panoPointers.size < 2) S.panoPinch = null;
            if (S.panoPointers.size === 0) S.panoDrag = null;
            return;
          }
          if (ev === 'pointerup' && S.pointers.size === 1 && !S.dragMoved && S.viewState === 'scene') {
            if (!e.target.closest('button, .sr-sheet, .sr-more-menu, .sr-info-pop, .sr-miniplan, .sr-strip, .sr-compare')) {
              if (S.sheetOpen || S.menuOpen) ctx.closeOverlays();
              else { S.cleanMode = !S.cleanMode; shell.classList.toggle('is-clean', S.cleanMode); }
            }
          }
          S.pointers.delete(e.pointerId);
          if (S.pointers.size < 2) S.lastPinch = null;
        });
      });
      sceneEl.addEventListener('wheel', e => {
        if (S.viewState !== 'scene') return;
        e.preventDefault();
        if (S.panoRenderer) { S.tFov = Math.max(S.pMinFov, Math.min(S.pMaxFov, S.tFov + e.deltaY * 0.04)); }
        else { S.fScale *= Math.exp(-e.deltaY * 0.0012); ctx.applyFlatTransform(); }
      }, { passive: false });

      // Keyboard accessibility
      window.addEventListener('keydown', e => {
        if (!S.isActive || e.target.matches('input, textarea, select')) return;
        if (e.key === 'Escape') {
          const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
          if (fsEl) {
            const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
            if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
          }
          else if (S.cmpOpen) ctx.closeCompare();
          else if (S.sheetOpen || S.menuOpen || S.showInfo) ctx.closeOverlays();
          else if (S.viewState === 'scene') ctx.renderPlan();
          else if (S.viewState === 'plan') ctx.renderOpening();
        } else if (S.viewState === 'scene' && S.panoRenderer && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          S.tYaw += e.key === 'ArrowLeft' ? 0.22 : -0.22;
        }
      });

      window.addEventListener('resize', () => {
        if (!S.isActive) return;
        if (S.cmpOpen) ctx.renderCompare();
        if (S.viewState === 'scene') {
          const sc = sceneById(S.currentSceneId);
          if (sc) {
            $('.sr-scene-title').textContent = isMobileMQ() ? sc.shortName : sc.name;
            const bHtml = [];
            if (isMobileMQ() && sc.mobileBadgeText) bHtml.push(`<span class="sr-badge-pill">${BS.esc(sc.mobileBadgeText)}</span>`);
            else if (sc.badgeText) bHtml.push(`<span class="sr-badge-pill">${BS.esc(sc.badgeText)}</span>`);
            $('.sr-badges').innerHTML = bHtml.join('');
          }
          ctx.syncPanoSize();
        }
      });

      function handleFullscreenChange() {
        if (!S.isActive || !S.panoRenderer) return;
        ctx.syncPanoSize();
        requestAnimationFrame(() => { if (S.isActive && S.panoRenderer) ctx.syncPanoSize(); });
        setTimeout(() => { if (S.isActive && S.panoRenderer) ctx.syncPanoSize(); }, 100);
      }
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => { if (S.isActive && S.panoRenderer) ctx.syncPanoSize(); });
        ro.observe(shell);
        ro.observe(root);
      }
    }

    return { bind };
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
