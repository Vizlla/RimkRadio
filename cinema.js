/* CINEMA (RimkRadio): ASSISTIR JUNTO com o player do Bunny Stream.

   O vídeo fica hospedado no Bunny (biblioteca do Stream) e todo mundo da sala carrega o MESMO vídeo pelo player embutido
   (iframe). Pelo canal da sala trafega só a sincronia (play / pause / posição). Só existe em salas da categoria "Filmes".

   Mensagens pelo canal da sala (broadcast "cin", todas começam com "ls-"):
     ls-open   alguém abriu um filme (lib, vid, título, posição, pausado)  -> todos carregam o mesmo vídeo
     ls-st     estado do filme. k:"cmd" = alguém deu play/pause/pulou (todos obedecem);
               k:"beat" = batimento a cada 3 s da pessoa de referência (quem recebe se corrige sozinho)
     ls-req    "me manda o estado agora" (botão Sincronizar)
     ls-hello  quem entrou agora pergunta se já existe filme aberto; a pessoa de referência responde com ls-open
     ls-end    encerrar para todos
     ls-away / ls-back   saí / voltei para o filme (só para eu não ser escolhido como referência enquanto estiver fora)

   Sincronia: diferença > 1,5 s = pula; entre 0,15 s e 1,5 s = acelera/desacelera até 8% até alinhar.

   Configuração (gerada pelo build.js em bunny-config.json): { libraryId, filmes: [{ titulo, id }] }

   Integração: script.js chama open / leave / signal / presence / nonce / refresh / active / control (veja window.RimkCinema no fim). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const PLAYERJS = 'https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js';
  const EMBED = 'https://player.mediadelivery.net/embed/';
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let ctx = null;                        // { myId, send, isAdmin, category, locked, getUsers, notify, yt }
  let cfg = { libraryId: '', filmes: [] };
  let cfgPromise = null;
  let box = null, layer = null, startBtn = null, pick = null, frame = null, els = {};
  let sess = null;                       // sessão da sala: { sid, lib, vid, title, owner, want: { pos, pa, at } }
  let mounted = false, pl = null, ifr = null, plReady = false, isPaused = true, curT = 0, rate = 1;
  let applyUntil = 0, cmdTimer = null, beatTimer = null, autoTimer = null, lastTU = null;
  let helloSent = false, wakeLock = null, quietTimer = null, ytMuted = null;
  const away = new Set();

  /* ---------- util ---------- */
  const notify = (m, t) => { try { ctx && ctx.notify && ctx.notify(m, t || 'info'); } catch (e) {} };
  const me = () => (ctx && ctx.myId && ctx.myId()) || null;
  const users = () => (ctx && ctx.getUsers && ctx.getUsers()) || [];
  const cut = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const now = () => performance.now();
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const inMovies = () => !ctx || !ctx.category || ctx.category() === 'filmes';
  const isAdminId = (id) => { const u = users().find((x) => x.id === id); return !!u && (u.host === true || u.cohost === true); };
  const canCtl = (id) => isAdminId(id) || !(ctx && ctx.locked && ctx.locked());   // anfitrião/sub-host, ou todos se a sala não estiver travada
  const send = (to, p) => { try { ctx.send(Object.assign({ to, from: me() }, p)); } catch (e) { console.error(e); } };
  const lsAll = (p) => send('*', p);
  const guard = (ms) => { applyUntil = now() + (ms || 400); };    // janela curta para os ecos dos nossos próprios comandos

  function loadCfg() {
    if (!cfgPromise) {
      cfgPromise = fetch('bunny-config.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j && typeof j === 'object') {
            cfg.libraryId = /^\d+$/.test(String(j.libraryId || '')) ? String(j.libraryId) : '';
            cfg.filmes = Array.isArray(j.filmes) ? j.filmes.filter((f) => f && GUID.test(String(f.id || ''))).map((f) => ({ titulo: cut(f.titulo || f.id, 80), id: String(f.id).toLowerCase(), lib: /^\d+$/.test(String(f.lib || '')) ? String(f.lib) : '' })) : [];
          }
        })
        .catch(() => {});
    }
    return cfgPromise;
  }

  // aceita o link do Bunny (embed/play/directplay) ou só o ID do vídeo (usa a biblioteca configurada)
  function parseVideo(s) {
    s = String(s || '').trim();
    let m = s.match(/(?:embed|play|directplay)\/(\d+)\/([0-9a-f-]{36})/i);
    if (m && GUID.test(m[2])) return { lib: m[1], vid: m[2].toLowerCase() };
    if (GUID.test(s) && cfg.libraryId) return { lib: cfg.libraryId, vid: s.toLowerCase() };
    return null;
  }
  // valida o que chega pelo canal da sala (ninguém consegue mandar uma URL qualquer para o iframe dos outros)
  function validVideo(lib, vid) {
    lib = String(lib || ''); vid = String(vid || '');
    if (!/^\d{1,12}$/.test(lib) || !GUID.test(vid)) return null;
    if (cfg.libraryId && lib !== cfg.libraryId) return null;
    return { lib, vid: vid.toLowerCase() };
  }

  let pjsPromise = null;
  function loadPlayerJs() {
    if (window.playerjs && window.playerjs.Player) return Promise.resolve();
    if (!pjsPromise) {
      pjsPromise = new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = PLAYERJS; s.async = true;
        s.onload = () => (window.playerjs && window.playerjs.Player ? ok() : fail(new Error('playerjs')));
        s.onerror = () => { pjsPromise = null; fail(new Error('playerjs')); };
        document.head.appendChild(s);
      });
    }
    return pjsPromise;
  }

  async function keepAwake() {
    try { if (navigator.wakeLock && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
  }
  function releaseAwake() { try { if (wakeLock) wakeLock.release(); } catch (e) {} wakeLock = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mounted) keepAwake(); });

  /* ---------- silencia o YouTube enquanto o filme está aberto ---------- */
  function quietOn() {
    if (quietTimer) return;
    const tick = () => {
      const yt = ctx && ctx.yt && ctx.yt(); if (!yt) return;
      try {
        if (ytMuted === null && typeof yt.isMuted === 'function') ytMuted = yt.isMuted();
        if (typeof yt.mute === 'function') yt.mute();
      } catch (e) {}
    };
    tick(); quietTimer = setInterval(tick, 1200);
  }
  function quietOff() {
    clearInterval(quietTimer); quietTimer = null;
    const yt = ctx && ctx.yt && ctx.yt();
    try { if (yt && ytMuted === false && typeof yt.unMute === 'function') yt.unMute(); } catch (e) {}
    ytMuted = null;
  }

  /* ============================================================
     INTERFACE
     Uma barra fina em cima (título, estado, sincronizar, sair) e o player do Bunny ocupando o resto.
     Os controles do vídeo (play, barra de tempo, volume, legenda, qualidade, tela cheia) são os do próprio Bunny.
     Enquanto o filme está aberto, o cabeçalho e a barra de música do site ficam escondidos para não duplicar botões.
     ============================================================ */
  const CSS = `
  body.cin-on #player-head, body.cin-on .player-frame .controls-bar{display:none!important}
  body.cin-on::before,body.cin-on::after{animation:none!important;display:none!important}
  body.cin-on .ships,html body.cin-on .xm-layer,html.christmas body.cin-on .xm-layer{display:none!important}
  body.cin-on .eq span{animation-play-state:paused!important}
  body.cin-on *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
  #cin-layer{contain:layout paint;isolation:isolate}
  @media (min-width:1024px){
    body.cin-on #room-view .room-col-center > .player-frame{flex:1 1 0;min-height:0}
    body.cin-on #room-view .room-col-center .video-box{aspect-ratio:auto;flex:1 1 0;min-height:0}
    body.cin-on #room-view .room-col-center > .members-panel{flex:0 0 auto}
  }
  .video-box.fs-on.fs-chat-open #cin-layer{right:var(--fs-chat-w)}
  @media (max-width:760px) and (orientation:portrait){.video-box.fs-on.fs-chat-open #cin-layer{right:0}}.video-box.fs-rot.fs-chat-open #cin-layer{right:var(--fs-chat-w)}

  #cin-lstart{position:absolute;left:10px;bottom:10px;z-index:15;display:none;align-items:center;gap:8px;background:rgba(6,9,6,.88);color:var(--blue,#99FF00);border:1px solid var(--blue,#99FF00);border-radius:99px;padding:7px 14px;font:600 13px 'Exo 2',system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(4px);transition:box-shadow .2s,background .2s}
  #cin-lstart.on{display:inline-flex}
  #cin-lstart:hover{background:var(--blue,#99FF00);color:#000;box-shadow:0 0 18px color-mix(in srgb,var(--blue,#99FF00) 55%,transparent)}

  #cin-layer{position:absolute;inset:0;z-index:20;display:none;flex-direction:column;background:#000;color:#E8E8E3;font-family:'Exo 2',system-ui,sans-serif;overflow:hidden}
  #cin-layer.on{display:flex}
  #cin-layer [hidden]{display:none!important}
  .cin-bar{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:6px 10px;background:#060906;border-bottom:1px solid rgba(255,255,255,.08)}
  .cin-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;font-size:14px}
  .cin-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;font-size:12px;color:#C3CBBE;white-space:nowrap}
  .cin-chip .led{display:inline-block;width:8px;height:8px;border-radius:50%;background:#6c7766}
  .cin-chip .led.ok{background:var(--blue,#99FF00);box-shadow:0 0 8px var(--blue,#99FF00)}
  .cin-chip .led.adj{background:#FFB020;box-shadow:0 0 8px #FFB020}
  .cin-tb{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid #2a3626;border-radius:8px;background:#0d1210;color:#E8E8E3;font:600 12px 'Exo 2',system-ui,sans-serif;cursor:pointer}
  .cin-tb:hover,.cin-tb:focus-visible{border-color:var(--blue,#99FF00);color:var(--blue,#99FF00);outline:none}
  .cin-tb.danger{color:#FF5C7A}
  .cin-tb.danger:hover{border-color:#FF5C7A;color:#FF5C7A}
  #cin-frame{position:relative;flex:1 1 0;min-height:0;background:#000}
  #cin-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}

  #cin-msg,#cin-pick{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.55)}
  #cin-pick{z-index:22;background:rgba(0,0,0,.72);display:none}
  #cin-pick.on{display:flex}
  .cin-card{width:100%;max-width:440px;padding:22px 26px;border:1px solid rgb(var(--accent-rgb) / .35);border-radius:12px;background:rgba(6,9,6,.96);text-align:center;box-shadow:0 0 30px rgb(var(--accent-rgb) / .08)}
  .cin-ico{font-size:30px;color:var(--blue,#99FF00);margin-bottom:10px;filter:drop-shadow(0 0 10px rgb(var(--accent-rgb) / .5))}
  .cin-card .t{font-weight:700;font-size:16px;color:#fff}
  .cin-card .s{margin-top:6px;font-size:13px;color:#C3CBBE;word-break:break-word}
  .cin-card .s:empty{display:none}
  .cin-card .row{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:16px}
  .cin-card .row:empty{display:none}
  .cin-field{display:block;width:100%;margin-top:10px;padding:9px 12px;border:1px solid #2a3626;border-radius:8px;background:#0d1210;color:#E8E8E3;font:600 13px 'Exo 2',system-ui,sans-serif;outline:none}
  .cin-field:focus{border-color:var(--blue,#99FF00)}
  .cin-btn{border:0;border-radius:99px;padding:9px 18px;font:700 13px 'Exo 2',system-ui,sans-serif;cursor:pointer;background:var(--blue,#99FF00);color:#000}
  .cin-btn:hover{background:#CCFF66}
  .cin-btn.alt{background:#0d1210;color:#E8E8E3;border:1px solid #2a3626}
  .cin-btn.alt:hover{border-color:var(--blue,#99FF00);background:#0d1210}
  @media (max-width:560px){.cin-tb span{display:none}.cin-title{font-size:13px}}
  `;

  function injectUI() {
    if (layer && layer.isConnected) return true;
    box = document.querySelector('#room-view .video-box') || document.querySelector('.video-box');
    if (!box) return false;
    if (!$('cin-css')) { const s = document.createElement('style'); s.id = 'cin-css'; s.textContent = CSS; document.head.appendChild(s); }

    layer = document.createElement('div');
    layer.id = 'cin-layer';
    layer.innerHTML =
      '<div class="cin-bar">' +
        '<span class="cin-title" id="cin-title"></span>' +
        '<span class="cin-chip"><i class="led" id="cin-led"></i><span id="cin-chip-t"></span></span>' +
        '<button type="button" class="cin-tb" id="cin-sync" title="Sincronizar com a sala"><i class="fa-solid fa-rotate"></i><span>Sincronizar</span></button>' +
        '<button type="button" class="cin-tb" id="cin-leave" title="Sair do filme (só para mim)"><i class="fa-solid fa-arrow-right-from-bracket"></i><span>Sair</span></button>' +
        '<button type="button" class="cin-tb danger" id="cin-end" title="Encerrar para todos" hidden><i class="fa-solid fa-xmark"></i><span>Encerrar</span></button>' +
      '</div>' +
      '<div id="cin-frame"></div>' +
      '<div id="cin-msg" hidden><div class="cin-card"><i class="fa-solid fa-film cin-ico" aria-hidden="true"></i>' +
        '<div class="t" id="cin-msg-t"></div><div class="s" id="cin-msg-s"></div><div class="row" id="cin-msg-r"></div></div></div>';
    box.appendChild(layer);

    startBtn = document.createElement('button');
    startBtn.type = 'button'; startBtn.id = 'cin-lstart';
    startBtn.innerHTML = '<i class="fa-solid fa-film"></i><span>Assistir filme junto</span>';
    box.appendChild(startBtn);

    pick = document.createElement('div');
    pick.id = 'cin-pick';
    pick.innerHTML =
      '<div class="cin-card"><i class="fa-solid fa-clapperboard cin-ico" aria-hidden="true"></i>' +
        '<div class="t">Assistir filme junto</div>' +
        '<div class="s">Escolha um filme da lista ou cole o link/ID do vídeo do Bunny.</div>' +
        '<select class="cin-field" id="cin-pick-sel" hidden></select>' +
        '<input class="cin-field" id="cin-pick-url" type="text" autocomplete="off" spellcheck="false" placeholder="Link do Bunny ou ID do vídeo">' +
        '<input class="cin-field" id="cin-pick-title" type="text" maxlength="80" autocomplete="off" placeholder="Título (opcional)">' +
        '<div class="row"><button type="button" class="cin-btn" id="cin-pick-go">Iniciar para a sala</button>' +
        '<button type="button" class="cin-btn alt" id="cin-pick-cancel">Cancelar</button></div></div>';
    box.appendChild(pick);

    els = {
      title: $('cin-title'), led: $('cin-led'), chip: $('cin-chip-t'), sync: $('cin-sync'), leave: $('cin-leave'), end: $('cin-end'),
      msg: $('cin-msg'), msgT: $('cin-msg-t'), msgS: $('cin-msg-s'), msgR: $('cin-msg-r'),
      sel: $('cin-pick-sel'), url: $('cin-pick-url'), ptitle: $('cin-pick-title')
    };
    frame = $('cin-frame');

    startBtn.addEventListener('click', () => { if (sess && !mounted) rejoin(); else openPicker(); });
    els.sync.addEventListener('click', () => resync());
    els.leave.addEventListener('click', () => leaveLocal());
    els.end.addEventListener('click', () => endForAll());
    $('cin-pick-go').addEventListener('click', pickGo);
    $('cin-pick-cancel').addEventListener('click', () => pick.classList.remove('on'));
    els.url.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickGo(); });
    els.sel.addEventListener('change', () => { if (els.sel.value) els.url.value = ''; });
    els.url.addEventListener('input', () => { if (els.url.value && els.sel.options.length) els.sel.value = ''; });
    return true;
  }

  function msg(title, sub, buttons) {
    if (!els.msg) return;
    if (!title) { els.msg.hidden = true; return; }
    els.msgT.textContent = title; els.msgS.textContent = sub || ''; els.msgR.textContent = '';
    (buttons || []).forEach((b) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'cin-btn' + (b.alt ? ' alt' : ''); el.textContent = b.label;
      el.addEventListener('click', b.fn);
      els.msgR.appendChild(el);
    });
    els.msg.hidden = false;
  }

  function chip(state, text) {
    if (!els.led) return;
    els.led.className = 'led' + (state ? ' ' + state : '');
    els.chip.textContent = text || '';
  }

  function ui() {
    if (!els.title) return;
    els.title.textContent = sess ? cut(sess.title, 70) : '';
    els.end.hidden = !(sess && canCtl(me()));
  }

  async function openPicker() {
    if (!injectUI() || !canCtl(me())) return;
    await loadCfg();
    const sel = els.sel;
    sel.textContent = '';
    if (cfg.filmes.length) {
      const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Escolher da lista…'; sel.appendChild(o0);
      cfg.filmes.forEach((f) => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.titulo; sel.appendChild(o); });
      sel.hidden = false;
    } else sel.hidden = true;
    els.url.value = ''; els.ptitle.value = '';
    pick.classList.add('on');
    setTimeout(() => { try { (sel.hidden ? els.url : sel).focus(); } catch (e) {} }, 30);
  }

  function pickGo() {
    let v = null, title = els.ptitle.value.trim();
    if (els.url.value.trim()) v = parseVideo(els.url.value);
    else if (els.sel.value) {
      const f = cfg.filmes.find((x) => x.id === els.sel.value);
      if (f) { v = { lib: f.lib || cfg.libraryId, vid: f.id }; if (!title) title = f.titulo; }
    }
    if (!v || !v.lib) { notify('Cole o link do Bunny (ou o ID do vídeo, se a biblioteca estiver configurada) ou escolha um filme da lista.', 'error'); return; }
    if (!validVideo(v.lib, v.vid)) { notify('Esse vídeo não é da biblioteca configurada para este site.', 'error'); return; }
    pick.classList.remove('on');
    startSession({ sid: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), lib: v.lib, vid: v.vid, title: cut(title || 'Filme', 80), owner: me(), pos: 0, pa: true }, true);
  }

  /* ============================================================
     SESSÃO
     ============================================================ */
  function layerShow() {
    layer.classList.add('on');
    document.body.classList.add('cin-on');
    quietOn(); keepAwake();
  }
  function layerHide() {
    if (layer) layer.classList.remove('on');
    msg('');
    document.body.classList.remove('cin-on');
    try { document.dispatchEvent(new Event('cinema-end')); } catch (e) {}
    quietOff(); releaseAwake();
  }

  function startSession(o, mine) {
    if (!injectUI()) return;
    if (mounted) unmount();
    sess = { sid: o.sid, lib: o.lib, vid: o.vid, title: o.title, owner: o.owner, want: { pos: Number(o.pos) || 0, pa: o.pa !== false, at: now() } };
    away.clear();
    if (mine) lsAll({ t: 'ls-open', sid: sess.sid, lib: sess.lib, vid: sess.vid, title: sess.title, pos: sess.want.pos, pa: sess.want.pa });
    mount();
    refreshButton();
  }

  async function mount() {
    if (!sess || mounted || !injectUI()) return;
    mounted = true; plReady = false; isPaused = true; curT = 0; rate = 1; lastTU = null;
    ui(); layerShow();
    chip('', 'Carregando…');
    try { await loadPlayerJs(); } catch (e) {
      if (!mounted) return;
      msg('Não foi possível carregar o player do Bunny', 'Verifique a conexão e tente de novo.', [{ label: 'Tentar de novo', fn: () => { unmount(); mount(); } }, { label: 'Sair', alt: true, fn: () => leaveLocal() }]);
      return;
    }
    if (!mounted || !sess) return;
    const f = document.createElement('iframe');
    f.id = 'cin-iframe';
    f.src = EMBED + sess.lib + '/' + sess.vid + '?autoplay=false&preload=true';
    f.title = sess.title;
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    f.setAttribute('allowfullscreen', '');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.textContent = '';
    frame.appendChild(f);
    ifr = f;
    const p = new window.playerjs.Player(f);
    pl = p;
    p.on('ready', () => {
      if (pl !== p) return;
      plReady = true;
      p.on('play', () => { if (pl !== p) return; isPaused = false; lastTU = null; msg(''); localEvent(); });
      p.on('pause', () => { if (pl !== p) return; isPaused = true; localEvent(); });
      p.on('ended', () => { if (pl !== p) return; isPaused = true; localEvent(); });
      p.on('seeked', () => { if (pl !== p) return; lastTU = null; localEvent(); });
      p.on('timeupdate', (d) => { if (pl === p) onTimeUpdate(d); });
      p.on('error', (d) => {
        if (pl !== p) return;
        if (d && d.code === 5) showAutoBlocked();
        else if (!d || d.code == null) { chip('', 'Erro no vídeo'); }
      });
      applyWant(true);
      startBeat();
      chip('', 'Sincronizando…');
    });
  }

  function unmount() {
    clearTimeout(cmdTimer); clearTimeout(autoTimer); clearInterval(beatTimer);
    cmdTimer = autoTimer = beatTimer = null;
    pl = null; plReady = false;
    if (ifr) { try { ifr.remove(); } catch (e) {} ifr = null; }
    if (frame) frame.textContent = '';
    mounted = false;
    if (layer) layerHide();
  }

  function rejoin() {
    if (!sess || mounted) return;
    lsAll({ t: 'ls-back', sid: sess.sid });
    mount(); refreshButton();
  }
  function leaveLocal() {
    if (!sess) return;
    lsAll({ t: 'ls-away', sid: sess.sid });
    unmount(); refreshButton();
  }
  function endForAll() {
    if (!sess || !canCtl(me())) return;
    lsAll({ t: 'ls-end', sid: sess.sid });
    closeAll();
    notify('Você encerrou o filme para todos.', 'info');
  }
  function closeAll() {
    unmount(); sess = null; away.clear(); refreshButton();
  }

  /* ---------- referência: quem manda os batimentos ---------- */
  function lsRef() {
    if (!sess) return null;
    const us = users();
    const ok = (id) => us.some((u) => u.id === id) && !away.has(id);
    if (sess.owner && ok(sess.owner)) return sess.owner;
    const ad = us.filter((u) => (u.host || u.cohost) && !away.has(u.id)).map((u) => u.id).sort()[0];
    if (ad) return ad;
    return us.filter((u) => !away.has(u.id)).map((u) => u.id).sort()[0] || null;
  }
  const isRef = () => !!sess && mounted && plReady && lsRef() === me();

  /* ---------- estado do player ---------- */
  function readTime(cb) {
    if (!pl || !plReady) return;
    const p = pl;
    try { p.getCurrentTime((t) => { if (pl === p) { t = Number(t); if (Number.isFinite(t)) curT = t; cb(curT); } }); } catch (e) {}
  }
  function wantNow() {
    const w = sess.want;
    return w.pa ? w.pos : w.pos + (now() - w.at) / 1000;      // pa = pausado; tocando, a posição avança com o tempo
  }
  function setRate(r) {
    if (!pl || Math.abs(r - rate) < 0.005) return;
    rate = r;
    try { pl.send({ method: 'setPlaybackRate', value: r }); } catch (e) {}
  }

  function onTimeUpdate(d) {
    const s = d && Number(d.seconds);
    if (!Number.isFinite(s)) return;
    const t = now();
    // pulo na linha do tempo que não veio de nós (o evento "seeked" pode não vir em todo clique na barra)
    if (lastTU && !isPaused && t > applyUntil) {
      const expect = lastTU.s + ((t - lastTU.t) / 1000) * rate;
      if (Math.abs(s - expect) > 2.5) localEvent();
    }
    lastTU = { s, t };
    curT = s;
  }

  // alguém (nós) mexeu no player: quem pode controlar manda para a sala; quem não pode volta ao estado da sala
  function localEvent() {
    if (!sess || !pl || now() < applyUntil) return;
    clearTimeout(cmdTimer);
    cmdTimer = setTimeout(() => {
      if (!sess || !pl || now() < applyUntil) return;
      readTime((t) => {
        if (!sess) return;
        // eco: o player só ficou como a sala já mandava (efeito dos nossos próprios play/pause/seek), não é ação da pessoa
        if (isPaused === sess.want.pa && Math.abs(t - wantNow()) < 1.0) return;
        if (!canCtl(me())) {
          notify('Só o anfitrião controla o filme agora.', 'info');
          applyWant(true);
          return;
        }
        sess.want = { pos: t, pa: isPaused, at: now() };
        lsAll({ t: 'ls-st', sid: sess.sid, pos: t, pa: isPaused, k: 'cmd' });
        chip('ok', isPaused ? 'Pausado' : 'Sincronizado');
      });
    }, 220);
  }

  // leva o player local até o estado que a sala quer
  function applyWant(hard) {
    if (!sess || !pl || !plReady) return;
    const p = pl;
    readTime((t) => {
      if (pl !== p || !sess) return;
      const w = sess.want, goal = wantNow(), drift = t - goal;
      if (!w.pa) {                                     // a sala está tocando
        if (Math.abs(drift) > (hard ? 0.6 : 1.5)) { guard(); try { p.setCurrentTime(Math.max(0, goal)); } catch (e) {} }
        if (isPaused) { guard(); try { p.play(); } catch (e) {} watchAutoplay(); }
        // a referência sempre toca em 1x; os outros se ajustam a ela
        if (!isRef() && Math.abs(drift) <= 1.5 && Math.abs(drift) > 0.15) { setRate(1 - clamp(drift * 0.3, -0.08, 0.08)); chip('adj', 'Ajustando…'); }
        else { setRate(1); chip('ok', 'Sincronizado'); }
      } else {                                         // a sala está pausada
        if (!isPaused) { guard(); try { p.pause(); } catch (e) {} }
        if (Math.abs(drift) > 0.4) { guard(); try { p.setCurrentTime(Math.max(0, w.pos)); } catch (e) {} }
        setRate(1);
        chip('ok', 'Pausado');
      }
    });
  }

  // o navegador pode bloquear o play automático (precisa de um toque da pessoa)
  function watchAutoplay() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { if (mounted && sess && sess.want.pa === false && isPaused) showAutoBlocked(); }, 1800);
  }
  function showAutoBlocked() {
    msg('Toque para entrar no filme', 'O navegador não deixou o vídeo começar sozinho.', [{ label: 'Entrar na sessão', fn: () => { msg(''); guard(); try { pl && pl.play(); } catch (e) {} setTimeout(() => applyWant(true), 400); } }]);
  }

  function startBeat() {
    clearInterval(beatTimer);
    beatTimer = setInterval(() => {
      if (!isRef() || !pl) return;
      readTime((t) => {
        if (!sess || !isRef()) return;
        sess.want = { pos: t, pa: isPaused, at: now() };      // a referência é a verdade da sala: não se ajusta a estado antigo
        lsAll({ t: 'ls-st', sid: sess.sid, pos: t, pa: isPaused, k: 'beat' });
      });
    }, 3000);
  }

  function resync() {
    if (!sess) return;
    if (!mounted) return rejoin();
    const r = lsRef();
    if (r && r !== me()) send(r, { t: 'ls-req', sid: sess.sid });
    setTimeout(() => applyWant(true), 350);
    notify('Sincronizando com a sala…', 'info');
  }

  /* ---------- sinais da sala ---------- */
  function onSignal(p) {
    if (!ctx || !p || typeof p !== 'object' || typeof p.from !== 'string') return;
    if (typeof p.t !== 'string' || !p.t.startsWith('ls-')) return;
    if (p.from === me() || (p.to !== '*' && p.to !== me())) return;
    if (!inMovies()) return;
    const sid = String(p.sid || '').slice(0, 32);
    switch (p.t) {
      case 'ls-open': {
        const v = validVideo(p.lib, p.vid);
        if (!v || !sid) return;
        if (p.to === '*' && !canCtl(p.from)) return;          // resposta direta ao meu "hello" vale mesmo com a sala travada
        const pos = Number(p.pos) || 0, pa = p.pa !== false;
        if (sess && sess.sid === sid) { sess.want = { pos, pa, at: now() }; if (mounted) applyWant(true); return; }
        startSession({ sid, lib: v.lib, vid: v.vid, title: cut(String(p.title || 'Filme'), 80), owner: p.from, pos, pa }, false);
        notify('Filme aberto na sala: ' + cut(String(p.title || 'Filme'), 40), 'info');
        break;
      }
      case 'ls-st': {
        if (!sess || sess.sid !== sid) return;
        if (!(canCtl(p.from) || (p.from === lsRef() && (p.k === 'beat' || p.to !== '*')))) return;   // comando: quem controla; batimento/resposta: a referência
        const pos = Number(p.pos); if (!Number.isFinite(pos)) return;
        sess.want = { pos, pa: p.pa !== false, at: now() };
        if (mounted) applyWant(p.k === 'cmd');
        break;
      }
      case 'ls-req':
        if (sess && sess.sid === sid && isRef()) readTime((t) => { if (sess && sess.sid === sid) send(p.from, { t: 'ls-st', sid, pos: t, pa: isPaused, k: 'cmd' }); });
        break;
      case 'ls-hello':
        if (sess && isRef()) readTime((t) => { if (sess) send(p.from, { t: 'ls-open', sid: sess.sid, lib: sess.lib, vid: sess.vid, title: sess.title, pos: t, pa: isPaused }); });
        break;
      case 'ls-end':
        if (sess && sess.sid === sid && canCtl(p.from)) { closeAll(); notify('O filme foi encerrado.', 'info'); }
        break;
      case 'ls-away': if (sess && sess.sid === sid) away.add(p.from); break;
      case 'ls-back': if (sess && sess.sid === sid) away.delete(p.from); break;
      default: break;
    }
  }

  function lsPresence() {
    if (helloSent) return;
    helloSent = true;
    const c = ctx;
    setTimeout(() => { if (ctx === c && inMovies() && !sess) lsAll({ t: 'ls-hello' }); }, 1500);   // quem entra agora pergunta se já existe filme
  }
  function onPresence() {
    if (!ctx) return;
    refreshButton(); lsPresence(); ui();
  }

  function refreshButton() {
    if (!injectUI()) return;
    if (!inMovies()) {
      if (sess) { closeAll(); notify('O "Assistir junto" só funciona em salas de Filmes.', 'info'); }
      startBtn.classList.remove('on'); return;
    }
    let on = false, label = 'Assistir filme junto';
    if (!mounted) {
      if (sess) { on = true; label = 'Voltar ao filme: ' + cut(sess.title, 26); }
      else if (canCtl(me())) on = true;
    }
    startBtn.classList.toggle('on', on);
    startBtn.querySelector('span').textContent = label;
    ui();
  }

  function leave() {
    if (sess && mounted) { try { lsAll({ t: 'ls-away', sid: sess.sid }); } catch (e) {} }
    unmount();
    sess = null; away.clear();
    helloSent = false;
    if (pick) pick.classList.remove('on');
    ctx = null;
    if (startBtn) startBtn.classList.remove('on');
  }

  // botão grande de play / próximo / anterior do site, quando o filme está aberto
  function control(k) {
    if (!mounted || !pl || !plReady) return false;
    if (k === 'toggle') { try { pl.getPaused((p) => { if (p) pl.play(); else pl.pause(); }); } catch (e) {} return true; }
    if (k === 'fwd' || k === 'back') {
      readTime((t) => { try { pl.setCurrentTime(Math.max(0, t + (k === 'fwd' ? 10 : -10))); } catch (e) {} });
      return true;
    }
    return false;
  }

  window.RimkCinema = {
    open(c) { leave(); ctx = c; loadCfg(); injectUI(); refreshButton(); },
    leave,
    signal: onSignal,
    presence: onPresence,
    refresh: () => { if (ctx) refreshButton(); },
    nonce: () => 0,
    active: () => mounted,
    control
  };
})();
