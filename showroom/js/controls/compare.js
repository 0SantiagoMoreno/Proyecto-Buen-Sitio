/* Buen Sitio — comparación de vistas */
(function (BS) {
  'use strict';
  BS.createCompare = function (ctx) {
    const S = ctx.S;
    const { isMobileMQ, $, project } = ctx;

    function applyCmpTransform() {
      const pair = (project().comparePairs || [])[S.cmpIdx];
      const synced = !!(pair && pair.synced);
      if (!synced) {
        S.cmpScale = 1; S.cmpX = 0; S.cmpY = 0;
        $('.sr-cmp-img-l').style.transform = '';
        $('.sr-cmp-img-r').style.transform = '';
        $('.sr-cmp-reset').hidden = true;
        return;
      }
      S.cmpScale = Math.max(1, Math.min(2.4, S.cmpScale));
      const maxP = Math.max(0, (S.cmpScale - 1) * 44);
      S.cmpX = Math.max(-maxP, Math.min(maxP, S.cmpX));
      S.cmpY = Math.max(-maxP, Math.min(maxP, S.cmpY));
      const tr = `translate3d(${S.cmpX.toFixed(2)}%, ${S.cmpY.toFixed(2)}%, 0) scale(${S.cmpScale.toFixed(3)})`;
      $('.sr-cmp-img-l').style.transform = tr;
      $('.sr-cmp-img-r').style.transform = tr;
      $('.sr-cmp-reset').hidden = S.cmpScale <= 1.01;
    }

    function renderCompare() {
      const pairs = project().comparePairs || [];
      if (!pairs.length) { closeCompare(); return; }
      if (S.cmpIdx >= pairs.length) S.cmpIdx = 0;
      const pair = pairs[S.cmpIdx];
      const tabs = $('.sr-cmp-tabs');
      tabs.innerHTML = '';
      pairs.forEach((item, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sr-cmp-tab' + (idx === S.cmpIdx ? ' is-active' : '');
        b.textContent = (isMobileMQ() && item.mobileLabel) ? item.mobileLabel : item.label;
        b.addEventListener('click', () => { S.cmpIdx = idx; S.cmpScale = 1; S.cmpX = 0; S.cmpY = 0; renderCompare(); });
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
      ctx.closeOverlays();
      S.cmpOpen = true;
      S.cmpScale = 1; S.cmpX = 0; S.cmpY = 0;
      $('.sr-compare').hidden = false;
      renderCompare();
    }

    function closeCompare() {
      S.cmpOpen = false;
      S.cmpPointers.clear(); S.cmpDrag = null; S.cmpPinch = null;
      const el = $('.sr-compare');
      if (el) el.hidden = true;
    }

    function bind() {
      // Compare synchronized pan/zoom handlers (only active when pair.synced === true)
      const cmpGrid = $('.sr-cmp-grid');
      cmpGrid.addEventListener('pointerdown', e => {
        e.stopPropagation();
        const pair = (project().comparePairs || [])[S.cmpIdx];
        if (!pair || !pair.synced) return;
        S.cmpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        cmpGrid.setPointerCapture(e.pointerId);
        if (S.cmpPointers.size === 1) S.cmpDrag = { x: e.clientX, y: e.clientY };
        else if (S.cmpPointers.size === 2) {
          const pts = [...S.cmpPointers.values()];
          S.cmpPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
      });
      cmpGrid.addEventListener('pointermove', e => {
        e.stopPropagation();
        const pair = (project().comparePairs || [])[S.cmpIdx];
        if (!pair || !pair.synced || !S.cmpPointers.has(e.pointerId)) return;
        const prev = S.cmpPointers.get(e.pointerId);
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        S.cmpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (S.cmpPointers.size === 2) {
          const pts = [...S.cmpPointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (S.cmpPinch) { S.cmpScale *= d / Math.max(10, S.cmpPinch); applyCmpTransform(); }
          S.cmpPinch = d; return;
        }
        if (S.cmpDrag && S.cmpScale > 1.01) {
          const pane = cmpGrid.querySelector('.sr-cmp-pane').getBoundingClientRect();
          S.cmpX += (dx / Math.max(1, pane.width)) * 100;
          S.cmpY += (dy / Math.max(1, pane.height)) * 100;
          applyCmpTransform();
        }
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => {
        cmpGrid.addEventListener(ev, e => {
          e.stopPropagation();
          S.cmpPointers.delete(e.pointerId);
          if (S.cmpPointers.size < 2) S.cmpPinch = null;
          if (S.cmpPointers.size === 0) S.cmpDrag = null;
        });
      });
      cmpGrid.addEventListener('wheel', e => {
        e.stopPropagation();
        const pair = (project().comparePairs || [])[S.cmpIdx];
        if (!pair || !pair.synced) return;
        e.preventDefault();
        S.cmpScale *= Math.exp(-e.deltaY * 0.0014);
        applyCmpTransform();
      }, { passive: false });
    }

    return { applyCmpTransform, renderCompare, openCompare, closeCompare, bind };
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
