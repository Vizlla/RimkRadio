/* ============================================================
   RimkRadio: AMIGOS + CHAT PRIVADO (aba flutuante)
   - Botão flutuante "Amigos" (canto inferior esquerdo, só para quem está logado) que abre uma janelinha:
       · Amigos: lista com bolinha de "online", última mensagem e contador de não lidas
       · Pedidos: aceitar/recusar quem pediu amizade e cancelar os que você enviou
       · Adicionar: digite o @usuario da pessoa (ou clique na foto dela numa sala > "Adicionar amigo")
       · Conversa privada: só entre amigos; mensagens chegam em tempo real
   - Servidor: funções do arquivo supabase-amigos.sql (friend_request, friends_list, dm_send...).
     Rode esse SQL UMA vez no Supabase, senão a janelinha avisa que não achou as funções.
   - Tempo real: Supabase Realtime (postgres_changes). Se o Realtime não estiver ligado nas tabelas,
     a janelinha continua funcionando por consulta periódica (a cada ~6s).
   - "Online": canal de presença global (rimk:online), só guarda quem está com o site aberto.
   - Idioma: textos vêm de RimkI18n.t (pt/en); a janela é marcada translate="no" para o tradutor da tela não mexer nela.
   - Tudo que vem de fora (nomes, mensagens) passa por esc() antes de virar HTML.
   ============================================================ */
(function () {
    'use strict';

    const I = window.RimkI18n;
    if (I) I.add({
        pt: {
            title: 'Amigos', fab: 'Amigos', panelLabel: 'Amigos e mensagens privadas', minimize: 'Minimizar', back: 'Voltar',
            tabFriends: 'Amigos', tabRequests: 'Pedidos',
            addPh: 'Adicionar por @usuário', addBtn: 'Adicionar', addLabel: 'Nome de usuário do amigo',
            sentOk: 'Pedido enviado para {name}!', nowFriends: 'Você e {name} agora são amigos!',
            err_not_found: 'Não achei ninguém com esse nome.', err_self: 'Você não pode adicionar a si mesmo.',
            err_already_friends: 'Vocês já são amigos.', err_already_sent: 'Você já enviou um pedido para essa pessoa.',
            err_too_many_pending: 'Você tem pedidos demais pendentes. Espere alguém responder.', err_rate_limited: 'Calma! Muitas tentativas seguidas.',
            err_not_friends: 'Só dá para conversar com amigos.', err_too_long: 'Mensagem longa demais.',
            errSetup: 'Não consegui falar com o servidor. O arquivo supabase-amigos.sql já foi rodado no Supabase?',
            errGeneric: 'Não consegui fazer isso agora. Tente de novo.', errSend: 'Não consegui enviar a mensagem.',
            emptyFriends: 'Você ainda não tem amigos. Adicione alguém pelo @usuário ou clique na foto de alguém numa sala.',
            emptyRequests: 'Nenhum pedido pendente.',
            wantsFriend: 'quer ser seu amigo', requestSent: 'Pedido enviado', accept: 'Aceitar', decline: 'Recusar', cancelReq: 'Cancelar pedido',
            online: 'Online', offline: 'Offline', you: 'Você: ', noMsgs: 'Nenhuma mensagem ainda. Diga oi! 👋',
            msgPh: 'Mensagem privada…', send: 'Enviar', older: 'Carregar mensagens anteriores', today: 'Hoje', yesterday: 'Ontem',
            unfriend: 'Desfazer amizade', unfriendAsk: 'Desfazer a amizade com {name}? A conversa será apagada para os dois.', unfriendYes: 'Desfazer', unfriendNo: 'Cancelar',
            unfriended: 'Amizade desfeita.', newMsgFrom: 'Nova mensagem de {name}', loading: 'Carregando…',
            cardAdd: 'Adicionar amigo', cardSent: 'Pedido enviado', cardAccept: 'Aceitar pedido', cardChat: 'Enviar mensagem'
        },
        en: {
            title: 'Friends', fab: 'Friends', panelLabel: 'Friends and private messages', minimize: 'Minimize', back: 'Back',
            tabFriends: 'Friends', tabRequests: 'Requests',
            addPh: 'Add by @username', addBtn: 'Add', addLabel: "Friend's username",
            sentOk: 'Friend request sent to {name}!', nowFriends: 'You and {name} are now friends!',
            err_not_found: "Couldn't find anyone with that name.", err_self: "You can't add yourself.",
            err_already_friends: "You're already friends.", err_already_sent: 'You already sent a request to that person.',
            err_too_many_pending: 'You have too many pending requests. Wait for someone to answer.', err_rate_limited: 'Easy! Too many attempts in a row.',
            err_not_friends: 'You can only chat with friends.', err_too_long: 'Message too long.',
            errSetup: "Couldn't reach the server. Was the supabase-amigos.sql file already run in Supabase?",
            errGeneric: "Couldn't do that right now. Try again.", errSend: "Couldn't send the message.",
            emptyFriends: 'You have no friends yet. Add someone by @username or click their photo in a room.',
            emptyRequests: 'No pending requests.',
            wantsFriend: 'wants to be your friend', requestSent: 'Request sent', accept: 'Accept', decline: 'Decline', cancelReq: 'Cancel request',
            online: 'Online', offline: 'Offline', you: 'You: ', noMsgs: 'No messages yet. Say hi! 👋',
            msgPh: 'Private message…', send: 'Send', older: 'Load earlier messages', today: 'Today', yesterday: 'Yesterday',
            unfriend: 'Remove friend', unfriendAsk: 'Remove {name} from your friends? The conversation will be deleted for both of you.', unfriendYes: 'Remove', unfriendNo: 'Cancel',
            unfriended: 'Friend removed.', newMsgFrom: 'New message from {name}', loading: 'Loading…',
            cardAdd: 'Add friend', cardSent: 'Request sent', cardAccept: 'Accept request', cardChat: 'Send message'
        }
    });
    const T = (k, v) => (I ? I.t(k, v) : k);
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const POS_KEY = 'rimk:friends:pos', OPEN_KEY = 'rimk:friends:open';
    const HIST = 50, MAX_LEN = 1000;

    /* ---------- estado ---------- */
    let sb = null, me = null, started = false;
    let friends = [];                 // linhas de friends_list()
    let online = new Set();           // ids de quem está com o site aberto
    let msgs = new Map();             // id do amigo -> { list, more, loaded }
    let view = 'list', tab = 'friends', cur = null, isOpen = false, listError = false, confirmingRemove = false;
    let msgChan = null, presChan = null, rtOk = false, pollT = null, tick = 0, refreshT = null, addBusy = false, sendBusy = false, dragged = false;
    let root = null, el = {};

    const byId = (id) => friends.find(f => f.user_id === id) || null;
    const kindOf = (f) => f.kind;
    const unreadTotal = () => friends.filter(f => f.kind === 'friend').reduce((n, f) => n + Number(f.unread || 0), 0);
    const incomingCount = () => friends.filter(f => f.kind === 'incoming').length;
    const errKey = (e) => {
        const m = String((e && (e.message || e.details || e.hint)) || '');
        const hit = m.match(/\b(not_found|self|already_friends|already_sent|too_many_pending|rate_limited|not_friends|too_long|empty)\b/);
        if (hit) return 'err_' + hit[1];
        if (/function|schema cache|does not exist|42883|PGRST202|404/i.test(m + String((e && e.code) || ''))) return 'errSetup';
        return 'errGeneric';
    };

    /* ---------- interface (montada uma vez; depois só se atualizam as regiões) ---------- */
    function build() {
        if (root) return;
        root = document.createElement('div');
        root.id = 'fr-root'; root.className = 'fr-root'; root.setAttribute('translate', 'no'); root.hidden = true;
        root.innerHTML = `
        <button type="button" id="fr-fab" class="fr-fab" aria-haspopup="dialog" aria-expanded="false">
            <i class="fa-solid fa-user-group" aria-hidden="true"></i><span class="fr-fab-label"></span><span id="fr-fab-badge" class="fr-badge" hidden>0</span>
        </button>
        <section id="fr-panel" class="fr-panel panel" role="dialog" hidden>
            <header id="fr-head" class="fr-head">
                <button type="button" id="fr-back" class="fr-ibtn" hidden><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
                <div id="fr-title" class="fr-title"></div>
                <button type="button" id="fr-unfriend" class="fr-ibtn fr-danger" hidden><i class="fa-solid fa-user-minus" aria-hidden="true"></i></button>
                <button type="button" id="fr-min" class="fr-ibtn"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>
            </header>
            <div id="fr-v-list" class="fr-view">
                <form id="fr-add" class="fr-add" autocomplete="off">
                    <input id="fr-add-in" class="field" type="text" maxlength="20" autocomplete="off" spellcheck="false" autocapitalize="off">
                    <button type="submit" id="fr-add-btn" class="btn btn-yellow fr-add-btn"></button>
                </form>
                <p id="fr-add-msg" class="fr-note" hidden role="status"></p>
                <div class="fr-tabs" role="tablist">
                    <button type="button" class="fr-tab" data-tab="friends" role="tab"></button>
                    <button type="button" class="fr-tab" data-tab="requests" role="tab"></button>
                </div>
                <div id="fr-list" class="fr-list"></div>
            </div>
            <div id="fr-v-chat" class="fr-view" hidden>
                <div id="fr-confirm" class="fr-confirm" hidden></div>
                <div id="fr-msgs" class="fr-msgs"></div>
                <p id="fr-send-err" class="fr-note fr-err" hidden role="alert"></p>
                <form id="fr-form" class="fr-form" autocomplete="off">
                    <input id="fr-input" class="field" type="text" maxlength="${MAX_LEN}" autocomplete="off">
                    <button type="submit" id="fr-send" class="btn btn-yellow fr-send"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></button>
                </form>
            </div>
        </section>`;
        document.body.appendChild(root);
        ['fab', 'fab-badge', 'panel', 'head', 'back', 'title', 'unfriend', 'min', 'v-list', 'v-chat', 'add', 'add-in', 'add-btn', 'add-msg', 'list', 'confirm', 'msgs', 'send-err', 'form', 'input', 'send']
            .forEach(k => { el[k] = root.querySelector('#fr-' + k); });
        // o botão "Amigos" mora no cabeçalho, entre o idioma e o perfil (a janelinha continua flutuante)
        el.fab.setAttribute('translate', 'no');
        const slot = document.getElementById('fr-fab-slot');
        if (slot) slot.appendChild(el.fab);
        el.fab.addEventListener('click', () => (isOpen ? close() : open()));
        el.min.addEventListener('click', close);
        el.back.addEventListener('click', showList);
        el.unfriend.addEventListener('click', () => { confirmingRemove = true; renderConfirm(); });
        el.add.addEventListener('submit', (e) => { e.preventDefault(); addByName(el['add-in'].value); });
        el.form.addEventListener('submit', (e) => { e.preventDefault(); sendMessage(); });
        root.querySelectorAll('.fr-tab').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; renderTabs(); renderList(); }));
        el.list.addEventListener('click', onListClick);
        el.msgs.addEventListener('click', (e) => { if (e.target.closest('[data-older]')) loadOlder(); });
        el.confirm.addEventListener('click', onConfirmClick);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen && !document.querySelector('.av-backdrop.open')) { if (confirmingRemove) { confirmingRemove = false; renderConfirm(); } else close(); } });
        initDrag();
        window.addEventListener('resize', clampPanel);
        paintStatic();
    }

    // textos que dependem do idioma (refeitos quando troca PT/EN)
    function paintStatic() {
        if (!root) return;
        el.fab.querySelector('.fr-fab-label').textContent = T('fab');
        el.fab.setAttribute('aria-label', T('panelLabel'));
        el.panel.setAttribute('aria-label', T('panelLabel'));
        el.min.title = T('minimize'); el.min.setAttribute('aria-label', T('minimize'));
        el.back.title = T('back'); el.back.setAttribute('aria-label', T('back'));
        el.unfriend.title = T('unfriend'); el.unfriend.setAttribute('aria-label', T('unfriend'));
        el['add-in'].placeholder = T('addPh'); el['add-in'].setAttribute('aria-label', T('addLabel'));
        el['add-btn'].textContent = T('addBtn');
        el.input.placeholder = T('msgPh'); el.input.setAttribute('aria-label', T('msgPh'));
        el.send.title = T('send'); el.send.setAttribute('aria-label', T('send'));
        renderTabs(); renderList(); renderHead(); if (view === 'chat') { renderMessages(false); renderConfirm(); }
    }

    function avatarHTML(f) {
        const ini = esc((String(f.username || '?').trim()[0] || '?').toUpperCase());
        const av = f.avatar && window.RimkAvatar ? window.RimkAvatar.html(f.avatar) : '';
        return `<span class="fr-av${av ? ' has-av' : ''}">${av || ini}${online.has(f.user_id) && f.kind === 'friend' ? '<i class="fr-dot" aria-hidden="true"></i>' : ''}</span>`;
    }

    function renderTabs() {
        if (!root) return;
        const nFr = friends.filter(f => f.kind === 'friend').length, nReq = incomingCount();
        const [bf, br] = root.querySelectorAll('.fr-tab');
        bf.innerHTML = `${esc(T('tabFriends'))}${nFr ? ` <small>${nFr}</small>` : ''}`;
        br.innerHTML = `${esc(T('tabRequests'))}${nReq ? ` <span class="fr-badge">${nReq}</span>` : ''}`;
        bf.setAttribute('aria-selected', String(tab === 'friends')); br.setAttribute('aria-selected', String(tab === 'requests'));
    }

    function fmtTime(iso) {
        const d = new Date(iso); if (isNaN(d)) return '';
        return d.toLocaleTimeString(I && I.lang === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    function fmtDay(iso) {
        const d = new Date(iso); if (isNaN(d)) return '';
        const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
        const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
        if (same(d, today)) return T('today');
        if (same(d, y)) return T('yesterday');
        return d.toLocaleDateString(I && I.lang === 'en' ? 'en-US' : 'pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
    }

    function renderList() {
        if (!root) return;
        if (listError) { el.list.innerHTML = `<p class="fr-empty fr-err">${esc(T('errSetup'))}</p>`; return; }
        if (tab === 'friends') {
            const rows = friends.filter(f => f.kind === 'friend');
            if (!rows.length) { el.list.innerHTML = `<p class="fr-empty">${esc(T('emptyFriends'))}</p>`; return; }
            // quem está online primeiro dentro da ordem de última mensagem
            el.list.innerHTML = rows.map(f => {
                const prev = f.last_body ? `${f.last_mine ? esc(T('you')) : ''}${esc(f.last_body)}` : `@${esc(f.username)}`;
                const un = Number(f.unread || 0);
                return `<button type="button" class="fr-item${un ? ' has-unread' : ''}" data-open="${esc(f.user_id)}" title="${esc(f.display_name || f.username)}">
                    ${avatarHTML(f)}
                    <span class="fr-meta"><span class="fr-name fr-user">${esc(f.username)}</span><span class="fr-prev">${prev}</span></span>
                    ${un ? `<span class="fr-badge">${un > 99 ? '99+' : un}</span>` : ''}
                </button>`;
            }).join('');
        } else {
            const rows = friends.filter(f => f.kind !== 'friend').sort((a, b) => (a.kind === 'incoming' ? 0 : 1) - (b.kind === 'incoming' ? 0 : 1));
            if (!rows.length) { el.list.innerHTML = `<p class="fr-empty">${esc(T('emptyRequests'))}</p>`; return; }
            el.list.innerHTML = rows.map(f => f.kind === 'incoming'
                ? `<div class="fr-item fr-req">${avatarHTML(f)}<span class="fr-meta"><span class="fr-name fr-user">${esc(f.username)}</span><span class="fr-prev">${esc(T('wantsFriend'))}</span></span>
                    <span class="fr-acts"><button type="button" class="fr-act ok" data-accept="${esc(f.friendship_id)}" title="${esc(T('accept'))}" aria-label="${esc(T('accept'))}"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
                    <button type="button" class="fr-act no" data-decline="${esc(f.friendship_id)}" title="${esc(T('decline'))}" aria-label="${esc(T('decline'))}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span></div>`
                : `<div class="fr-item fr-req">${avatarHTML(f)}<span class="fr-meta"><span class="fr-name fr-user">${esc(f.username)}</span><span class="fr-prev">${esc(T('requestSent'))}</span></span>
                    <span class="fr-acts"><button type="button" class="fr-act no" data-cancel="${esc(f.user_id)}" title="${esc(T('cancelReq'))}" aria-label="${esc(T('cancelReq'))}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span></div>`
            ).join('');
        }
    }

    function renderHead() {
        if (!root) return;
        if (view === 'chat') {
            const f = byId(cur);
            el.title.innerHTML = f ? `${avatarHTML({ ...f, kind: 'friend' })}<span class="fr-title-t"><strong class="fr-user">${esc(f.username)}</strong><small>${online.has(f.user_id) ? esc(T('online')) : esc(T('offline'))}</small></span>` : '';
            el.title.classList.toggle('is-online', !!f && online.has(f.user_id));
        } else {
            el.title.innerHTML = `<i class="fa-solid fa-user-group" aria-hidden="true"></i><strong>${esc(T('title'))}</strong>`;
            el.title.classList.remove('is-online');
        }
        el.back.hidden = view !== 'chat'; el.unfriend.hidden = view !== 'chat';
    }

    function renderBadge() {
        if (!root) return;
        const n = unreadTotal() + incomingCount();
        el['fab-badge'].hidden = n === 0; el['fab-badge'].textContent = n > 99 ? '99+' : String(n);
        root.classList.toggle('has-news', n > 0); el.fab.classList.toggle('has-news', n > 0);
    }

    function renderConfirm() {
        const f = byId(cur);
        if (!confirmingRemove || !f) { el.confirm.hidden = true; el.confirm.innerHTML = ''; return; }
        el.confirm.hidden = false;
        el.confirm.innerHTML = `<p>${esc(T('unfriendAsk', { name: f.username }))}</p><div class="fr-confirm-btns"><button type="button" class="btn btn-danger" data-rm="yes">${esc(T('unfriendYes'))}</button><button type="button" class="btn btn-blue" data-rm="no">${esc(T('unfriendNo'))}</button></div>`;
    }

    function renderMessages(stickBottom) {
        if (!root || view !== 'chat') return;
        const box = el.msgs, c = msgs.get(cur);
        const nearBottom = stickBottom !== false && (box.scrollHeight - box.scrollTop - box.clientHeight < 80);
        const prevH = box.scrollHeight;
        if (!c || !c.loaded) { box.innerHTML = `<p class="fr-empty">${esc(T('loading'))}</p>`; return; }
        if (!c.list.length) { box.innerHTML = `<p class="fr-empty">${esc(T('noMsgs'))}</p>`; return; }
        let html = c.more ? `<button type="button" class="fr-older" data-older>${esc(T('older'))}</button>` : '', lastDay = '';
        c.list.forEach(m => {
            const day = fmtDay(m.created_at);
            if (day !== lastDay) { html += `<div class="fr-day">${esc(day)}</div>`; lastDay = day; }
            const mine = m.sender_id === me.id;
            html += `<div class="fr-msg ${mine ? 'mine' : 'theirs'}" data-id="${esc(m.id)}"><div class="fr-bubble" translate="no">${esc(m.body)}</div><span class="fr-time">${esc(fmtTime(m.created_at))}</span></div>`;
        });
        box.innerHTML = html;
        if (stickBottom === 'keep') box.scrollTop = box.scrollHeight - prevH + box.scrollTop;
        else if (nearBottom || stickBottom === true) box.scrollTop = box.scrollHeight;
    }

    function showNote(node, text, kind) {
        node.hidden = !text; node.textContent = text || '';
        node.classList.toggle('fr-err', kind === 'err'); node.classList.toggle('fr-ok', kind === 'ok');
    }

    /* ---------- abrir / fechar / posição ---------- */
    function open() {
        if (!started) return;
        isOpen = true; el.panel.hidden = false; el.fab.setAttribute('aria-expanded', 'true'); root.classList.add('is-open'); el.fab.classList.add('is-open');
        try { sessionStorage.setItem(OPEN_KEY, '1'); } catch (e) { /* tudo bem */ }
        applyPos(); refreshList();
        if (view === 'chat') { markRead(cur); setTimeout(() => el.input.focus(), 30); }
        else setTimeout(() => { if (window.matchMedia && matchMedia('(hover: hover)').matches) el['add-in'].focus(); }, 30);
    }
    function close() {
        isOpen = false; if (!root) return;
        el.panel.hidden = true; el.fab.setAttribute('aria-expanded', 'false'); root.classList.remove('is-open'); el.fab.classList.remove('is-open');
        try { sessionStorage.removeItem(OPEN_KEY); } catch (e) { /* tudo bem */ }
    }
    function showList() {
        view = 'list'; cur = null; confirmingRemove = false;
        el['v-chat'].hidden = true; el['v-list'].hidden = false; showNote(el['send-err'], '');
        renderHead(); renderList(); renderTabs();
    }
    function openChat(id) {
        const f = byId(id); if (!f || f.kind !== 'friend') return;
        view = 'chat'; cur = id; confirmingRemove = false;
        el['v-list'].hidden = true; el['v-chat'].hidden = false; showNote(el['send-err'], '');
        if (!isOpen) open();
        renderHead(); renderConfirm(); renderMessages(true);
        loadHistory(id).then(() => { markRead(id); setTimeout(() => el.input.focus(), 30); });
    }

    // arrastar a janelinha pelo cabeçalho (só em tela larga; no celular ela fica encaixada embaixo)
    const wide = () => window.matchMedia && matchMedia('(min-width: 641px)').matches;
    function applyPos() {
        let p = null; try { p = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch (e) { p = null; }
        if (p && wide() && Number.isFinite(p.x) && Number.isFinite(p.y)) { el.panel.style.left = p.x + 'px'; el.panel.style.top = p.y + 'px'; el.panel.style.bottom = 'auto'; el.panel.classList.add('is-moved'); clampPanel(); }
        else { el.panel.style.left = el.panel.style.top = el.panel.style.bottom = ''; el.panel.classList.remove('is-moved'); }
    }
    function clampPanel() {
        if (!root || !el.panel.classList.contains('is-moved')) return;
        if (!wide()) { applyPos(); return; }
        const r = el.panel.getBoundingClientRect();
        const x = Math.max(8, Math.min(r.left, innerWidth - r.width - 8)), y = Math.max(8, Math.min(r.top, innerHeight - r.height - 8));
        el.panel.style.left = x + 'px'; el.panel.style.top = y + 'px';
    }
    function initDrag() {
        let sx, sy, ox, oy, on = false;
        el.head.addEventListener('pointerdown', (e) => {
            if (!wide() || e.button !== 0 || e.target.closest('button')) return;
            const r = el.panel.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; on = true;
            el.head.setPointerCapture(e.pointerId); el.head.classList.add('is-drag');
        });
        el.head.addEventListener('pointermove', (e) => {
            if (!on) return;
            const r = el.panel.getBoundingClientRect();
            const x = Math.max(8, Math.min(ox + e.clientX - sx, innerWidth - r.width - 8)), y = Math.max(8, Math.min(oy + e.clientY - sy, innerHeight - r.height - 8));
            el.panel.classList.add('is-moved'); el.panel.style.left = x + 'px'; el.panel.style.top = y + 'px'; el.panel.style.bottom = 'auto'; dragged = true;
        });
        const end = () => {
            if (!on) return; on = false; el.head.classList.remove('is-drag');
            if (dragged) { const r = el.panel.getBoundingClientRect(); try { localStorage.setItem(POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch (e) { /* tudo bem */ } }
            dragged = false;
        };
        el.head.addEventListener('pointerup', end); el.head.addEventListener('pointercancel', end);
        el.head.addEventListener('dblclick', () => { try { localStorage.removeItem(POS_KEY); } catch (e) { /* tudo bem */ } applyPos(); });
    }

    /* ---------- servidor ---------- */
    async function refreshList() {
        if (!sb || !started) return;
        const { data, error } = await sb.rpc('friends_list');
        if (!started) return;
        if (error) { console.warn('Amigos não carregados (rode supabase-amigos.sql):', error.message || error); listError = true; renderList(); return; }
        listError = false;
        friends = (data || []).map(r => ({ ...r, unread: Number(r.unread || 0) }));
        // a conversa aberta já está lida na tela
        if (view === 'chat' && isOpen && !document.hidden) { const f = byId(cur); if (f && f.unread) { f.unread = 0; markRead(cur); } }
        if (view === 'chat' && !byId(cur)) showList();                       // a amizade acabou do outro lado
        renderTabs(); renderList(); renderBadge(); renderHead();
        document.dispatchEvent(new CustomEvent('rimk:friends', { detail: { count: friends.length } }));
    }
    const refreshSoon = () => { clearTimeout(refreshT); refreshT = setTimeout(refreshList, 300); };

    async function addByName(raw) {
        const name = String(raw || '').trim().replace(/^@/, '');
        if (!name || addBusy) return;
        addBusy = true; el['add-btn'].disabled = true; showNote(el['add-msg'], '');
        try {
            const res = await requestFriend(name);
            el['add-in'].value = '';
            showNote(el['add-msg'], res.state === 'accepted' ? T('nowFriends', { name }) : T('sentOk', { name }), 'ok');
        } catch (e) { showNote(el['add-msg'], T(errKey(e)), 'err'); }
        finally { addBusy = false; el['add-btn'].disabled = false; }
    }
    async function requestFriend(name) {
        const { data, error } = await sb.rpc('friend_request', { p_name: name });
        if (error) throw error;
        await refreshList();
        return { state: data };
    }
    async function respond(id, accept) {
        const { error } = await sb.rpc('friend_respond', { p_id: Number(id), p_accept: !!accept });
        if (error) { showNote(el['add-msg'], T(errKey(error)), 'err'); return; }
        await refreshList();
    }
    async function removeFriend(uid) {
        const { error } = await sb.rpc('friend_remove', { p_user: uid });
        if (error) { showNote(el['add-msg'], T(errKey(error)), 'err'); return false; }
        msgs.delete(uid);
        await refreshList();
        return true;
    }

    async function loadHistory(id) {
        const slot = msgs.get(id) || { list: [], more: false, loaded: false };
        msgs.set(id, slot);
        const { data, error } = await sb.rpc('dm_history', { p_with: id, p_before: null, p_limit: HIST });
        if (error) { slot.loaded = true; showNote(el['send-err'], T(errKey(error)), 'err'); if (cur === id) renderMessages(true); return; }
        const fresh = (data || []).slice().reverse();
        const known = new Set(slot.list.map(m => m.id));
        slot.list = slot.list.concat(fresh.filter(m => !known.has(m.id))).sort((a, b) => a.id - b.id);
        slot.more = (data || []).length >= HIST; slot.loaded = true;
        if (cur === id) renderMessages(true);
    }
    async function loadOlder() {
        const slot = msgs.get(cur); if (!slot || !slot.list.length) return;
        const id = cur;
        const { data, error } = await sb.rpc('dm_history', { p_with: id, p_before: slot.list[0].id, p_limit: HIST });
        if (error || !started) return;
        slot.list = (data || []).slice().reverse().concat(slot.list); slot.more = (data || []).length >= HIST;
        if (cur === id) renderMessages('keep');
    }
    // sem Realtime: puxa as mais novas de vez em quando
    async function pullLatest(id) {
        const slot = msgs.get(id); if (!slot || !slot.loaded) return;
        const { data, error } = await sb.rpc('dm_history', { p_with: id, p_before: null, p_limit: 20 });
        if (error || !started) return;
        const known = new Set(slot.list.map(m => m.id)); let added = false;
        (data || []).forEach(m => { if (!known.has(m.id)) { slot.list.push(m); added = true; } });
        if (added) { slot.list.sort((a, b) => a.id - b.id); if (cur === id) { renderMessages(); markRead(id); } }
    }

    function markRead(id) {
        const f = byId(id); if (!f) return;
        if (f.unread) { f.unread = 0; renderList(); renderBadge(); }
        sb.rpc('dm_mark_read', { p_with: id }).then(() => {}, () => {});
    }

    async function sendMessage() {
        const body = el.input.value.trim();
        if (!body || sendBusy || !cur) return;
        sendBusy = true; el.send.disabled = true; showNote(el['send-err'], '');
        const to = cur;
        try {
            const { data, error } = await sb.rpc('dm_send', { p_to: to, p_body: body });
            if (error) throw error;
            const row = Array.isArray(data) ? data[0] : data;
            el.input.value = '';
            if (row) pushMessage(to, row);
            const f = byId(to); if (f && row) { f.last_body = row.body; f.last_at = row.created_at; f.last_mine = true; renderList(); }
        } catch (e) { console.warn(e); showNote(el['send-err'], errKey(e) === 'errGeneric' ? T('errSend') : T(errKey(e)), 'err'); }
        finally { sendBusy = false; el.send.disabled = false; if (isOpen && view === 'chat') el.input.focus(); }
    }
    function pushMessage(id, row) {
        const slot = msgs.get(id); if (!slot) return;
        if (slot.list.some(m => m.id === row.id)) return;
        slot.list.push(row); slot.list.sort((a, b) => a.id - b.id);
        if (cur === id) renderMessages(true);
    }

    async function onIncoming(m) {
        if (!m || m.recipient_id !== me.id) return;
        let f = byId(m.sender_id);
        if (!f) { await refreshList(); f = byId(m.sender_id); if (!f) return; }
        const looking = isOpen && view === 'chat' && cur === f.user_id && !document.hidden;
        pushMessage(f.user_id, m);
        f.last_body = m.body; f.last_at = m.created_at; f.last_mine = false;
        if (looking) { f.unread = 0; markRead(f.user_id); }
        else {
            f.unread = Number(f.unread || 0) + 1;
            if (typeof window.rimkPing === 'function') window.rimkPing();
            if (typeof window.showNotification === 'function') window.showNotification(T('newMsgFrom', { name: f.username }), 'info');
        }
        renderList(); renderBadge();
    }

    /* ---------- cliques ---------- */
    function onListClick(e) {
        const o = e.target.closest('[data-open]');
        if (o) return openChat(o.dataset.open);
        const a = e.target.closest('[data-accept]'); if (a) return respond(a.dataset.accept, true);
        const d = e.target.closest('[data-decline]'); if (d) return respond(d.dataset.decline, false);
        const c = e.target.closest('[data-cancel]'); if (c) return removeFriend(c.dataset.cancel);
    }
    async function onConfirmClick(e) {
        const b = e.target.closest('[data-rm]'); if (!b) return;
        if (b.dataset.rm === 'no') { confirmingRemove = false; renderConfirm(); return; }
        const id = cur; confirmingRemove = false; renderConfirm();
        if (await removeFriend(id)) { showList(); if (typeof window.showNotification === 'function') window.showNotification(T('unfriended'), 'info'); }
    }

    /* ---------- tempo real, presença e consulta periódica ---------- */
    function subscribe() {
        msgChan = sb.channel('rimk-friends-' + me.id)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: 'recipient_id=eq.' + me.id }, (p) => onIncoming(p.new))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: 'addressee=eq.' + me.id }, refreshSoon)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: 'requester=eq.' + me.id }, refreshSoon)
            .subscribe((s) => { rtOk = s === 'SUBSCRIBED'; });
        presChan = sb.channel('rimk:online', { config: { presence: { key: me.id } } });
        presChan.on('presence', { event: 'sync' }, () => {
            online = new Set(Object.keys(presChan.presenceState() || {}));
            renderList(); renderHead();
        }).subscribe((s) => { if (s === 'SUBSCRIBED') presChan.track({ t: Date.now() }).catch(() => {}); });
        // rede de segurança: se o Realtime não estiver ligado nas tabelas, a consulta cobre (a cada ~6s; com Realtime, a cada ~24s)
        pollT = setInterval(() => {
            if (document.hidden) return;
            tick++;
            if (rtOk && tick % 4) return;
            refreshList();
            if (view === 'chat' && cur && !rtOk) pullLatest(cur);
        }, 6000);
        document.addEventListener('visibilitychange', onVisible);
    }
    function onVisible() { if (!document.hidden && started) { refreshList(); if (view === 'chat' && cur) { pullLatest(cur); markRead(cur); } } }

    /* ---------- ciclo de vida (login / logout) ---------- */
    async function start() {
        const S = window.RimkSession;
        if (!S || !S.sb || !S.uid || started) return;
        sb = S.sb; me = { id: S.uid, name: S.name }; started = true; listError = false;
        build(); root.hidden = false; el.fab.hidden = false; showList(); renderBadge();
        subscribe();
        await refreshList();
        let wasOpen = false; try { wasOpen = sessionStorage.getItem(OPEN_KEY) === '1'; } catch (e) { /* tudo bem */ }
        if (wasOpen) open();
    }
    function stop() {
        if (!started) return;
        started = false; clearInterval(pollT); clearTimeout(refreshT); document.removeEventListener('visibilitychange', onVisible);
        try { if (msgChan) sb.removeChannel(msgChan); if (presChan) sb.removeChannel(presChan); } catch (e) { /* tudo bem */ }
        msgChan = presChan = null; rtOk = false; friends = []; msgs = new Map(); online = new Set(); cur = null; view = 'list'; tab = 'friends'; confirmingRemove = false;
        if (root) { close(); root.hidden = true; el.fab.hidden = true; el['add-in'].value = ''; el.input.value = ''; showNote(el['add-msg'], ''); }
        sb = null; me = null;
    }

    /* ---------- usado pelo card do perfil (profile.js) ---------- */
    function stateFor(name) {
        const key = String(name || '').trim().toLowerCase();
        const f = friends.find(x => String(x.username).toLowerCase() === key);
        return f ? f.kind : 'none';                       // 'friend' | 'incoming' | 'outgoing' | 'none'
    }
    async function cardAction(name, state) {
        if (!started) return;
        const key = String(name || '').trim().toLowerCase();
        const f = friends.find(x => String(x.username).toLowerCase() === key);
        if (state === 'none') { try { await requestFriend(String(name).trim()); } catch (e) { if (typeof window.showNotification === 'function') window.showNotification(T(errKey(e)), 'error'); } }
        else if (state === 'incoming' && f) await respond(f.friendship_id, true);
        else if (state === 'friend' && f) { openChat(f.user_id); }
    }

    window.RimkFriends = {
        ready: () => started, stateFor, cardAction, open, close,
        label: (state) => ({ none: T('cardAdd'), outgoing: T('cardSent'), incoming: T('cardAccept'), friend: T('cardChat') }[state] || '')
    };

    document.addEventListener('rimk:login', start);
    document.addEventListener('rimk:logout', stop);
    document.addEventListener('rimk:lang', () => { if (started) { paintStatic(); renderBadge(); } });
    if (window.RimkSession && window.RimkSession.uid) start();
})();
