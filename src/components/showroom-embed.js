/* Buen Sitio — showroom incrustado con carga diferida y selector de proyecto */
(function () {
  'use strict';
  var frame = document.getElementById('showroomEmbedFrame');
  if (!frame) return;
  var names = {
    charta: 'CHALET CHARTA',
    ruitoque: 'RUITOQUE OCEAN HOUSE',
    cerro: 'CERRO DE LA CRUZ'
  };
  var previews = {
    charta: './showroom/assets/charta/exterior.webp',
    ruitoque: './showroom/assets/ruitoque/exterior.webp',
    cerro: './showroom/assets/cerro/exterior.webp'
  };
  var titleEl = document.getElementById('showroomEmbedTitle');
  var fullBtn = document.getElementById('btnShowroomFullscreen');
  var overlay = document.getElementById('showroomEmbedOverlay');
  var previewImg = document.getElementById('showroomEmbedPreview');
  var statusEl = document.getElementById('showroomEmbedStatus');
  var activateBtn = document.getElementById('btnActivateShowroom');
  var errorBox = document.getElementById('showroomEmbedError');
  var retryBtn = document.getElementById('btnRetryShowroom');
  var isFileProto = window.location.protocol === 'file:';
  var currentKey = 'charta';
  var frameLoaded = false;
  var frameRequested = false;

  function setOverlayState(state, label) {
    if (!overlay) return;
    overlay.classList.toggle('is-loading', state === 'loading');
    overlay.classList.toggle('is-loaded', state === 'ready');
    if (state === 'ready') {
      overlay.setAttribute('aria-hidden', 'true');
      setTimeout(function () {
        if (frameLoaded) overlay.hidden = true;
      }, 300);
    } else {
      overlay.hidden = false;
      overlay.removeAttribute('aria-hidden');
    }
    if (statusEl && label) statusEl.textContent = label;
    if (activateBtn) activateBtn.hidden = state !== 'idle';
    if (errorBox) errorBox.hidden = state !== 'error';
  }

  function loadFrame(key) {
    if (!isFileProto && navigator.onLine === false) {
      setOverlayState('error', 'Sin conexión · ' + names[key]);
      return;
    }
    frameRequested = true;
    frameLoaded = false;
    setOverlayState('loading', 'Cargando showroom · ' + names[key] + '…');
    frame.src = './showroom/index.html?project=' + key + '&embed=1';
  }

  frame.addEventListener('load', function () {
    if (!frame.getAttribute('src')) return;
    frameLoaded = true;
    setOverlayState('ready', 'Showroom listo · ' + names[currentKey]);
  });

  frame.addEventListener('error', function () {
    if (!frameRequested) return;
    frameLoaded = false;
    setOverlayState('error', 'Error al cargar · ' + names[currentKey]);
  });

  if (activateBtn) {
    activateBtn.addEventListener('click', function () { loadFrame(currentKey); });
  }
  if (retryBtn) {
    retryBtn.addEventListener('click', function () { loadFrame(currentKey); });
  }

  function selectEmbedProject(key, skipFrameReload) {
    if (!names[key]) return;
    currentKey = key;
    document.querySelectorAll('.model-card').forEach(function (b) {
      var act = b.dataset.model === key;
      b.classList.toggle('border-accent', act);
      b.classList.toggle('bg-slatearch', act);
      b.classList.toggle('border-white/10', !act);
      b.classList.toggle('bg-charcoal', !act);
      b.setAttribute('aria-pressed', String(act));
    });
    if (titleEl) titleEl.textContent = 'SHOWROOM VIRTUAL · ' + names[key];
    if (fullBtn) fullBtn.href = './showroom/index.html?project=' + key;
    if (previewImg && previews[key]) previewImg.src = previews[key];
    if (skipFrameReload) {
      setOverlayState('idle', 'Vista previa · ' + names[key]);
      return;
    }
    if (!frameRequested) {
      loadFrame(key);
      return;
    }
    if (!isFileProto && frameLoaded && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: 'buensitio:selectProject', project: key }, window.location.origin);
        return;
      } catch (e) {}
    }
    loadFrame(key);
  }

  window.selectSiteModel = selectEmbedProject;
  document.querySelectorAll('.model-card[data-model]').forEach(function (b) {
    b.addEventListener('click', function () { selectEmbedProject(b.dataset.model); });
  });
  selectEmbedProject('charta', true);

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          io.disconnect();
          if (!frameRequested) loadFrame(currentKey);
          break;
        }
      }
    }, { rootMargin: '250px' });
    io.observe(frame);
  }
})();
