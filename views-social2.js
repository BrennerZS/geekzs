/* GeekZS lote 3: amigos, servidores da comunidade e sugestões com votos. Tudo vem de /api/friends, /api/servers e /api/feedback. */
(() => {
'use strict';
const { h, api, errBox, loading, needLogin, ago } = GZ.ui;
const { toast } = GZ;
const me = () => GZ.state.me();
const head = (t, p) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, 'GeekZS'), h('h1', null, t), p && h('p', null, p));
const hhmm = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const hue = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x % 360; };
const avatar = (name) => h('span', { class: 'av', style: { '--h': hue(name) }, 'aria-hidden': 'true' }, (name || '?').slice(0, 1).toUpperCase());
const ROLE = { dono: 'dono', vice: 'vice', admin: 'admin', mod: 'mod' };
const roleChip = (r) => (r && ROLE[r]) ? h('span', { class: 'badge pk' }, ROLE[r]) : null;
function every(ms, fn) {
  let t = 0, stop = false, run = false;
  const tick = async () => { if (stop) return; if (!document.hidden && !run) { run = true; try { await fn(); } catch (e) { /* tenta de novo */ } run = false; } t = setTimeout(tick, ms); };
  const vis = () => { if (!document.hidden && !stop) { clearTimeout(t); tick(); } }; document.addEventListener('visibilitychange', vis); t = setTimeout(tick, ms);
  return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
}
const act = (fn, ok) => async (e) => { const b = e && e.currentTarget; if (b) b.disabled = true; try { const r = await fn(); if (ok) toast(ok); return r; } catch (er) { toast(er.message); } finally { if (b) b.disabled = false; } };
const dot = (on) => h('span', { class: 's2-dot' + (on ? ' on' : ''), role: 'img', 'aria-label': on ? 'online' : 'offline' });
const put = (el, ...k) => el.replaceChildren(...k.flat(Infinity).filter((x) => x != null && x !== false));
const post = (p, body) => api(p, { method: 'POST', body: body || {} });

/* ---------- Amigos ---------- */
GZ.views.amigos = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Amigos', 'Adicione pessoas e veja quem está online.'), needLogin('Entre para ter amigos no GeekZS.')); return; }
  const out = h('div', { class: 'vgap' });
  const nameIn = h('input', { class: 'inp', maxlength: '24', placeholder: 'Nome exato da conta', autocomplete: 'off', 'aria-label': 'Nome da conta para adicionar' });
  const form = h('form', { class: 's2-row', novalidate: true, onsubmit: async (e) => { e.preventDefault(); const n = nameIn.value.trim(); if (!n) return toast('Digite o nome da conta.'); try { const r = await post('/api/friends/request', { name: n }); toast(r.autoAccepted ? 'Vocês já tinham pedido um ao outro: agora são amigos.' : 'Pedido enviado.'); nameIn.value = ''; draw(); } catch (er) { toast(er.message); } } }, nameIn, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar pedido'));
  wrap.replaceChildren(head('Amigos', 'Peça amizade pelo nome da conta. Conversa pelo chat privado, que já existe.'), h('div', { class: 'gcard vgap' }, h('label', { class: 'eyebrow' }, 'Adicionar amigo'), form), out);
  const row = (f, btns) => h('li', { class: 's2-item' }, avatar(f.user.name), h('span', { class: 's2-grow' }, dot(f.user.online), ' ', h('b', null, f.user.name), ' ', roleChip(f.user.role === 'owner' ? 'dono' : f.user.role === 'user' ? '' : f.user.role), ' ', h('small', { class: 'muted' }, f.status === 'aceito' ? (f.user.online ? 'online agora' : 'offline') : '')), h('span', { class: 's2-btns' }, btns));
  async function draw() {
    const r = await api('/api/friends'); if (!alive() || !document.body.contains(out)) return;
    const sec = (t, l, empty) => h('div', { class: 'gcard vgap' }, h('h2', { class: 's2-h' }, t), l.length ? h('ul', { class: 'plain s2-list' }, l) : h('p', { class: 'muted' }, empty));
    const rm = (f, label) => h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { await post('/api/friends/' + f.id + '/remove'); draw(); }) }, label);
    put(out,
      r.incoming.length ? sec('Pedidos recebidos (' + r.incoming.length + ')', r.incoming.map((f) => row(f, [h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: act(async () => { await post('/api/friends/' + f.id + '/accept'); draw(); }, 'Amizade aceita.') }, 'Aceitar'), rm(f, 'Recusar')])), '') : null,
      sec('Seus amigos (' + r.friends.length + '/' + r.max + ')', r.friends.map((f) => row(f, [h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { const c = await post('/api/dm/start', { userId: f.user.id }); location.hash = '#/mensagens/' + c.chat.id; }) }, 'Mensagem'), rm(f, 'Remover')])), 'Você ainda não tem amigos. Envie um pedido acima.'),
      r.outgoing.length ? sec('Pedidos enviados', r.outgoing.map((f) => row(f, [rm(f, 'Cancelar')])), '') : null);
  }
  await draw(); return { unmount: every(8000, draw) };
};

/* ---------- Servidores ---------- */
GZ.views.servidores = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Servidores', 'Comunidades dentro do GeekZS.'), needLogin('Entre para ver e criar servidores.')); return; }
  if (rest && rest[0]) return serverView(el, rest, alive);
  const out = h('div', { class: 'vgap' });
  const nm = h('input', { class: 'inp', maxlength: '32', placeholder: 'Nome do servidor', 'aria-label': 'Nome do servidor' }), ds = h('input', { class: 'inp', maxlength: '200', placeholder: 'Descrição curta (opcional)', 'aria-label': 'Descrição' });
  const pub = h('input', { type: 'checkbox', checked: true, id: 's2pub' });
  const create = h('form', { class: 'gcard vgap', novalidate: true, onsubmit: async (e) => { e.preventDefault(); try { const r = await post('/api/servers', { name: nm.value, desc: ds.value, public: pub.checked }); location.hash = '#/servidores/' + r.server.id; } catch (er) { toast(er.message); } } }, h('h2', { class: 's2-h' }, 'Criar servidor'), nm, ds, h('label', { class: 's2-chk' }, pub, ' Público (aparece na lista; senão só entra com código)'), h('button', { class: 'btn btn-primary', type: 'submit' }, 'Criar (até 3 por conta)'));
  const code = h('input', { class: 'inp', maxlength: '12', placeholder: 'Código de convite', 'aria-label': 'Código de convite' });
  const join = h('form', { class: 'gcard vgap', novalidate: true, onsubmit: async (e) => { e.preventDefault(); try { const r = await post('/api/servers/join', { code: code.value }); location.hash = '#/servidores/' + r.server.id; } catch (er) { toast(er.message); } } }, h('h2', { class: 's2-h' }, 'Entrar com código'), h('div', { class: 's2-row' }, code, h('button', { class: 'btn btn-secondary', type: 'submit' }, 'Entrar')));
  wrap.replaceChildren(head('Servidores', 'O servidor OBJECTIVE é oficial e todo mundo já está nele. Crie o seu ou entre em outros.'), out, h('div', { class: 'grid2' }, create, join));
  const card = (s) => h('a', { class: 'gcard s2-srv', href: '#/servidores/' + s.id }, h('span', { class: 's2-srv-ic', style: { '--h': hue(s.name) }, 'aria-hidden': 'true' }, s.name.slice(0, 1).toUpperCase()), h('span', { class: 's2-grow' }, h('b', null, s.name), s.system ? h('span', { class: 'badge pk' }, 'oficial') : null, h('small', { class: 'muted s2-block' }, s.desc || 'Sem descrição.'), h('small', { class: 'muted s2-block' }, s.members + ' membro' + (s.members === 1 ? '' : 's') + (s.joined && s.myRole && s.myRole !== 'membro' ? ' · você é ' + s.myRole : ''))));
  const joinBtn = (s) => h('div', { class: 'gcard s2-srv' }, h('span', { class: 's2-srv-ic', style: { '--h': hue(s.name) }, 'aria-hidden': 'true' }, s.name.slice(0, 1).toUpperCase()), h('span', { class: 's2-grow' }, h('b', null, s.name), h('small', { class: 'muted s2-block' }, s.desc || 'Sem descrição.'), h('small', { class: 'muted s2-block' }, s.members + (s.members === 1 ? ' membro' : ' membros') + ' · de ' + s.ownerName)), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { const r = await post('/api/servers/join', { id: s.id }); location.hash = '#/servidores/' + r.server.id; }) }, 'Entrar'));
  async function draw() { const r = await api('/api/servers'); if (!alive() || !document.body.contains(out)) return; put(out, h('h2', { class: 's2-h' }, 'Seus servidores'), h('div', { class: 's2-grid' }, r.mine.map(card)), r.open.length ? h('h2', { class: 's2-h' }, 'Servidores abertos') : h('p', { class: 'muted' }, 'Nenhum servidor aberto de outras pessoas por enquanto.'), h('div', { class: 's2-grid' }, r.open.map(joinBtn))); }
  await draw(); return { unmount: every(15000, draw) };
};

async function serverView(el, rest, alive) {
  const wrap = el.firstChild, id = rest[0];
  let info; try { info = await api('/api/servers/' + id); } catch (e) { put(wrap, head('Servidor', e.status === 403 ? 'Você ainda não faz parte deste servidor.' : ''), e.status === 403 ? h('div', { class: 'gcard vgap' }, h('p', null, 'Servidores públicos aceitam entrada direta. Os privados exigem código de convite.'), h('div', { class: 's2-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: act(async () => { await post('/api/servers/join', { id }); location.reload(); }) }, 'Entrar neste servidor'), h('a', { class: 'btn btn-secondary', href: '#/servidores' }, 'Ver todos'))) : errBox(e), e.status === 403 ? null : h('a', { class: 'btn btn-secondary', href: '#/servidores' }, 'Voltar')); return; } if (!alive()) return;
  let ch = info.server.channels.some((c) => c.id === rest[1]) ? rest[1] : (info.server.channels.find((c) => c.id === 'geral') || info.server.channels[0]).id, seq = 0, stopMsgs = () => {}, canWrite = true;
  const list = h('div', { class: 'lv-msgs s2-msgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensagens do canal' }), note = h('p', { class: 'muted lv-note', role: 'status' });
  const input = h('input', { class: 'lv-in', maxlength: '500', placeholder: 'Escreva no canal…', autocomplete: 'off', 'aria-label': 'Mensagem' });
  const form = h('form', { class: 'lv-form', novalidate: true, onsubmit: async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; try { const r = await post('/api/servers/' + id + '/' + ch + '/send', { text: t }); input.value = ''; add(r.msg); seq = Math.max(seq, r.msg.seq); list.scrollTop = list.scrollHeight; } catch (er) { toast(er.message); } } }, input, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar'));
  const chBar = h('div', { class: 'lv-rooms', role: 'tablist', 'aria-label': 'Canais' }), memb = h('ul', { class: 'plain s2-list' });
  const add = (m) => { if (list.querySelector('[data-id="' + m.id + '"]')) return; const del = info.canModerate ? h('button', { class: 's2-x', type: 'button', 'aria-label': 'Apagar mensagem de ' + m.name, onclick: act(async () => { await post('/api/servers/' + id + '/' + ch + '/delete/' + m.id); }) }, '×') : null; list.append(h('div', { class: 's2-msg', 'data-id': m.id }, avatar(m.name), h('div', { class: 's2-mb' }, h('div', null, h('b', null, m.name), ' ', roleChip(m.role === 'Dono' ? 'dono' : m.role), ' ', h('time', { class: 'muted' }, hhmm(m.ts))), h('p', null, m.text)), del)); };
  const paintCh = () => chBar.replaceChildren(...info.server.channels.map((c) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(c.id === ch), onclick: () => { ch = c.id; seq = 0; list.replaceChildren(); paintCh(); stopMsgs(); poll(); history.replaceState(null, '', '#/servidores/' + id + '/' + ch); } }, '# ' + c.name)));
  async function poll() {
    const r = await api('/api/servers/' + id + '/' + ch + '/messages?after=' + seq); if (!alive() || !document.body.contains(list)) return;
    const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 90;
    (r.removed || []).forEach((rid) => list.querySelector('[data-id="' + rid + '"]')?.remove());
    r.msgs.forEach((m) => { if (m.del) list.querySelector('[data-id="' + m.id + '"]')?.remove(); else add(m); seq = Math.max(seq, m.seq); }); if (r.msgs.length && stick) list.scrollTop = list.scrollHeight;
    canWrite = r.canWrite; input.disabled = !canWrite || !!r.mutedUntil; note.textContent = r.mutedUntil ? 'Você está silenciado até ' + hhmm(r.mutedUntil) + '.' : !canWrite ? 'Só a moderação escreve neste canal.' : (list.children.length ? '' : 'Nenhuma mensagem ainda. Seja a primeira pessoa.');
  }
  async function members() { const r = await api('/api/servers/' + id); if (!alive()) return; info = r; memb.replaceChildren(...r.members.map((m) => h('li', { class: 's2-item' }, dot(m.online), h('span', { class: 's2-grow' }, h('b', null, m.name), ' ', roleChip(m.role)), r.canManage && !r.server.system && m.role !== 'dono' ? h('span', { class: 's2-btns' }, h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { await post('/api/servers/' + id + '/member/' + m.id, { action: 'role', role: m.role === 'mod' ? 'membro' : 'mod' }); members(); }) }, m.role === 'mod' ? 'Tirar mod' : 'Tornar mod'), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { if (!confirm('Expulsar e banir ' + m.name + '?')) return; await post('/api/servers/' + id + '/member/' + m.id, { action: 'kick', ban: true }); members(); }) }, 'Expulsar')) : null))); }
  const s = info.server;
  const tools = h('div', { class: 's2-btns' }, s.code ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(s.code); toast('Código copiado: ' + s.code); } catch (e) { toast('Código: ' + s.code); } } }, 'Copiar convite') : null,
    !s.system ? (info.canManage && s.ownerName === me().name ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { if (!confirm('Apagar o servidor e todas as mensagens?')) return; await post('/api/servers/' + id + '/delete'); location.hash = '#/servidores'; }) }, 'Apagar servidor') : h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { await post('/api/servers/' + id + '/leave'); location.hash = '#/servidores'; }) }, 'Sair')) : null);
  put(wrap, h('div', { class: 'vhead' }, h('a', { class: 'eyebrow', href: '#/servidores' }, '← Servidores'), h('h1', null, s.name, s.system ? h('span', { class: 'badge pk s2-off' }, 'oficial') : null), h('p', null, s.desc || ''), tools),
    h('div', { class: 's2-layout' }, h('section', { class: 'gcard s2-chat', 'aria-label': 'Canal' }, chBar, list, note, form), h('aside', { class: 'gcard vgap', 'aria-label': 'Membros' }, h('h2', { class: 's2-h' }, s.system ? 'Online agora' : 'Membros (' + s.members + ')'), info.membersNote ? h('small', { class: 'muted' }, info.membersNote) : null, memb)));
  paintCh(); await poll(); await members(); list.scrollTop = list.scrollHeight;
  const a = every(3000, poll), b = every(20000, members); return { unmount: () => { a(); b(); } };
}

/* ---------- Sugestões ---------- */
const KIND = { sugestao: 'Sugestão', bug: 'Problema', elogio: 'Elogio' };
const STATUS = { aberta: 'Aberta', analise: 'Em análise', planejada: 'Planejada', feita: 'Feita', recusada: 'Recusada' };
GZ.views.sugestoes = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Sugestões', 'Diga o que melhorar no GeekZS e vote no que importa.'), needLogin('Entre para sugerir e votar.')); return; }
  let st = '', kind = '', sort = 'votos', open = null, canManage = false;
  const list = h('div', { class: 'vgap' }), chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtro por status' });
  const ti = h('input', { class: 'inp', maxlength: '80', placeholder: 'Título curto', 'aria-label': 'Título' }), bd = h('textarea', { class: 'inp', rows: '3', maxlength: '800', placeholder: 'Explique a ideia ou o problema (mín. 10 caracteres)', 'aria-label': 'Descrição' });
  const kd = h('select', { class: 'inp', 'aria-label': 'Tipo', style: { width: 'auto' } }, Object.entries(KIND).map(([k, v]) => h('option', { value: k }, v)));
  const form = h('form', { class: 'gcard vgap', novalidate: true, onsubmit: async (e) => { e.preventDefault(); try { await post('/api/feedback', { kind: kd.value, title: ti.value, body: bd.value }); ti.value = ''; bd.value = ''; toast('Enviado. Ela já aparece na lista e já tem o seu voto.'); draw(); } catch (er) { toast(er.message); } } }, h('h2', { class: 's2-h' }, 'Nova sugestão'), h('div', { class: 's2-row' }, kd, ti), bd, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar'));
  const sortSel = h('select', { class: 'inp', 'aria-label': 'Ordenar', style: { width: 'auto' }, onchange: (e) => { sort = e.target.value; draw(); } }, h('option', { value: 'votos' }, 'Mais votadas'), h('option', { value: 'novas' }, 'Mais novas'));
  const kindSel = h('select', { class: 'inp', 'aria-label': 'Tipo', style: { width: 'auto' }, onchange: (e) => { kind = e.target.value; draw(); } }, h('option', { value: '' }, 'Todos os tipos'), Object.entries(KIND).map(([k, v]) => h('option', { value: k }, v)));
  const rate = h('section', { class: 'gcard vgap', 'aria-label': 'Avaliação do GeekZS' });
  let pick = 0;
  async function drawRate() {
    const r = await api('/api/ratings'); if (!alive() || !document.body.contains(rate)) return; if (!pick) pick = r.mine ? r.mine.stars : 0;
    const ti = h('input', { class: 'inp', maxlength: '300', placeholder: 'Comentário (opcional)', 'aria-label': 'Comentário da avaliação', value: r.mine ? r.mine.text : '' });
    const stars = h('div', { class: 's2-stars', role: 'radiogroup', 'aria-label': 'Nota de 1 a 5' }, [1, 2, 3, 4, 5].map((n) => h('button', { class: 's2-star' + (n <= pick ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(n === pick), 'aria-label': n + (n === 1 ? ' estrela' : ' estrelas'), onclick: () => { pick = n; drawRate(); } }, '★')));
    const sum = r.count ? h('p', null, h('b', { class: 's2-avg' }, String(r.avg).replace('.', ',')), ' de 5 · ' + r.count + (r.count === 1 ? ' avaliação' : ' avaliações')) : h('p', { class: 'muted' }, 'Ainda não há avaliações. Seja a primeira pessoa.');
    put(rate, h('h2', { class: 's2-h' }, 'Avalie o GeekZS'), sum, stars,
      h('form', { class: 's2-row', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (!pick) return toast('Escolha de 1 a 5 estrelas.'); try { await post('/api/ratings', { stars: pick, text: ti.value }); toast(r.mine ? 'Avaliação atualizada.' : 'Obrigado pela avaliação!'); drawRate(); } catch (er) { toast(er.message); } } }, ti, h('button', { class: 'btn btn-primary', type: 'submit' }, r.mine ? 'Atualizar' : 'Enviar avaliação')),
      r.recent.length ? h('ul', { class: 'plain s2-list' }, r.recent.map((x) => h('li', { class: 's2-thread' }, h('p', null, h('b', null, x.name), ' · ', h('span', { class: 's2-ratestars', 'aria-label': x.stars + ' de 5' }, '★'.repeat(x.stars)), ': ', x.text)))) : null);
  }
  wrap.replaceChildren(head('Sugestões e avaliação', 'Avalie o site, mande ideias e vote no que você quer ver primeiro. A equipe responde e muda o status. Sugestão implementada rende 50 GC para quem escreveu.'), rate, form, h('div', { class: 's2-row s2-filters' }, chips, kindSel, sortSel), list);
  const card = (f) => {
    const isOpen = open === f.id; const box = h('article', { class: 'gcard s2-fb' + (isOpen ? ' open' : '') });
    const vote = h('button', { class: 's2-vote', type: 'button', 'aria-pressed': String(f.voted), 'aria-label': (f.voted ? 'Remover voto de ' : 'Votar em ') + f.title + ', ' + f.votes + ' votos', onclick: act(async () => { await post('/api/feedback/' + f.id + '/vote'); draw(); }) }, h('span', { 'aria-hidden': 'true' }, '▲'), h('b', null, String(f.votes)));
    const body = h('div', { class: 's2-grow' }, h('div', { class: 's2-tags' }, h('span', { class: 'badge' }, KIND[f.kind]), h('span', { class: 'badge s2-st-' + f.status }, STATUS[f.status])), h('button', { class: 's2-title', type: 'button', 'aria-expanded': String(isOpen), onclick: () => { open = isOpen ? null : f.id; draw(); } }, f.title), isOpen ? null : h('p', { class: 'muted s2-sm' }, f.body), f.answer ? h('p', { class: 's2-ans' }, h('b', null, 'Equipe (' + f.answerBy + '): '), f.answer) : null, h('small', { class: 'muted' }, 'por ' + f.author + ' · ' + ago(f.ts) + ' · ' + f.comments + ' comentário' + (f.comments === 1 ? '' : 's')));
    box.append(vote, body); if (isOpen) { const slot = h('div', { class: 's2-detail' }, loading()); body.append(slot); detail(f, slot); } return box;
  };
  async function detail(f, slot) {
    try {
      const r = (await api('/api/feedback/' + f.id)).item; if (!document.body.contains(slot)) return; const ci = h('input', { class: 'inp', maxlength: '400', placeholder: 'Comentar…', 'aria-label': 'Comentário' });
      const sel = canManage ? h('select', { class: 'inp', 'aria-label': 'Status', style: { width: 'auto' } }, Object.entries(STATUS).map(([k, v]) => h('option', { value: k, selected: k === r.status }, v))) : null, ans = canManage ? h('input', { class: 'inp', maxlength: '400', placeholder: 'Resposta oficial (opcional)', 'aria-label': 'Resposta oficial', value: r.answer }) : null;
      put(slot, h('p', null, r.body), h('div', { class: 's2-thread' }, r.thread.length ? r.thread.map((c) => h('p', null, h('b', null, c.name), c.role ? ' (' + c.role + ')' : '', ': ', c.text)) : h('small', { class: 'muted' }, 'Sem comentários.')),
        h('form', { class: 's2-row', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (!ci.value.trim()) return; try { await post('/api/feedback/' + f.id + '/comment', { text: ci.value }); draw(); } catch (er) { toast(er.message); } } }, ci, h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Comentar')),
        canManage ? h('div', { class: 's2-row' }, sel, ans, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: act(async () => { await post('/api/feedback/' + f.id + '/status', { status: sel.value, answer: ans.value }); draw(); }, 'Status atualizado.') }, 'Salvar')) : null,
        (r.mine || canManage) ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(async () => { if (!confirm('Apagar esta sugestão?')) return; await post('/api/feedback/' + f.id + '/delete'); open = null; draw(); }) }, 'Apagar') : null);
    } catch (e) { slot.replaceChildren(errBox(e)); }
  }
  async function draw() {
    const r = await api('/api/feedback?sort=' + sort + (st ? '&status=' + st : '') + (kind ? '&kind=' + kind : '')); if (!alive() || !document.body.contains(list)) return; canManage = r.canManage;
    chips.replaceChildren(...[['', 'Todas (' + r.total + ')'], ...Object.entries(STATUS).map(([k, v]) => [k, v + ' (' + (r.count[k] || 0) + ')'])].map(([k, t]) => h('button', { class: 'chip' + (st === k ? ' on' : ''), type: 'button', 'aria-pressed': String(st === k), onclick: () => { st = k; draw(); } }, t)));
    list.replaceChildren(...(r.items.length ? r.items.map(card) : [h('div', { class: 'gcard' }, h('p', { class: 'muted' }, st || kind ? 'Nada com esses filtros.' : 'Nenhuma sugestão ainda. Escreva a primeira acima.'))]));
  }
  await Promise.all([draw(), drawRate()]); return { unmount: every(20000, () => { if (!open && !document.activeElement?.closest('form')) return draw(); }) };
};
})();
