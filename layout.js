/* Layout da sala (RimkRadio): o player é o protagonista.
   - PC: a playlist fica recolhida num trilho fino (clique abre por cima do vídeo; "fixar" encaixa ao lado). A escolha fica salva.
   - Celular/tablet: abas Chat | Playlist | Pessoas embaixo do player (o Feed é uma aba dentro do Chat), com bolinhas de novidade.
   O desenho em si está em styles.css ("LAYOUT DA SALA v2"); aqui só ficam os estados. */
(function () {
  'use strict';
  var KEY = 'rk-playlist-dock';
  var $ = function (id) { return document.getElementById(id); };
  var rv = $('room-view');
  if (!rv) return;
  var mq = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : { matches: true, addEventListener: function () {} };
  var isDesk = function () { return mq.matches; };

  /* ---------- Playlist no PC: open (encaixada) | closed (trilho) + peek (aberta por cima) ---------- */
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  var dock = stored === 'open' || stored === 'closed' ? stored : null;   // null = automático (por largura da tela)
  var peek = false;
  var autoDock = function () { return window.innerWidth >= 1800 ? 'open' : 'closed'; };
  var curDock = function () { return dock || autoDock(); };

  function applyDock() {
    var closed = curDock() === 'closed';
    rv.classList.toggle('pl-closed', closed);
    rv.classList.toggle('pl-peek', closed && peek);
    var b = rv.querySelector('.pl-dock-btn');
    if (b) {
      var t = closed ? 'Fixar a playlist ao lado do vídeo' : 'Recolher a playlist (dá mais espaço ao vídeo)';
      b.title = t; b.setAttribute('aria-label', t);
    }
  }
  function saveDock(v) { dock = v; try { localStorage.setItem(KEY, v); } catch (e) {} }

  window.peekPlaylist = function () { peek = true; applyDock(); var i = $('song-url-input'); if (i && isDesk()) setTimeout(function () { try { i.focus(); } catch (e) {} }, 60); };
  window.closePeekPlaylist = function () { peek = false; applyDock(); };
  window.dockPlaylist = function () {            // recolhe (se encaixada) ou fixa (se aberta por cima)
    if (curDock() === 'open') saveDock('closed'); else saveDock('open');
    peek = false; applyDock();
  };
  // botão "Adicionar música" do player vazio: abre a playlist onde ela estiver (PC: por cima / celular: aba)
  window.openPlaylist = function () {
    if (isDesk()) { if (curDock() === 'closed') window.peekPlaylist(); else { var i = $('song-url-input'); if (i) i.focus(); } }
    else { window.setMobileTab('list'); var j = $('song-url-input'); if (j) setTimeout(function () { try { j.focus(); } catch (e) {} }, 80); }
  };
  // clicar fora (ou Esc) fecha a playlist aberta por cima
  document.addEventListener('pointerdown', function (e) {
    if (!peek || !isDesk()) return;
    if (e.target.closest && (e.target.closest('.playlist-panel') || e.target.closest('.pl-rail') || e.target.closest('#confirm-modal'))) return;
    peek = false; applyDock();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && peek) { peek = false; applyDock(); } });
  window.addEventListener('resize', function () { if (!dock) applyDock(); });

  /* ---------- Abas no celular ---------- */
  var tab = 'chat';
  var seenMsgs = 0;
  function msgCount() { var c = $('chat-messages'); return c ? c.querySelectorAll('.msg').length : 0; }
  function setBadge(id, n, cap) {
    var el = $(id); if (!el) return;
    el.textContent = n > (cap || 9) ? (cap || 9) + '+' : String(n);
    el.classList.toggle('hidden', !(n > 0));
  }
  function refreshChatBadge() {
    var n = msgCount();
    if (n < seenMsgs) seenMsgs = n;                         // trocou de sala / limpou
    if (tab === 'chat' || isDesk()) { seenMsgs = n; setBadge('rv-badge-chat', 0); }
    else setBadge('rv-badge-chat', n - seenMsgs);
  }
  window.setMobileTab = function (t) {
    if (t !== 'chat' && t !== 'list' && t !== 'people') t = 'chat';
    tab = t;
    rv.setAttribute('data-mtab', t);
    rv.querySelectorAll('.rv-tab[data-mtab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-mtab') === t)); });
    refreshChatBadge();
    if (t === 'chat') { var m = $('chat-messages'); if (m) requestAnimationFrame(function () { m.scrollTop = m.scrollHeight; }); }
    if (t === 'list') { var s = $('search-results'); if (s) s.classList.add('hidden'); }
  };

  // Feed vira a 4ª aba (a abinha lateral do feed atrapalha o vídeo no celular)
  function addFeedTab() {
    var h = $('feed-handle'), nav = $('rv-tabs');
    if (!h || !nav || $('rv-tab-feed')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'rv-tab-feed'; b.className = 'rv-tab'; b.hidden = true;
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false');
    b.innerHTML = '<i class="fa-solid fa-rss" aria-hidden="true"></i><span>Feed</span><b class="rv-badge hidden" id="rv-badge-feed"></b>';
    b.addEventListener('click', function () { h.click(); });
    nav.appendChild(b);
    var sync = function () {
      b.hidden = !h.classList.contains('on');
      var fb = $('feed-badge'), n = fb ? parseInt(fb.textContent, 10) || 0 : 0;
      setBadge('rv-badge-feed', n);
    };
    if ('MutationObserver' in window) {
      new MutationObserver(sync).observe(h, { attributes: true, attributeFilter: ['class'] });
      var fb = $('feed-badge'); if (fb) new MutationObserver(sync).observe(fb, { childList: true, characterData: true, subtree: true });
    }
    sync();
  }

  function watch() {
    if (!('MutationObserver' in window)) return;
    var chat = $('chat-messages');
    if (chat) new MutationObserver(refreshChatBadge).observe(chat, { childList: true });
    var list = $('playlist-container');
    var onList = function () {
      var n = list ? list.querySelectorAll('.song-row').length : 0;
      setBadge('rv-badge-list', n, 99);
      var rail = $('pl-rail-count'); if (rail) { rail.textContent = n > 99 ? '99+' : String(n); }
    };
    if (list) { new MutationObserver(onList).observe(list, { childList: true }); onList(); }
    var online = $('header-online');
    var onPeople = function () { var n = parseInt(online && online.textContent, 10) || 0; setBadge('rv-badge-people', n, 99); };
    if (online) { new MutationObserver(onPeople).observe(online, { childList: true, characterData: true, subtree: true }); onPeople(); }
  }

  // ao entrar numa sala sempre começa no chat
  if ('MutationObserver' in window) {
    var wasHidden = rv.classList.contains('hidden');
    new MutationObserver(function () {
      var h = rv.classList.contains('hidden');
      if (wasHidden && !h) { seenMsgs = 0; window.setMobileTab('chat'); peek = false; applyDock(); }   // só na transição escondida -> visível
      wasHidden = h;
    }).observe(rv, { attributes: true, attributeFilter: ['class'] });
  }

  applyDock();
  watch();
  if (mq.addEventListener) mq.addEventListener('change', function () { peek = false; applyDock(); refreshChatBadge(); });
})();
