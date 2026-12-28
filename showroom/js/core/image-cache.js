/* Buen Sitio — caché de imágenes decodificadas y precarga en reposo */
(function (BS) {
  'use strict';
  BS.createImageCache = function (host) {
    // LRU decoded image cache (max 12) + idle sequential preload queue
    const DECODED_CACHE_MAX = 12;
    const decodedImgCache = new Map();
    const inflightImgLoads = new Map();
    let idleQueue = [];
    let idleHandle = null;
    let idleUsesRIC = false;

    // Preload helper (lazy — called ONLY after entering Recorrido)
    function preloadUrl(url) {
      if (!url || host.loadedImages.has(url)) return;
      host.loadedImages.add(url);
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
            host.loadedImages.add(url);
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
      if (!host.isActive || !idleQueue.length) return;
      const run = () => {
        idleHandle = null;
        if (!host.isActive || !idleQueue.length) return;
        const url = idleQueue.shift();
        if (decodedImgCache.has(url) || inflightImgLoads.has(url)) {
          pumpIdleQueue();
          return;
        }
        loadDecodedImage(url).catch(() => {}).then(() => {
          if (host.isActive && idleQueue.length) pumpIdleQueue();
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
        .map(h => (h.target && h.target !== '__plan__') ? host.sceneById(h.target) : null)
        .filter(t => t && !t.pendingPreview);
      targets.forEach(t => {
        if (t.mode === 'panorama360') {
          if (host.isNightMode) { addUrl(t.nightSrc); addUrl(t.image); }
          else { addUrl(t.image); addUrl(t.nightSrc); }
        }
      });
      targets.forEach(t => {
        if (t.mode !== 'panorama360') {
          if (host.isNightMode && t.nightSrc) preloadUrl(t.nightSrc);
          if (t.image) preloadUrl(t.image);
        }
      });
      if (idleHandle === null && idleQueue.length) pumpIdleQueue();
    }

    function preloadAdjacent(scene) {
      scheduleIdlePreload(scene);
    }

    return { decodedImgCache, preloadUrl, loadDecodedImage, cancelIdlePreload, scheduleIdlePreload, preloadAdjacent };
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
