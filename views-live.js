/* GeekZS: sala ao vivo para todos e chat privado. Atualiza por consulta curta enquanto a aba está visível. */
(() => {
'use strict';
const { h, api, errBox, loading, needLogin, ago } = GZ.ui;
const { toast } = GZ;
const me = () => GZ.state.me();
const head = (t, p) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, 'GeekZS'), h('h1', null, t), p && h('p', null, p));
const hhmm = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const day = (ts) => { const d = new Date(ts), t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1); return d.toDateString() === t.toDateString() ? 'Hoje' : d.toDateString() === y.toDateString() ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }); };
const hue = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x % 360; };
const avatar = (name, cls) => h('span', { class: 'av ' + (cls || ''), style: { '--h': hue(name) }, 'aria-hidden': 'true' }, (name || '?').slice(0, 1).toUpperCase());
const SVG = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const sendIc = SVG('<path d="M4 12l16-8-6 16-3-7z"/>');

/* repete uma função enquanto a aba está visível; devolve stop() */
function every(ms, fn) {
  let t = 0, stop = false, run = false;
  const tick = async () => { if (stop) return; if (!document.hidden && !run) { run = true; try { await fn(); } catch (e) { /* próxima tentativa */ } run = false; } t = setTimeout(tick, ms); };
  const vis = () => { if (!document.hidden && !stop) { clearTimeout(t); tick(); } }; document.addEventListener('visibilitychange', vis); t = setTimeout(tick, ms);
  return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
}
const slide = (el) => { if (!GZ.isReduced() && el.animate) el.animate([{ opacity: 0, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' }); };

/* ---------- Sala ao vivo ---------- */
GZ.views['ao-vivo'] = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Ao vivo', 'Sala aberta para todo mundo, em tempo real.'), needLogin('Entre para falar na sala ao vivo.')); return; }
  let rooms; try { rooms = await api('/api/live/rooms'); } catch (e) { wrap.replaceChildren(head('Ao vivo'), errBox(e)); return; } if (!alive()) return;
  let cur = (rest && rest[0]) && rooms.rooms.some((r) => r.id === rest[0]) ? rest[0] : 'geral', seq = 0, canWrite = true, muted = 0, staff = rooms.canStaff, lastDay = '', stop = () => {};
  const list = h('div', { class: 'lv-msgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensagens da sala' }), roomsEl = h('div', { class: 'lv-rooms', role: 'tablist', 'aria-label': 'Salas' }), onEl = h('div', { class: 'lv-on' }), onN = h('span', { class: 'lv-count' });
  const input = h('input', { class: 'lv-in', maxlength: '500', placeholder: 'Escreva para a sala…', autocomplete: 'off', 'aria-label': 'Mensagem para a sala' }), btn = h('button', { class: 'btn btn-primary', type: 'submit', 'aria-label': 'Enviar', html: sendIc });
  const note = h('p', { class: 'muted lv-note', role: 'status' }), more = h('button', { type: 'button', class: 'lv-more', hidden: true, onclick: () => { list.scrollTop = list.scrollHeight; more.hidden = true; } }, 'Novas mensagens ↓');
  const form = h('form', { class: 'lv-form', novalidate: true }, input, btn);
  const nearEnd = () => list.scrollHeight - list.scrollTop - list.clientHeight < 90;
  const menu = (m) => {
    const ac = h('div', { class: 'lv-act' });
    if (m.uid !== me().id) {
      ac.append(h('button', { type: 'button', onclick: async () => { try { const r = await api('/api/dm/start', { method: 'POST', body: { userId: m.uid } }); location.hash = '#/mensagens/' + r.chat.id; } catch (e) { toast(e.message); } } }, 'Mensagem privada'));
      ac.append(h('button', { type: 'button', onclick: async () => { const why = prompt('Por que denunciar esta mensagem?'); if (!why) return; try { await api('/api/live/' + cur + '/report/' + m.id, { method: 'POST', body: { reason: why } }); toast('Denúncia enviada à moderação.'); } catch (e) { toast(e.message); } } }, 'Denunciar'));
    }
    if (staff) {
      ac.append(h('button', { type: 'button', onclick: async () => { try { await api('/api/live/' + cur + '/delete/' + m.id, { method: 'POST', body: {} }); list.querySelector('[data-id="' + m.id + '"]')?.remove(); } catch (e) { toast(e.message); } } }, 'Apagar'));
      if (m.uid !== me().id) ac.append(h('button', { type: 'button', onclick: async () => { try { await api('/api/live/mute', { method: 'POST', body: { userId: m.uid, minutes: 10 } }); toast(m.name + ' silenciado por 10 min.'); } catch (e) { toast(e.message); } } }, 'Silenciar 10 min'));
    }
    return ac;
  };
  function add(m, animate) {
    if (m.del || list.querySelector('[data-id="' + m.id + '"]')) return;
    const d = day(m.ts); if (d !== lastDay) { lastDay = d; list.append(h('div', { class: 'lv-day' }, d)); }
    const row = h('article', { class: 'lv-msg' + (m.uid === me().id ? ' mine' : '') + (m.role ? ' staff' : ''), 'data-id': m.id },
      avatar(m.name), h('div', { class: 'lv-body' }, h('div', { class: 'lv-meta' }, h('b', null, m.name), m.role && h('span', { class: 'lv-badge' }, m.role), h('time', null, hhmm(m.ts))), h('p', null, m.text), menu(m)));
    list.append(row); if (animate) slide(row);
  }
  async function poll(first) {
    const r = await api('/api/live/' + cur + '/messages?after=' + seq); if (!alive()) return;
    const was = nearEnd(); r.removed.forEach((id) => list.querySelector('[data-id="' + id + '"]')?.remove());
    if (first) { list.replaceChildren(); lastDay = ''; }
    r.msgs.forEach((m) => add(m, !first)); if (r.msgs.length) seq = Math.max(seq, ...r.msgs.map((m) => m.seq)); else if (first) seq = r.seq;
    if (first || was) list.scrollTop = list.scrollHeight; else if (r.msgs.length) more.hidden = false;
    if (first && !r.msgs.some((m) => !m.del)) list.append(h('div', { class: 'lv-empty' }, h('b', null, 'Sala vazia.'), h('span', { class: 'muted' }, 'Seja a primeira pessoa a falar.')));
    else if (r.msgs.length) list.querySelector('.lv-empty')?.remove();
    canWrite = r.canWrite; muted = r.mutedUntil; onN.textContent = r.onlineN + ' online';
    onEl.replaceChildren(...r.online.map((u) => h('button', { type: 'button', class: 'lv-user', title: 'Abrir conversa privada com ' + u.name, disabled: u.id === me().id, onclick: async () => { try { const x = await api('/api/dm/start', { method: 'POST', body: { userId: u.id } }); location.hash = '#/mensagens/' + x.chat.id; } catch (e) { toast(e.message); } } }, avatar(u.name, 'sm'), h('span', null, u.name), h('i', { class: 'dot-on', 'aria-label': 'online' }))));
    input.disabled = btn.disabled = !canWrite || muted > Date.now(); note.textContent = !canWrite ? 'Só a equipe escreve nesta sala.' : muted > Date.now() ? 'Você está silenciado até ' + hhmm(muted) + '.' : '';
    input.placeholder = canWrite ? 'Escreva para a sala…' : 'Sala somente leitura';
  }
  function drawRooms() { roomsEl.replaceChildren(...rooms.rooms.map((r) => h('button', { type: 'button', role: 'tab', class: 'lv-room' + (r.id === cur ? ' on' : ''), 'aria-selected': String(r.id === cur), onclick: () => { if (r.id === cur) return; cur = r.id; seq = 0; history.replaceState(null, '', '#/ao-vivo/' + cur); drawRooms(); poll(true).catch((e) => toast(e.message)); } }, h('b', null, '# ' + r.name), h('small', null, r.desc)))); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; btn.disabled = true;
    try { const r = await api('/api/live/' + cur + '/send', { method: 'POST', body: { text: t } }); add(r.msg, true); seq = Math.max(seq, r.msg.seq); list.scrollTop = list.scrollHeight; list.querySelector('.lv-empty')?.remove(); }
    catch (er) { toast(er.message); input.value = t; } finally { btn.disabled = false; input.focus(); }
  });
  const annBtn = staff && me().role !== 'mod' ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async () => { const t = prompt('Texto do aviso para todos (aparece em #avisos):'); if (!t) return; try { await api('/api/live/announce', { method: 'POST', body: { text: t } }); toast('Aviso publicado em #avisos.'); } catch (e) { toast(e.message); } } }, 'Publicar aviso') : null;
  wrap.replaceChildren(head('Ao vivo', 'Sala aberta para todo mundo. Mensagens chegam sozinhas em poucos segundos.'),
    h('div', { class: 'live-pg' },
      h('aside', { class: 'lv-side' }, h('h2', { class: 'lv-h' }, 'Salas'), roomsEl, h('div', { class: 'lv-h row-between' }, h('h2', { class: 'lv-h', style: { margin: 0 } }, 'Online agora'), onN), onEl, annBtn, h('a', { class: 'btn btn-secondary btn-sm btn-block', href: '#/mensagens' }, 'Minhas mensagens privadas')),
      h('section', { class: 'lv-main', 'aria-label': 'Conversa da sala' }, list, more, note, form)));
  drawRooms(); await poll(true).catch((e) => { list.replaceChildren(errBox(e)); }); if (!alive()) return; input.focus({ preventScroll: true });
  stop = every(2500, () => poll(false));
  return { unmount() { stop(); } };
};

/* ---------- Mensagens privadas ---------- */
GZ.views.mensagens = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Mensagens', 'Conversas privadas entre contas.'), needLogin('Entre para usar mensagens privadas.')); return; }
  let chats = [], cur = rest && rest[0] || '', seq = 0, stops = [], dead = false, curChat = null;
  const listEl = h('div', { class: 'dm-list', role: 'list' }), thread = h('div', { class: 'dm-thread', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensagens' }), top = h('div', { class: 'dm-top' });
  const input = h('textarea', { rows: '1', maxlength: '1000', placeholder: 'Escreva uma mensagem privada…', 'aria-label': 'Mensagem privada' }), sendB = h('button', { class: 'btn btn-primary', type: 'submit', 'aria-label': 'Enviar', html: sendIc });
  const form = h('form', { class: 'lv-form dm-form', novalidate: true }, input, sendB);
  const who = h('input', { type: 'search', class: 'ch-search', placeholder: 'Começar conversa: nome da conta', 'aria-label': 'Buscar conta para conversar', autocomplete: 'off' }), res = h('div', { class: 'dm-res' });
  const side = h('aside', { class: 'ch-side dm-side', id: 'dmSide' }, h('h2', { class: 'lv-h' }, 'Mensagens privadas'), who, res, listEl, h('a', { class: 'btn btn-secondary btn-sm btn-block', href: '#/ao-vivo' }, 'Ir para a sala ao vivo'));
  let t0 = 0; who.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(async () => { const q = who.value.trim(); if (q.length < 2) { res.replaceChildren(); return; } try { const r = await api('/api/users/search?q=' + encodeURIComponent(q)); res.replaceChildren(...(r.users.length ? r.users.map((u) => h('button', { type: 'button', class: 'lv-user', onclick: async () => { try { const x = await api('/api/dm/start', { method: 'POST', body: { userId: u.id } }); who.value = ''; res.replaceChildren(); location.hash = '#/mensagens/' + x.chat.id; } catch (e) { toast(e.message); } } }, avatar(u.name, 'sm'), h('span', null, u.name))) : [h('p', { class: 'muted', style: { fontSize: '13px', padding: '4px 6px' } }, 'Ninguém com esse nome.')])); } catch (e) { toast(e.message); } }, 280); });
  function drawList() {
    listEl.replaceChildren(...(chats.length ? chats.map((c) => h('a', { class: 'dm-item' + (c.id === cur ? ' on' : ''), role: 'listitem', href: '#/mensagens/' + c.id, 'aria-current': c.id === cur ? 'true' : null }, avatar(c.other.name), h('span', { class: 'dm-i-m' }, h('b', null, c.other.name, c.other.online && h('i', { class: 'dot-on', 'aria-label': 'online' })), h('small', null, c.last ? (c.last.mine ? 'Você: ' : '') + c.last.text : 'Sem mensagens')), c.unread ? h('span', { class: 'dm-badge', 'aria-label': c.unread + ' não lidas' }, c.unread > 99 ? '99+' : c.unread) : null)) : [h('p', { class: 'muted', style: { padding: '8px 6px', fontSize: '14px' } }, 'Nenhuma conversa ainda. Busque uma conta acima ou clique em um nome na sala ao vivo.')]));
  }
  async function loadList() { const r = await api('/api/dm'); if (!alive() || dead) return; chats = r.chats; drawList(); const n = chats.reduce((a, c) => a + (c.id === cur ? 0 : c.unread), 0); GZ.setDmBadge && GZ.setDmBadge(n); }
  const bubble = (m) => h('div', { class: 'dm-b' + (m.mine ? ' mine' : ''), 'data-seq': m.seq }, h('span', null, m.text), h('time', null, hhmm(m.ts) + (m.mine ? (m.read ? ' ✓✓' : ' ✓') : '')));
  async function poll(first) {
    if (!cur) return; const r = await api('/api/dm/' + encodeURIComponent(cur) + '?after=' + seq); if (!alive() || dead) return; curChat = r.chat;
    const near = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 90;
    if (first) { thread.replaceChildren(); seq = 0; }
    r.msgs.forEach((m) => { if (thread.querySelector('[data-seq="' + m.seq + '"]')) return; const b = bubble(m); thread.append(b); if (!first) slide(b); seq = Math.max(seq, m.seq); });
    if (r.msgs.length === 0 && first) thread.append(h('div', { class: 'lv-empty' }, h('b', null, 'Comece a conversa.'), h('span', { class: 'muted' }, 'Só você e ' + r.chat.other.name + ' veem estas mensagens. A moderação só lê se alguém denunciar.')));
    else thread.querySelector('.lv-empty')?.remove();
    if (first || near) thread.scrollTop = thread.scrollHeight; drawTop(); input.disabled = sendB.disabled = r.chat.blocked;
  }
  function drawTop() {
    if (!curChat) return; const o = curChat.other;
    top.replaceChildren(avatar(o.name), h('div', { class: 'dm-who' }, h('b', null, o.name), h('small', { class: 'muted' }, curChat.blocked ? (curChat.iBlocked ? 'Você bloqueou esta conta' : 'Conversa indisponível') : o.online ? 'online agora' : 'offline')),
      h('div', { class: 'dm-tools' },
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: async () => { try { const r = await api('/api/dm/' + cur + '/block', { method: 'POST', body: { block: !curChat.iBlocked } }); curChat = r.chat; drawTop(); input.disabled = sendB.disabled = r.chat.blocked; toast(r.chat.iBlocked ? 'Conta bloqueada.' : 'Conta desbloqueada.'); } catch (e) { toast(e.message); } } }, curChat.iBlocked ? 'Desbloquear' : 'Bloquear'),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: async () => { const why = prompt('Conte o motivo da denúncia. As últimas mensagens vão para a moderação.'); if (!why) return; try { await api('/api/dm/' + cur + '/report', { method: 'POST', body: { reason: why } }); toast('Denúncia enviada.'); } catch (e) { toast(e.message); } } }, 'Denunciar')));
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const t = input.value.trim(); if (!t || !cur) return; input.value = ''; input.style.height = '';
    try { const r = await api('/api/dm/' + cur + '/send', { method: 'POST', body: { text: t } }); thread.querySelector('.lv-empty')?.remove(); const b = bubble(r.msg); thread.append(b); slide(b); seq = Math.max(seq, r.msg.seq); thread.scrollTop = thread.scrollHeight; loadList(); }
    catch (er) { toast(er.message); input.value = t; } finally { input.focus(); }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px'; });
  const sideBtn = h('button', { type: 'button', class: 'cbtn side-t', 'aria-expanded': 'false', 'aria-controls': 'dmSide', 'aria-label': 'Mostrar conversas', onclick: () => { const o = side.classList.toggle('open'); sideBtn.setAttribute('aria-expanded', String(o)); }, html: SVG('<path d="M4 7h16M4 12h16M4 17h16"/>') });
  const main = h('section', { class: 'ch-main dm-main', 'aria-label': 'Conversa privada' }, h('div', { class: 'ch-bar' }, sideBtn, top), thread, form);
  wrap.replaceChildren(head('Mensagens', 'Conversas privadas entre contas. Você pode bloquear e denunciar.'), h('div', { class: 'chatpg dm-pg' }, side, main));
  try { await loadList(); } catch (e) { listEl.replaceChildren(errBox(e)); }
  if (cur) { try { await poll(true); } catch (e) { cur = ''; toast(e.message); thread.replaceChildren(h('div', { class: 'lv-empty' }, h('b', null, 'Conversa não encontrada.'))); top.replaceChildren(); } }
  else { side.classList.add('open'); thread.replaceChildren(h('div', { class: 'lv-empty' }, h('b', null, 'Escolha uma conversa.'), h('span', { class: 'muted' }, 'Ou busque uma conta pelo nome para começar.'))); form.hidden = true; top.append(h('b', null, 'Mensagens privadas')); }
  if (cur) input.focus({ preventScroll: true });
  stops.push(every(2200, () => (cur ? poll(false) : null)), every(5000, loadList));
  return { unmount() { dead = true; stops.forEach((s) => s()); } };
};

/* selo de não lidas no menu, só com sessão ativa e aba visível */
(() => {
  GZ.setDmBadge = (n) => { document.querySelectorAll('.dm-nav-badge').forEach((b) => b.remove()); if (!n) return; const t = document.querySelector('#moreBtn'); if (t) { const s = document.createElement('span'); s.className = 'dm-nav-badge'; s.textContent = n > 9 ? '9+' : String(n); s.setAttribute('aria-label', n + ' mensagens privadas não lidas'); t.append(s); } };
  setInterval(async () => { if (document.hidden || !me() || location.hash.startsWith('#/mensagens')) return; try { const r = await api('/api/dm/unread'); GZ.setDmBadge(r.unread); } catch (e) { /* sem sessão */ } }, 20000);
})();
})();
