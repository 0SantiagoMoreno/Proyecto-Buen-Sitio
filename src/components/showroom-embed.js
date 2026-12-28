/* Buen Sitio — showroom incrustado y selector de proyecto */
(function () {
  'use strict';
  var frame = document.getElementById('showroomEmbedFrame');
  if (!frame) return;
  var names = {
    charta: 'CHALET CHARTA',
    ruitoque: 'RUITOQUE OCEAN HOUSE',
    cerro: 'CERRO DE LA CRUZ'
  };
  var titleEl = document.getElementById('showroomEmbedTitle');
  var fullBtn = document.getElementById('btnShowroomFullscreen');
  var isFileProto = window.location.protocol === 'file:';

  function selectEmbedProject(key, skipFrameReload) {
    if (!names[key]) return;
    document.querySelectorAll('.model-card').forEach(function (b) {
      var act = b.dataset.model === key;
      b.classList.toggle('border-accent', act);
      b.classList.toggle('bg-slatearch', act);
      b.classList.toggle('border-white/10', !act);
      b.classList.toggle('bg-charcoal', !act);
    });
    if (titleEl) titleEl.textContent = 'SHOWROOM VIRTUAL · ' + names[key];
    if (fullBtn) fullBtn.href = './showroom/index.html?project=' + key;
    if (skipFrameReload) return;
    if (!isFileProto && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: 'buensitio:selectProject', project: key }, window.location.origin);
        return;
      } catch (e) {}
    }
    frame.src = './showroom/index.html?project=' + key + '&embed=1';
  }

  window.selectSiteModel = selectEmbedProject;
  document.querySelectorAll('.model-card[data-model]').forEach(function (b) {
    b.addEventListener('click', function () { selectEmbedProject(b.dataset.model); });
  });
  selectEmbedProject('charta', true);
})();
