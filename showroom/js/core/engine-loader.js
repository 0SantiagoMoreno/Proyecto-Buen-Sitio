/* Buen Sitio — cargador bajo demanda de Three.js y Estudio 3D (compatible con file://, localhost y GitHub Pages) */
(function (BS) {
  'use strict';

  const STUDIO3D_SCRIPTS = [
    './js/studio3d/geometry-kit.js',
    './js/studio3d/materials.js',
    './js/studio3d/context.js',
    './js/studio3d/night-lights.js',
    './js/studio3d/bloom.js',
    './js/studio3d/cpu-renderer.js',
    './js/models/charta.js',
    './js/models/ruitoque.js',
    './js/models/cerro.js',
    './js/studio3d/studio3d.js'
  ];

  const loadedScripts = new Set();
  const inflightScripts = new Map();
  let threePromise = null;
  let studio3dPromise = null;

  function loadScript(src) {
    if (loadedScripts.has(src)) return Promise.resolve();
    if (inflightScripts.has(src)) return inflightScripts.get(src);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => {
        inflightScripts.delete(src);
        loadedScripts.add(src);
        resolve();
      };
      s.onerror = () => {
        inflightScripts.delete(src);
        s.remove();
        reject(new Error('No se pudo cargar ' + src));
      };
      document.body.appendChild(s);
    });
    inflightScripts.set(src, p);
    return p;
  }

  function ensureThree() {
    if (typeof window.THREE !== 'undefined') return Promise.resolve(window.THREE);
    if (!threePromise) {
      threePromise = loadScript('./vendor/three.min.js')
        .then(() => {
          if (typeof window.THREE === 'undefined') throw new Error('Three.js no se inicializó correctamente.');
          return window.THREE;
        })
        .catch(err => {
          threePromise = null;
          throw err;
        });
    }
    return threePromise;
  }

  function ensureStudio3D() {
    if (typeof window.initBuenSitioStudio3D === 'function') return Promise.resolve();
    if (!studio3dPromise) {
      studio3dPromise = ensureThree()
        .then(() => STUDIO3D_SCRIPTS.reduce((chain, src) => chain.then(() => loadScript(src)), Promise.resolve()))
        .then(() => {
          if (typeof window.initBuenSitioStudio3D !== 'function') throw new Error('Estudio 3D no se inicializó correctamente.');
        })
        .catch(err => {
          studio3dPromise = null;
          throw err;
        });
    }
    return studio3dPromise;
  }

  BS.ensureThree = ensureThree;
  BS.ensureStudio3D = ensureStudio3D;
  window.__ENSURE_THREE__ = ensureThree;
  window.__ENSURE_STUDIO3D__ = ensureStudio3D;
})(window.BuenSitioTour = window.BuenSitioTour || {});
