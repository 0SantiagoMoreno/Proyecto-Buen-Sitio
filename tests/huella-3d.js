/* Huella de las maquetas 3D: sirve para comprobar que una refactorización no cambió los modelos.
 * Uso: abrir showroom/index.html y, en la consola:
 *   await fetch('../tests/huella-3d.js').then(r => r.text()).then(eval)
 * Devuelve una huella por proyecto, modo y día/noche. Comparar antes y después del cambio.
 * Si no hay WebGL (respaldo por CPU) no hay escena y devuelve un error explícito. */
(async () => {
  if (window.__ENSURE_STUDIO3D__) await window.__ENSURE_STUDIO3D__();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let scene = null;
  const original = THREE.Object3D.prototype.updateMatrixWorld;
  THREE.Object3D.prototype.updateMatrixWorld = function (force) {
    if (this.isScene && this.children.length > 3) scene = this;
    return original.call(this, force);
  };

  const hash = (h, value) => {
    const s = typeof value === 'number' ? (Math.round(value * 1000) / 1000).toString() : String(value);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  };

  function fingerprint() {
    let h = 2166136261;
    let objects = 0;
    scene.traverseVisible(o => {
      objects++;
      h = hash(h, o.type);
      o.matrixWorld.elements.forEach(v => { h = hash(h, v); });
      if (o.geometry) {
        const p = o.geometry.attributes.position;
        h = hash(h, p.count);
        for (let i = 0; i < p.array.length; i += 7) h = hash(h, p.array[i]);
      }
      if (o.isInstancedMesh) o.instanceMatrix.array.forEach(v => { h = hash(h, v); });
      [].concat(o.material || []).forEach(m => {
        ['color', 'emissive'].forEach(k => { if (m[k]) h = hash(h, m[k].getHex()); });
        ['opacity', 'emissiveIntensity', 'roughness', 'metalness'].forEach(k => { if (k in m) h = hash(h, m[k]); });
      });
      if (o.isLight) { h = hash(h, o.color.getHex()); h = hash(h, o.intensity); }
    });
    return objects + ':' + h.toString(16);
  }

  const click = s => document.querySelector(s).click();
  const night = () => document.getElementById('btnDayNight').getAttribute('aria-pressed') === 'true';
  const result = {};
  for (const project of ['cerro', 'charta', 'ruitoque']) {
    click(`.proj-btn[data-project="${project}"]`);
    for (const isNight of [false, true]) {
      if (night() !== isNight) click('#btnDayNight');
      for (const mode of ['3D', 'BIM', 'CAD']) {
        click(`.mode-tab[data-tab="${mode}"]`);
        await wait(700);
        if (!scene) return { error: 'No hay escena WebGL' };
        result[`${project} ${mode} ${isNight ? 'noche' : 'dia'}`] = fingerprint();
      }
    }
  }
  if (night()) click('#btnDayNight');
  THREE.Object3D.prototype.updateMatrixWorld = original;
  return result;
})();
