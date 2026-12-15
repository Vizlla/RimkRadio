/* Leva categoria / pessoas / "Sair da sala" para a barra "Membros da sessão" no computador
   e devolve para o cabeçalho no celular (lá a barra de membros só aparece na aba "Pessoas"). */
(function () {
  'use strict';
  var mq = window.matchMedia('(min-width: 1024px)');
  function place() {
    var box = document.getElementById('room-actions');
    var panel = document.querySelector('#room-view .members-panel');
    var info = document.getElementById('room-header-info');
    if (!box || !panel || !info) return;
    if (mq.matches) {
      if (box.parentNode !== panel) panel.appendChild(box);
      box.setAttribute('data-where', 'bar');
    } else {
      if (box.parentNode !== info) info.appendChild(box);
      box.setAttribute('data-where', 'header');
    }
  }
  place();
  (mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place));
  window.addEventListener('load', place);
})();
