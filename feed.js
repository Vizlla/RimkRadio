/* Feed da sala (RimkRadio) em coluna vertical, estilo chat: balão de quem postou + mídia embaixo.
   Cores: o painel segue var(--cat) (categoria da sala) e cada balão usa a cor da pessoa, como no chat. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const css = `
  .chat-tabs{display:none;flex:0 0 auto;gap:4px;padding:6px 12px 0;border-bottom:1px solid color-mix(in srgb,var(--cat,#99FF00) 22%,#0d1210)}
  .chat-tabs.on{display:flex}
  .ct-tab{position:relative;display:flex;align-items:center;gap:7px;background:none;border:0;border-bottom:2px solid transparent;color:#7f8a7a;padding:7px 12px 8px;cursor:pointer;font:600 13px 'Exo 2',sans-serif;letter-spacing:.04em;text-transform:uppercase;transition:color .2s,border-color .2s}
  .ct-tab:hover{color:#e8e8e3}
  .ct-tab[aria-selected="true"]{color:var(--cat,#99FF00);border-bottom-color:var(--cat,#99FF00);text-shadow:0 0 10px color-mix(in srgb,var(--cat,#99FF00) 60%,transparent)}
  .ct-badge{background:var(--cat,#99FF00);color:#000;border-radius:10px;padding:0 6px;font:700 11px 'Exo 2',sans-serif;line-height:16px;letter-spacing:0}
  .ct-badge:empty{display:none}
  .ct-tab.new{animation:fpulse 1s ease-in-out 3}
  @keyframes fpulse{50%{text-shadow:0 0 14px var(--cat,#99FF00)}}
  #feed-view{display:none;flex:1 1 0;min-height:0;flex-direction:column}
  .chat-panel.show-feed #feed-view{display:flex}
  .chat-panel.show-feed #chat-messages,.chat-panel.show-feed #chat-composer{display:none}
  #feed-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:10px 12px 8px}
  .f-post{display:flex;flex-direction:column;align-items:stretch;margin-bottom:16px;min-width:0}
  .f-who{display:flex;align-items:center;gap:8px;margin-bottom:4px}
  .f-name{font:600 12px ui-monospace,Menlo,Consolas,monospace}
  .f-time{margin-left:auto;font-size:11px;color:#6B7566}
  .f-bub{position:relative;padding:8px 10px 10px;border-radius:16px;border-top-left-radius:4px;min-width:0}
  .f-lab{font:12px 'Exo 2',sans-serif;color:#C3CBBE;margin:0 46px 6px 2px;opacity:.85}
  .f-acts{position:absolute;top:5px;right:6px;display:flex;gap:2px}
  .f-acts button{background:none;border:0;color:#7f8a7a;cursor:pointer;opacity:0;transition:opacity .15s,color .15s;padding:2px 5px;border-radius:6px;font-size:12px}
  .f-bub:hover .f-acts button,.f-acts button:focus-visible{opacity:1}
  .f-rep:hover{color:var(--cat,#99FF00)!important}.f-del:hover{color:#FF3860!important}
  @media (hover:none){.f-acts button{opacity:.9}}
  .f-flash{animation:fflash 1.4s ease-out;border-radius:16px}
  @keyframes fflash{0%,40%{box-shadow:0 0 0 3px var(--cat,#99FF00)}100%{box-shadow:0 0 0 0 transparent}}
  .f-media{display:flex;justify-content:center;min-width:0}
  .f-media img,.f-media video{width:100%;max-height:70vh;object-fit:contain;border-radius:10px;display:block;background:#000}
  .f-media iframe{width:100%;border:0;border-radius:10px;aspect-ratio:16/9}
  .f-media iframe.tall{aspect-ratio:9/16;width:auto;max-width:100%;max-height:70vh;min-width:240px}
  .f-media>div,.f-media .twitter-tweet{max-width:100%}
  .f-link{display:block;color:#e8e8e3;text-decoration:none;word-break:break-all;font-size:13px}.f-link b{color:var(--cat,#99FF00)}
  #feed-empty{color:#7f8a7a;text-align:center;padding:50px 10px;font-size:14px}
  .f-send{display:flex;gap:8px;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid color-mix(in srgb,var(--cat,#99FF00) 22%,#0d1210)}
  .f-send input{flex:1;min-width:0;background:#000;border:1px solid #1f2b1c;color:#e8e8e3;padding:10px 12px;border-radius:8px;font:14px 'Exo 2',sans-serif;outline:none}
  .f-send input:focus{border-color:var(--cat,#99FF00)}
  .f-btn{font:600 14px 'Exo 2',sans-serif;background:transparent;color:var(--cat,#99FF00);border:1px solid var(--cat,#99FF00);padding:9px 14px;border-radius:8px;cursor:pointer;transition:.2s}
  .f-btn:hover{background:var(--cat,#99FF00);color:#000}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const panel = document.querySelector('.chat-panel');
  if (!panel) return;
  const head = panel.firstElementChild;
  const tabs = document.createElement('div');
  tabs.className = 'chat-tabs'; tabs.setAttribute('role', 'tablist');
  tabs.innerHTML = `<button type="button" class="ct-tab" id="ct-chat" role="tab" aria-selected="true"><i class="fa-regular fa-comments"></i><span>Chat</span><b class="ct-badge" id="ct-chat-badge"></b></button>
    <button type="button" class="ct-tab" id="ct-feed" role="tab" aria-selected="false"><i class="fa-solid fa-rss"></i><span>Feed</span><b class="ct-badge" id="feed-badge"></b></button>`;
  head.after(tabs);
  const view = document.createElement('div');
  view.id = 'feed-view';
  view.innerHTML = `<div id="feed-list"><div id="feed-inner"><div id="feed-empty">Nada por aqui ainda.<br>Cole um link lá embaixo.</div></div></div>
    <div class="f-send"><input id="feed-url" placeholder="Cole um link: X, YouTube, Instagram, TikTok, foto…" autocomplete="off"><button class="f-btn" id="feed-add" type="button">Postar</button></div>`;
  ($('chat-messages') || panel.lastElementChild).after(view);

  let api = null, items = new Map(), filtro = 'all', unseen = 0, stick = true, tab = 'chat', seenMsgs = 0;
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = err; document.head.appendChild(s); }));
  const list = $('feed-list'), inner = $('feed-inner');

  function parse(raw) {
    let u; try { u = new URL(String(raw).trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.replace(/^www\.|^m\./, ''), p = u.pathname; let m;
    if (/^(x|twitter)\.com$/.test(h) && (m = p.match(/status(?:es)?\/(\d+)/))) return { type: 'x', kind: 'video', id: m[1], label: 'Post do X' };
    if (h === 'youtube.com' || h === 'youtu.be') {
      const id = h === 'youtu.be' ? p.slice(1).split('/')[0] : (u.searchParams.get('v') || (p.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1]);
      if (id && /^[\w-]{5,20}$/.test(id)) return { type: 'yt', kind: 'video', id, short: /shorts/.test(p), label: 'YouTube' };
    }
    if (h === 'instagram.com' && (m = p.match(/^\/(?:p|reel|tv)\/[\w-]+/))) return { type: 'ig', kind: 'video', label: 'Instagram', href: 'https://www.instagram.com' + m[0] + '/' };
    if (h === 'tiktok.com' && (m = p.match(/video\/(\d+)/))) return { type: 'tt', kind: 'video', id: m[1], label: 'TikTok' };
    if (/\.(jpe?g|png|gif|webp|avif)$/i.test(p)) return { type: 'img', kind: 'img', label: 'Foto / meme' };
    if (/\.(mp4|webm|mov|m4v)$/i.test(p)) return { type: 'vid', kind: 'video', label: 'Vídeo' };
    return { type: 'link', kind: 'img', label: h };
  }
  const avatar = n => (api && api.avatar) ? api.avatar(n) : esc((String(n).trim()[0] || '?').toUpperCase());

  async function draw(row) {
    const it = parse(row.url) || { type: 'link', kind: 'img', label: 'Link' };
    const name = row.user_name || 'Convidado';
    let col = api && api.color ? api.color(name) : ''; if (!/^#[0-9a-f]{6}$/i.test(col)) col = '#99FF00';
    const can = api && api.canRemove(row);
    const t = row.created_at ? new Date(row.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    const el = document.createElement('div');
    el.className = 'f-post'; el.dataset.id = row.id; el.dataset.kind = it.kind;
    el.innerHTML = `<div class="f-who"><span class="f-av" data-n="${esc(name)}">${avatar(name)}</span><span class="f-name" style="color:${col};text-shadow:0 0 8px ${col}aa">${esc(name)}</span><span class="f-time">${esc(t)}</span></div>
      <div class="f-bub" style="background:${col}1F;border:1px solid ${col}88;box-shadow:0 0 12px ${col}26"><div class="f-acts"><button class="f-rep" title="Responder no chat" aria-label="Responder no chat" type="button"><i class="fa-solid fa-reply"></i></button>${can ? '<button class="f-del" title="Remover" aria-label="Remover" type="button">✕</button>' : ''}</div><div class="f-lab">${esc(it.label)}</div><div class="f-media"></div></div>`;
    const b = el.querySelector('.f-del'); if (b) b.onclick = () => api.remove(row.id).catch(() => {});
    el.querySelector('.f-rep').onclick = () => {
      if (!api || !api.reply) return;
      let short = String(row.url || '').replace(/^https?:\/\/(www\.)?/i, ''); if (short.length > 60) short = short.slice(0, 60) + '…';
      api.reply({ id: row.id, user: name, text: it.label + ' · ' + short });
      setTab('chat');
      const i = $('chat-input'); if (i) try { i.focus(); } catch (e) {}
    };
    const body = el.querySelector('.f-media');
    inner.appendChild(el); aplicar();
    const fb = () => { body.innerHTML = `<a class="f-link" target="_blank" rel="noopener noreferrer" href="${esc(row.url)}">Abrir <b>${esc(row.url)}</b></a>`; };
    try {
      if (it.type === 'x') { await loadScript('https://platform.twitter.com/widgets.js'); const w = await twttr.widgets.createTweet(it.id, body, { theme: 'dark', dnt: true, conversation: 'none', width: Math.max(250, Math.min(550, body.clientWidth)) }); if (!w) fb(); }
      else if (it.type === 'yt') body.innerHTML = `<iframe class="${it.short ? 'tall' : ''}" src="https://www.youtube.com/embed/${it.id}" allow="encrypted-media;picture-in-picture;fullscreen" allowfullscreen loading="lazy"></iframe>`;
      else if (it.type === 'tt') body.innerHTML = `<iframe class="tall" src="https://www.tiktok.com/embed/v2/${it.id}" allowfullscreen loading="lazy"></iframe>`;
      else if (it.type === 'ig') { body.innerHTML = `<blockquote class="instagram-media" data-instgrm-permalink="${esc(it.href)}" style="width:100%;margin:0"></blockquote>`; await loadScript('https://www.instagram.com/embed.js'); window.instgrm && instgrm.Embeds.process(); }
      else if (it.type === 'img') { const im = new Image(); im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = row.url; im.onerror = fb; body.appendChild(im); }
      else if (it.type === 'vid') { body.innerHTML = `<video src="${esc(row.url)}" controls playsinline preload="metadata"></video>`; body.firstChild.onerror = fb; }
      else fb();
    } catch (e) { fb(); }
  }

  function aplicar() { document.querySelectorAll('.f-post').forEach(c => { c.style.display = (filtro === 'all' || c.dataset.kind === filtro) ? '' : 'none'; }); }
  function vazio() { $('feed-empty').style.display = items.size ? 'none' : 'block'; $('feed-badge').textContent = unseen || ''; }
  function down() { list.scrollTop = list.scrollHeight; }
  function add(row, live) {
    if (!row || items.has(row.id)) return;
    items.set(row.id, row);
    const mine = !!(api && row.user_id === api.uid());
    if (mine) stick = true;
    draw(row);
    if (live) { try { api && api.sound && api.sound(); } catch (e) {} }
    if (live && !mine && tab !== 'feed') {
      unseen++; const h = $('ct-feed'); h.classList.add('new'); setTimeout(() => h.classList.remove('new'), 2500);
    }
    vazio();
    if (stick) requestAnimationFrame(down);
  }
  function del(id) { if (!items.delete(id)) return; const c = inner.querySelector(`.f-post[data-id="${id}"]`); if (c) c.remove(); vazio(); }
  function clear() { inner.querySelectorAll('.f-post').forEach(n => n.remove()); }

  // acompanha o fim da conversa enquanto as mídias carregam (e deixa de seguir se a pessoa rolar para cima)
  list.addEventListener('scroll', () => { stick = list.scrollHeight - list.scrollTop - list.clientHeight < 120; });
  if (window.ResizeObserver) new ResizeObserver(() => { if (stick) down(); }).observe(inner);

  // ---- abas Chat | Feed (dentro do painel do chat) ----
  const chatBox = $('chat-messages');
  const msgCount = () => chatBox ? chatBox.querySelectorAll('.msg').length : 0;
  function chatBadge() {
    const n = msgCount();
    if (n < seenMsgs) seenMsgs = n;                               // trocou de sala / limpou
    if (tab === 'chat') seenMsgs = n;
    const d = Math.max(0, n - seenMsgs), b = $('ct-chat-badge');
    b.textContent = d ? (d > 9 ? '9+' : d) : '';
    if (d && b.dataset.d !== String(d)) { const t = $('ct-chat'); t.classList.remove('new'); void t.offsetWidth; t.classList.add('new'); }
    b.dataset.d = d;
  }
  if (chatBox && window.MutationObserver) new MutationObserver(chatBadge).observe(chatBox, { childList: true });
  function setTab(t) {
    tab = t === 'feed' ? 'feed' : 'chat';
    panel.classList.toggle('show-feed', tab === 'feed');
    $('ct-chat').setAttribute('aria-selected', String(tab === 'chat'));
    $('ct-feed').setAttribute('aria-selected', String(tab === 'feed'));
    if (tab === 'feed') {
      unseen = 0; vazio(); stick = true;
      document.querySelectorAll('.f-av').forEach(sp => { sp.innerHTML = avatar(sp.dataset.n); });   // avatares que chegaram depois
      requestAnimationFrame(down); setTimeout(down, 400);
    } else {
      seenMsgs = msgCount(); chatBadge();
      if (chatBox) requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });
    }
  }
  $('ct-chat').onclick = () => setTab('chat');
  $('ct-feed').onclick = () => setTab('feed');
  // clicar na citação de um post no chat: abre o feed e destaca o post
  function goto(id) {
    const c = inner.querySelector(`.f-post[data-id="${String(id).replace(/"/g, '')}"]`);
    if (!c) return false;
    setTab('feed');
    requestAnimationFrame(() => { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.classList.remove('f-flash'); void c.offsetWidth; c.classList.add('f-flash'); });
    return true;
  }
  $('feed-add').onclick = async () => {
    const v = $('feed-url').value.trim(); if (!v || !api) return;
    if (!/^https:\/\//i.test(v) || !parse(v)) return alert('Cole um link https:// válido.');
    try { await api.add(v); $('feed-url').value = ''; }
    catch (e) {
      const m = String(e && e.message);
      alert(/duplicate|23505/.test(m) ? 'Esse link já está no feed.' : /slow_down/.test(m) ? 'Calma! Espere uns segundos para postar de novo.' : /feed_full/.test(m) ? 'O feed da sala está cheio (100 posts).' : 'Não consegui postar.');
    }
  };
  $('feed-url').addEventListener('keydown', e => { if (e.key === 'Enter') $('feed-add').click(); });

  window.RimkFeed = {
    // api = { list(), add(url), remove(id), reply({id,user,text}), uid(), canRemove(row), color(nome), avatar(nome) }; sem api (P2P/local) as abas nem aparecem
    async enter(a) {
      this.leave(); if (!a) return; api = a; tabs.classList.add('on'); vazio();
      try { (await api.list()).forEach(r => add(r, false)); } catch (e) { console.warn('Feed:', e.message); }
    },
    leave() { api = null; items = new Map(); unseen = 0; stick = true; seenMsgs = 0; clear(); vazio(); tabs.classList.remove('on'); $('ct-feed').classList.remove('new'); setTab('chat'); },
    push(ev) { if (!api || !ev) return; if (ev.k === 'add') add(ev.row, true); else if (ev.k === 'del') del(ev.id); },
    goto
  };
  vazio();
})();
