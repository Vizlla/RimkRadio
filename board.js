/* Lousa da sala (RimkRadio) — categoria de sala "Lousa".
   Quadro negro infinito: cole links do TikTok, X (Twitter), YouTube, fotos/vídeos ou envie uma foto do aparelho.
   Todo mundo na sala arrasta, redimensiona e traz pra frente; só quem colocou o item e o anfitrião apagam.
   Tudo fica salvo (tabela room_board, veja supabase-lousa.sql) e aparece/mexe ao vivo para todos.
   Integração: script.js chama enter / leave / refresh / push (veja window.RimkBoard no fim). */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => Number.isFinite(+v) ? +v : d;

  const css = `
  #board-frame{display:none;flex-direction:column;min-height:0;min-width:0;position:relative;border-radius:8px;overflow:hidden;
    background:#070a08;border:1px solid color-mix(in srgb,var(--cat,#99FF00) 42%,transparent);
    box-shadow:0 0 0 4px color-mix(in srgb,var(--cat,#99FF00) 8%,transparent),0 0 44px color-mix(in srgb,var(--cat,#99FF00) 22%,transparent),0 24px 60px rgba(0,0,0,.6)}
  body[data-cat="lousa"] #board-frame{display:flex;flex:1 1 auto}
  body[data-cat="lousa"] #room-view .player-frame,
  body[data-cat="lousa"] #room-view .room-col-playlist,
  body[data-cat="lousa"] #feed-handle,
  body[data-cat="lousa"] #feed-panel{display:none!important}
  body[data-cat="lousa"] #room-view .room-col-center>.members-panel{flex:0 0 auto;min-height:0}
  body[data-cat="lousa"] #room-view .members-grid{max-height:6.6rem;overflow-y:auto}
  @media (min-width:1024px){
    body[data-cat="lousa"] #room-view.room-view{grid-template-columns:minmax(0,1fr) minmax(300px,380px)!important}
  }
  @media (max-width:1023px){
    body[data-cat="lousa"] #board-frame{height:74dvh;min-height:420px;flex:0 0 auto}
  }
  .bd-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#060906;border-bottom:1px solid color-mix(in srgb,var(--cat,#99FF00) 25%,#0d1210);flex-wrap:wrap}
  .bd-title{font:22px 'VT323',monospace;letter-spacing:2px;color:var(--cat,#99FF00);white-space:nowrap}
  .bd-title i{margin-right:8px;font-size:15px}
  .bd-url{flex:1 1 220px;min-width:0;background:#000;border:1px solid #1f2b1c;color:#e8e8e3;padding:7px 10px;border-radius:8px;font:13px 'Exo 2',sans-serif;outline:none}
  .bd-url:focus{border-color:var(--cat,#99FF00)}
  .bd-btn{font:600 13px 'Exo 2',sans-serif;background:transparent;color:var(--cat,#99FF00);border:1px solid var(--cat,#99FF00);padding:7px 12px;border-radius:8px;cursor:pointer;transition:.2s;white-space:nowrap}
  .bd-btn:hover:not(:disabled){background:var(--cat,#99FF00);color:#000}
  .bd-btn:disabled{opacity:.5;cursor:wait}
  .bd-zoom{display:flex;align-items:center;gap:4px;margin-left:auto}
  .bd-zoom button{width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center}
  .bd-zoom span{min-width:42px;text-align:center;font:12px ui-monospace,Menlo,Consolas,monospace;color:#8E9A88}
  #bd-view{position:relative;flex:1 1 auto;min-height:260px;overflow:hidden;touch-action:none;cursor:grab;
    background-color:#0a0e0b;
    background-image:radial-gradient(ellipse at 50% 40%,rgba(255,255,255,.035),transparent 70%),radial-gradient(circle,color-mix(in srgb,var(--cat,#99FF00) 30%,transparent) 1.2px,transparent 1.6px);
    background-size:100% 100%,40px 40px;box-shadow:inset 0 0 70px rgba(0,0,0,.75)}
  #bd-view.pan{cursor:grabbing}
  #bd-world{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;will-change:transform}
  #bd-view.busy iframe,#bd-view.busy video{pointer-events:none}
  .bd-card{position:absolute;display:flex;flex-direction:column;background:#0d1210;border-radius:10px;border:1px solid var(--bc);padding:0 6px 6px;
    box-shadow:0 0 14px color-mix(in srgb,var(--bc) 25%,transparent),0 8px 24px rgba(0,0,0,.55);cursor:grab;user-select:none;-webkit-user-select:none}
  .bd-card.drag{cursor:grabbing;box-shadow:0 0 22px color-mix(in srgb,var(--bc) 55%,transparent),0 16px 40px rgba(0,0,0,.7)}
  .bd-head{display:flex;align-items:center;gap:6px;height:30px;min-width:0}
  .bd-head .chat-avatar{width:1.3rem;height:1.3rem;font-size:.6rem}
  .bd-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 11px ui-monospace,Menlo,Consolas,monospace;color:var(--bc);text-shadow:0 0 8px color-mix(in srgb,var(--bc) 60%,transparent)}
  .bd-del{background:none;border:0;color:#7f8a7a;cursor:pointer;font-size:13px;padding:2px 4px;border-radius:4px}
  .bd-del:hover{color:#FF3860;background:rgba(255,56,96,.12)}
  .bd-body{position:relative;min-width:0;border-radius:6px;overflow:hidden;background:#000}
  .bd-body img,.bd-body video{display:block;width:100%;height:auto;-webkit-user-drag:none}
  .bd-body iframe{display:block;width:100%;border:0}
  .bd-body .bd-yt{aspect-ratio:16/9}.bd-body .bd-short{aspect-ratio:9/16}.bd-body .bd-tt{aspect-ratio:325/740}
  .bd-tw{min-height:90px}
  .bd-link{display:block;padding:14px 12px;color:#e8e8e3;text-decoration:none;word-break:break-all;font:13px 'Exo 2',sans-serif;cursor:pointer}
  .bd-link b{color:var(--cat,#99FF00)}
  .bd-rz{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;opacity:.35;touch-action:none;
    background:linear-gradient(135deg,transparent 52%,var(--bc) 52%,var(--bc) 60%,transparent 60%,transparent 72%,var(--bc) 72%,var(--bc) 80%,transparent 80%)}
  .bd-card:hover .bd-rz{opacity:.95}
  #bd-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:24px;pointer-events:none;color:#6B7566;font:14px 'Exo 2',sans-serif}
  #bd-empty b{font:30px 'VT323',monospace;letter-spacing:3px;color:color-mix(in srgb,var(--cat,#99FF00) 70%,#6B7566)}
  #bd-empty.off{display:none}
  #bd-msg{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:rgba(7,9,10,.95);border:1px solid var(--cat,#99FF00);color:#e8e8e3;padding:8px 14px;border-radius:8px;font:13px 'Exo 2',sans-serif;opacity:0;pointer-events:none;transition:opacity .25s;max-width:90%;text-align:center}
  #bd-msg.on{opacity:1}
  @media (pointer:coarse){.bd-del{padding:6px 9px}.bd-rz{width:30px;height:30px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const frame = document.createElement('section');
  frame.id = 'board-frame'; frame.setAttribute('aria-label', 'Lousa da sala');
  frame.innerHTML = `
    <div class="bd-bar">
      <span class="bd-title"><i class="fa-solid fa-chalkboard" aria-hidden="true"></i>LOUSA</span>
      <input id="bd-url" class="bd-url" placeholder="Cole um link: TikTok, X (Twitter), YouTube, foto…" autocomplete="off" aria-label="Link para colocar na lousa">
      <button id="bd-add" class="bd-btn" type="button">Colocar</button>
      <button id="bd-photo" class="bd-btn" type="button" title="Enviar uma foto do aparelho" aria-label="Enviar uma foto do aparelho"><i class="fa-solid fa-image"></i></button>
      <input id="bd-file" type="file" accept="image/*" hidden>
      <span class="bd-zoom">
        <button id="bd-zout" class="bd-btn" type="button" title="Diminuir" aria-label="Diminuir o zoom"><i class="fa-solid fa-minus"></i></button>
        <span id="bd-pct">100%</span>
        <button id="bd-zin" class="bd-btn" type="button" title="Aumentar" aria-label="Aumentar o zoom"><i class="fa-solid fa-plus"></i></button>
        <button id="bd-fit" class="bd-btn" type="button" title="Enquadrar tudo" aria-label="Enquadrar tudo"><i class="fa-solid fa-expand"></i></button>
      </span>
    </div>
    <div id="bd-view"><div id="bd-world"></div>
      <div id="bd-empty"><b>LOUSA EM BRANCO</b><span>Cole um link ou envie uma foto — todo mundo da sala vê e mexe.<br>Arraste o fundo para andar e use a rodinha para dar zoom.</span></div>
      <div id="bd-msg" role="status"></div>
    </div>`;
  const center = document.querySelector('#room-view .room-col-center');
  if (center) center.insertBefore(frame, center.firstChild); else document.body.appendChild(frame);

  const view = $('bd-view'), world = $('bd-world'), pct = $('bd-pct');
  const EMPTY_HTML = $('bd-empty').innerHTML;
  let api = null, active = false, loaded = false, loadSeq = 0;
  let items = new Map();                 // id -> { row, el }
  let V = { x: 24, y: 24, s: 1 };        // posição e zoom da câmera
  let topZ = 1, interacting = null, fitted = false;
  const loadedScripts = {};
  const loadScript = src => loadedScripts[src] || (loadedScripts[src] = new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = err; document.head.appendChild(s); }));

  let msgT = 0;
  function say(t) { const m = $('bd-msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove('on'), 3600); }

  /* ---------- câmera (pan / zoom) ---------- */
  function applyView() {
    world.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
    const g = 40 * V.s;
    view.style.backgroundSize = `100% 100%, ${g}px ${g}px`;
    view.style.backgroundPosition = `0 0, ${V.x}px ${V.y}px`;
    pct.textContent = Math.round(V.s * 100) + '%';
  }
  function zoomAt(cx, cy, ns) {
    const r = view.getBoundingClientRect(); ns = clamp(ns, 0.15, 2.5);
    const px = cx - r.left, py = cy - r.top, k = ns / V.s;
    V.x = px - (px - V.x) * k; V.y = py - (py - V.y) * k; V.s = ns; applyView();
  }
  function zoomCenter(f) { const r = view.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, V.s * f); }
  function fit() {
    const r = view.getBoundingClientRect(); if (!r.width) return;
    if (!items.size) { V = { x: 24, y: 24, s: 1 }; return applyView(); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    items.forEach(({ row, el }) => { x0 = Math.min(x0, row.x); y0 = Math.min(y0, row.y); x1 = Math.max(x1, row.x + row.w + 12); y1 = Math.max(y1, row.y + (el.offsetHeight || 300)); });
    const pad = 40, s = clamp(Math.min((r.width - pad * 2) / Math.max(1, x1 - x0), (r.height - pad * 2) / Math.max(1, y1 - y0), 1), 0.15, 1);
    V.s = s; V.x = (r.width - (x1 - x0) * s) / 2 - x0 * s; V.y = (r.height - (y1 - y0) * s) / 2 - y0 * s; applyView();
  }
  view.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, V.s * Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  $('bd-zin').onclick = () => zoomCenter(1.25);
  $('bd-zout').onclick = () => zoomCenter(0.8);
  $('bd-fit').onclick = fit;

  // andar no fundo (1 dedo/mouse) e pinça (2 dedos) no fundo vazio
  const bgPtrs = new Map(); let pinch = null;
  view.addEventListener('pointerdown', e => {
    if (e.target.closest('.bd-card') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    bgPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { view.setPointerCapture(e.pointerId); } catch (_) {}
    view.classList.add('pan', 'busy');
    if (bgPtrs.size === 2) { const [a, b] = [...bgPtrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: V.s }; }
  });
  view.addEventListener('pointermove', e => {
    const p = bgPtrs.get(e.pointerId); if (!p) return;
    if (bgPtrs.size >= 2 && pinch) {
      bgPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...bgPtrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.s * d / pinch.d);
      return;
    }
    V.x += e.clientX - p.x; V.y += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; applyView();
  });
  const bgEnd = e => { if (!bgPtrs.delete(e.pointerId)) return; pinch = null; if (!bgPtrs.size) view.classList.remove('pan', 'busy'); };
  view.addEventListener('pointerup', bgEnd); view.addEventListener('pointercancel', bgEnd);

  /* ---------- reconhecer o que foi colado ---------- */
  function parse(raw) {
    let u; try { u = new URL(String(raw).trim()); } catch (e) { return { err: 'Cole um link completo, começando com https://' }; }
    if (u.protocol !== 'https:') return { err: 'O link precisa começar com https://' };
    const h = u.hostname.replace(/^www\.|^m\./, ''), p = u.pathname; let m;
    if (/^(x|twitter)\.com$/.test(h) && (m = p.match(/status(?:es)?\/(\d+)/))) return { type: 'x', id: m[1], w: 360 };
    if (h === 'tiktok.com' && (m = p.match(/video\/(\d+)/))) return { type: 'tt', id: m[1], w: 260 };
    if (h === 'vm.tiktok.com' || h === 'vt.tiktok.com' || (h === 'tiktok.com' && /^\/t\//.test(p)))
      return { err: 'Esse é um link curto do TikTok. Abra o vídeo e copie o link completo (tiktok.com/@alguem/video/123…).' };
    if (h === 'youtube.com' || h === 'youtu.be') {
      const id = h === 'youtu.be' ? p.slice(1).split('/')[0] : (u.searchParams.get('v') || (p.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1]);
      if (id && /^[\w-]{5,20}$/.test(id)) { const short = /shorts/.test(p); return { type: 'yt', id, short, w: short ? 240 : 400 }; }
    }
    if (/\.(jpe?g|png|gif|webp|avif)$/i.test(p) || /\/storage\/v1\/object\/public\/board\//.test(u.href)) return { type: 'img', w: 340 };
    if (/\.(mp4|webm|mov|m4v)$/i.test(p)) return { type: 'vid', w: 400 };
    return { type: 'link', w: 300, label: h };
  }

  /* ---------- desenhar um item ---------- */
  const avatar = n => (api && api.avatar) ? api.avatar(n) : esc((String(n).trim()[0] || '?').toUpperCase());
  const colorOf = n => { let c = api && api.color ? api.color(n) : ''; return /^#[0-9a-f]{6}$/i.test(c) ? c : '#99FF00'; };

  async function fillBody(it) {
    const { row, el } = it, body = el.querySelector('.bd-body'), p = parse(row.url) || { type: 'link' };
    const fb = () => { body.innerHTML = `<a class="bd-link" target="_blank" rel="noopener noreferrer" href="${esc(row.url)}">Abrir <b>${esc(row.url)}</b></a>`; };
    const token = it.token = (it.token || 0) + 1;
    body.innerHTML = '';
    try {
      if (p.err) fb();
      else if (p.type === 'x') {
        body.classList.add('bd-tw');
        await loadScript('https://platform.twitter.com/widgets.js');
        if (token !== it.token) return;
        const w = await twttr.widgets.createTweet(p.id, body, { theme: 'dark', dnt: true, conversation: 'none', width: clamp(Math.round(row.w - 14), 250, 550) });
        if (!w && token === it.token) fb();
      }
      else if (p.type === 'yt') body.innerHTML = `<iframe class="${p.short ? 'bd-short' : 'bd-yt'}" src="https://www.youtube.com/embed/${p.id}" allow="encrypted-media;picture-in-picture;fullscreen" allowfullscreen loading="lazy"></iframe>`;
      else if (p.type === 'tt') body.innerHTML = `<iframe class="bd-tt" src="https://www.tiktok.com/embed/v2/${p.id}" allow="fullscreen" allowfullscreen loading="lazy"></iframe>`;
      else if (p.type === 'img') { const im = new Image(); im.draggable = false; im.referrerPolicy = 'no-referrer'; im.alt = ''; im.onerror = fb; im.src = row.url; body.appendChild(im); }
      else if (p.type === 'vid') { body.innerHTML = `<video src="${esc(row.url)}" controls playsinline preload="metadata"></video>`; body.firstChild.onerror = fb; }
      else fb();
    } catch (e) { if (token === it.token) fb(); }
  }

  function place(it) {
    const { row, el } = it;
    el.style.left = row.x + 'px'; el.style.top = row.y + 'px'; el.style.width = row.w + 'px'; el.style.zIndex = row.z;
    if (row.z > topZ) topZ = row.z;
  }

  function draw(row) {
    const name = row.user_name || 'Convidado', col = colorOf(name);
    const el = document.createElement('div');
    el.className = 'bd-card'; el.dataset.id = row.id; el.style.setProperty('--bc', col);
    const can = api && api.canRemove(row);
    el.innerHTML = `<div class="bd-head"><span class="bd-av" data-n="${esc(name)}">${avatar(name)}</span><span class="bd-name">${esc(name)}</span>${can ? '<button class="bd-del" type="button" title="Apagar da lousa" aria-label="Apagar da lousa">✕</button>' : ''}</div><div class="bd-body"></div><div class="bd-rz" title="Arraste para mudar o tamanho"></div>`;
    const it = { row, el };
    items.set(row.id, it); world.appendChild(el); place(it); fillBody(it);
    const del = el.querySelector('.bd-del');
    if (del) del.onclick = async () => {
      if (!confirm('Apagar este item da lousa?')) return;
      try { await api.remove(row.id); drop(row.id); } catch (e) { say('Não consegui apagar.'); }
    };
    el.addEventListener('pointerdown', e => startMove(e, it));
    el.querySelector('.bd-rz').addEventListener('pointerdown', e => startResize(e, it));
    emptyUi();
  }

  function drop(id) { const it = items.get(id); if (!it) return; items.delete(id); it.el.remove(); emptyUi(); }
  function emptyUi() { $('bd-empty').classList.toggle('off', items.size > 0); }
  function clearAll() { world.innerHTML = ''; items = new Map(); topZ = 1; emptyUi(); }

  /* ---------- arrastar e redimensionar ---------- */
  let lastLive = 0;
  function live(it, force) {
    const t = Date.now(); if (!force && t - lastLive < 70) return; lastLive = t;
    try { api && api.live && api.live({ id: it.row.id, x: Math.round(it.row.x), y: Math.round(it.row.y), w: Math.round(it.row.w) }); } catch (e) {}
  }
  function commit(it, front) {
    const r = it.row;
    api.move(r.id, Math.round(r.x), Math.round(r.y), Math.round(r.w), !!front).catch(() => say('Não consegui salvar a posição.'));
  }
  function track(e, it, onMove, onEnd) {
    interacting = it.row.id; view.classList.add('busy');
    const t = e.currentTarget; try { t.setPointerCapture(e.pointerId); } catch (_) {}
    const mv = ev => { if (ev.pointerId === e.pointerId) onMove(ev); };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up);
      interacting = null; if (!bgPtrs.size) view.classList.remove('busy'); onEnd(ev);
    };
    t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
  }
  function startMove(e, it) {
    if (!api || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const tg = e.target;
    // só arrasta pela barra de cima, pela moldura ou pela foto — o resto (vídeo, tweet, botões) é do próprio conteúdo
    if (tg.closest('.bd-del, .bd-rz') || (tg.closest('.bd-body') && tg.tagName !== 'IMG')) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, ox = it.row.x, oy = it.row.y; let moved = false;
    it.row.z = ++topZ; it.el.style.zIndex = it.row.z; it.el.classList.add('drag');
    track(e, it, ev => {
      const dx = (ev.clientX - sx) / V.s, dy = (ev.clientY - sy) / V.s;
      if (!moved && Math.hypot(dx, dy) * V.s < 3) return; moved = true;
      it.row.x = ox + dx; it.row.y = oy + dy; place(it); live(it);
    }, () => { it.el.classList.remove('drag'); if (moved) { live(it, true); commit(it, true); } });
  }
  function startResize(e, it) {
    if (!api || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, w0 = it.row.w; let moved = false;
    it.row.z = ++topZ; it.el.style.zIndex = it.row.z; it.el.classList.add('drag');
    track(e, it, ev => {
      moved = true; it.row.w = clamp(w0 + (ev.clientX - sx) / V.s, 140, 1200); place(it); live(it);
    }, () => { it.el.classList.remove('drag'); if (moved) { live(it, true); commit(it, true); if (parse(it.row.url).type === 'x') fillBody(it); } });
  }

  /* ---------- colocar coisas ---------- */
  function spot(w) {
    const r = view.getBoundingClientRect(), j = () => (Math.random() - .5) * 90;
    return { x: Math.round((r.width / 2 - V.x) / V.s - w / 2 + j()), y: Math.round((r.height / 2 - V.y) / V.s - 150 + j()) };
  }
  const addErr = e => {
    const m = String(e && (e.message || e.code || e));
    return /slow_down/.test(m) ? 'Calma! Espere uns segundos para colocar outro.'
      : /board_full/.test(m) ? 'A lousa está cheia (60 itens). Apague algum para abrir espaço.'
      : /invalid_url/.test(m) ? 'Link inválido.'
      : /PGRST202|42883|Could not find|schema cache/.test(m) ? 'A lousa ainda não foi ativada no banco (rode o arquivo supabase-lousa.sql no Supabase).'
      : 'Não consegui colocar na lousa.';
  };
  async function addUrl(raw, forceW) {
    if (!api) return;
    const p = parse(raw);
    if (p.err) return say(p.err);
    const w = forceW || p.w, pos = spot(w);
    try {
      const id = await api.add(String(raw).trim(), pos.x, pos.y, w);
      if (id && !items.has(id)) add({ id, room_id: '', user_id: api.uid(), user_name: api.me(), url: String(raw).trim(), x: pos.x, y: pos.y, w, z: ++topZ });
      return true;
    } catch (e) { say(addErr(e)); }
  }
  const urlIn = $('bd-url'), addBtn = $('bd-add');
  addBtn.onclick = async () => {
    const v = urlIn.value.trim(); if (!v) return;
    addBtn.disabled = true; try { if (await addUrl(v)) urlIn.value = ''; } finally { addBtn.disabled = false; }
  };
  urlIn.addEventListener('keydown', e => { if (e.key === 'Enter') addBtn.click(); });
  urlIn.addEventListener('paste', e => {   // colou um link: já coloca (menos trabalho no celular)
    const t = (e.clipboardData && e.clipboardData.getData('text') || '').trim();
    if (/^https:\/\/\S+$/i.test(t)) { e.preventDefault(); urlIn.value = t; addBtn.click(); }
  });

  // foto do aparelho: reduz (máx. 1600 px) e envia para o Storage; o link público vira um item da lousa
  $('bd-photo').onclick = () => $('bd-file').click();
  $('bd-file').onchange = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || !api) return;
    if (!/^image\//.test(f.type)) return say('Escolha uma imagem.');
    const btn = $('bd-photo'); btn.disabled = true; say('Enviando a foto…');
    try {
      let blob = f, ext = (f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
      const keep = f.type === 'image/gif' || ((f.type === 'image/png' || f.type === 'image/webp') && f.size <= 2.5e6);
      if (!keep) {
        const bmp = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
        cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.86)); ext = 'jpg';
        if (!blob) throw new Error('canvas');
      }
      if (blob.size > 5 * 1024 * 1024) return say('A foto é grande demais (máx. 5 MB).');
      const url = await api.upload(blob, ext);
      if (await addUrl(url, 340)) say('Foto colocada!');
    } catch (err) { console.warn('Lousa: upload', err); say(/bucket|not found|policy|row-level/i.test(String(err && err.message)) ? 'Envio de fotos não ativado (rode o supabase-lousa.sql).' : 'Não consegui enviar a foto.'); }
    finally { btn.disabled = false; }
  };

  /* ---------- eventos que chegam da sala ---------- */
  function add(row) {
    if (!row || !row.id || items.has(row.id)) return;
    draw({ id: row.id, user_id: row.user_id, user_name: row.user_name, url: String(row.url || ''), x: num(row.x, 0), y: num(row.y, 0), w: clamp(num(row.w, 320), 120, 1600), z: num(row.z, 1), created_at: row.created_at });
  }
  function apply(id, x, y, w, z) {
    const it = items.get(id); if (!it || interacting === id) return;
    const w0 = it.row.w;
    it.row.x = num(x, it.row.x); it.row.y = num(y, it.row.y); it.row.w = clamp(num(w, it.row.w), 120, 1600);
    if (z !== undefined) it.row.z = num(z, it.row.z);
    place(it);
    if (Math.abs(it.row.w - w0) > 1 && parse(it.row.url).type === 'x') { clearTimeout(it.rt); it.rt = setTimeout(() => fillBody(it), 450); }
  }

  /* ---------- carregar / descarregar ---------- */
  async function sync() {
    const on = !!(active && api);
    frame.querySelector('.bd-bar').style.display = on ? '' : 'none';
    if (!on) { if (loaded || items.size) { loaded = false; loadSeq++; clearAll(); } return; }   // saiu da categoria: derruba os vídeos
    if (loaded) return;
    loaded = true; const seq = ++loadSeq;
    try {
      const rows = await api.list();
      if (seq !== loadSeq) return;
      clearAll(); rows.forEach(add);
      requestAnimationFrame(() => { fit(); fitted = true; });
    } catch (e) { loaded = false; console.warn('Lousa:', e.message); say('Não consegui carregar a lousa. O arquivo supabase-lousa.sql já foi rodado?'); }
  }

  window.RimkBoard = {
    // api = { list(), add(url,x,y,w), move(id,x,y,w,front), remove(id), upload(blob,ext), live(payload), uid(), me(), canRemove(row), color(nome), avatar(nome) }
    enter(a) {   // NÃO mexe em "active": a categoria já foi aplicada antes de entrar (veja enterRoomUI)
      loaded = false; loadSeq++; clearAll(); fitted = false; V = { x: 24, y: 24, s: 1 }; applyView();
      $('bd-empty').innerHTML = EMPTY_HTML; api = a || null; sync();
    },
    leave() { api = null; active = false; loaded = false; loadSeq++; clearAll(); fitted = false; V = { x: 24, y: 24, s: 1 }; applyView(); $('bd-empty').innerHTML = EMPTY_HTML; frame.querySelector('.bd-bar').style.display = ''; },
    refresh(cat) {
      active = cat === 'lousa'; sync();
      if (active) {
        if (!api) { $('bd-empty').classList.remove('off'); $('bd-empty').innerHTML = '<b>LOUSA INDISPONÍVEL</b><span>A lousa só funciona nas salas com o servidor conectado.</span>'; }
      }
    },
    push(ev) {
      if (!active || !api || !ev) return;
      if (ev.k === 'add') add(ev.row);
      else if (ev.k === 'upd' && ev.row) apply(ev.row.id, ev.row.x, ev.row.y, ev.row.w, ev.row.z);
      else if (ev.k === 'mv') apply(ev.id, ev.x, ev.y, ev.w);
      else if (ev.k === 'del') drop(ev.id);
    }
  };
  applyView();
})();
