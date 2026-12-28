/* Buen Sitio — caché de imágenes decodificadas y precarga en reposo */
(function (BS) {
  'use strict';
  BS.createImageCache = function (host) {
    // LRU decoded image cache (max 12) + idle sequential preload queue
    const DECODED_CACHE_MAX = 12;
    const decodedImgCache = new Map();
    const inflightImgLoads = new Map();
    const inflightControllers = new Map();
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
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

    function storeDecoded(url, im) {
      inflightImgLoads.delete(url);
      inflightControllers.delete(url);
      host.loadedImages.add(url);
      if (decodedImgCache.has(url)) decodedImgCache.delete(url);
      decodedImgCache.set(url, im);
      while (decodedImgCache.size > DECODED_CACHE_MAX) {
        const oldestKey = decodedImgCache.keys().next().value;
        decodedImgCache.delete(oldestKey);
      }
    }

    function loadDecodedImage(url, opts) {
      if (!url) return Promise.reject(new Error('Empty URL'));
      const cached = decodedImgCache.get(url);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        decodedImgCache.delete(url);
        decodedImgCache.set(url, cached);
        return Promise.resolve(cached);
      }
      if (inflightImgLoads.has(url)) return inflightImgLoads.get(url);

      const useAbort = isHttp && typeof AbortController !== 'undefined' && typeof fetch === 'function';
      const ctrl = useAbort ? new AbortController() : null;
      if (ctrl) inflightControllers.set(url, { ctrl, idle: !!(opts && opts.idle) });

      const p = new Promise((resolve, reject) => {
        const decodeIntoCache = (srcUrl, revoke) => {
          const im = new Image();
          im.decoding = 'async';
          im.onload = () => {
            const fin = () => {
              if (revoke) { try { URL.revokeObjectURL(srcUrl); } catch (e) {} }
              storeDecoded(url, im);
              resolve(im);
            };
            if (im.decode) im.decode().then(fin, fin);
            else fin();
          };
          im.onerror = err => {
            if (revoke) { try { URL.revokeObjectURL(srcUrl); } catch (e) {} }
            inflightImgLoads.delete(url);
            inflightControllers.delete(url);
            reject(err || new Error('Failed to load ' + url));
          };
          im.src = srcUrl;
        };

        if (ctrl) {
          fetch(url, { signal: ctrl.signal })
            .then(resp => {
              if (!resp.ok) throw new Error('HTTP ' + resp.status);
              return resp.blob();
            })
            .then(blob => decodeIntoCache(URL.createObjectURL(blob), true))
            .catch(err => {
              inflightImgLoads.delete(url);
              inflightControllers.delete(url);
              reject(err);
            });
        } else {
          decodeIntoCache(url, false);
        }
      });

      inflightImgLoads.set(url, p);
      return p;
    }

    function cancelPendingLoads(onlyIdle) {
      for (const [url, meta] of inflightControllers.entries()) {
        if (onlyIdle && !meta.idle) continue;
        try { meta.ctrl.abort(); } catch (e) {}
        inflightControllers.delete(url);
        inflightImgLoads.delete(url);
      }
    }

    function cancelIdlePreload() {
      idleQueue = [];
      if (idleHandle !== null) {
        if (idleUsesRIC && window.cancelIdleCallback) window.cancelIdleCallback(idleHandle);
        else clearTimeout(idleHandle);
        idleHandle = null;
      }
      cancelPendingLoads(true);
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
        loadDecodedImage(url, { idle: true }).catch(() => {}).then(() => {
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

    return { decodedImgCache, preloadUrl, loadDecodedImage, cancelIdlePreload, cancelPendingLoads, scheduleIdlePreload, preloadAdjacent };
  };
})(window.BuenSitioTour = window.BuenSitioTour || {});
