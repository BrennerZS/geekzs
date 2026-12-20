/* GeekZS: servidores da comunidade. Trilho de servidores, canais, mensagens e membros.
   O OBJECTIVE aparece primeiro e em todas as contas. Mensagens por consulta curta enquanto a aba está visível. */
(() => {
'use strict';
const wait = (f) => { if (window.GZ && GZ.ui && GZ.dollEl) f(); else addEventListener('load', f); };
wait(() => {
const { h, api, ago, errBox, needLogin, loading } = GZ.ui; const { toast } = GZ;
const hhmm = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const day = (ts) => { const d = new Date(ts), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1); return d.toDateString() === t.toDateString() ? 'Hoje' : d.toDateString() === y.toDateString() ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }); };
const ini = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const SVG = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const OBJ = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 16c-3.6-4.6-10-4.6-10 0s6.4 4.6 10 0 10-4.6 10 0-6.4 4.6-10 0z" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
function every(ms, fn) {
  let t = 0, stop = false, run = false;
  const tick = async () => { if (stop) return; if (!document.hidden && !run) { run = true; try { await fn(); } catch (e) { /* próxima */ } run = false; } t = setTimeout(tick, ms); };
  const vis = () => { if (!document.hidden && !stop) { clearTimeout(t); tick(); } }; document.addEventListener('visibilitychange', vis); t = setTimeout(tick, ms);
  return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
}
const confirmBtn = (label, c, cls, fn) => h('button', { class: cls, type: 'button', onclick: (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = c; setTimeout(() => { if (b.isConnected) { b.dataset.c = ''; b.textContent = label; } }, 4000); return; } fn(); } }, label);

GZ.views.servidores = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!GZ.state.me()) { wrap.replaceChildren(h('div', { class: 'vhead' }, h('h1', null, 'Servidores')), needLogin('Entre para ver os servidores. O OBJECTIVE já está na sua conta.')); return; }
  let list; try { list = await api('/api/servers'); } catch (e) { wrap.replaceChildren(errBox(e)); return; } if (!alive()) return;
  const sid = rest[0] || '', cid = rest[1] || '';
  let stopPoll = () => {};
  const rail = h('nav', { class: 'sv-rail', 'aria-label': 'Seus servidores' });
  function drawRail(active) {
    rail.replaceChildren(...list.servers.map((s) => h('a', { class: 'sv-tile' + (s.official ? ' official' : '') + (s.id === active ? ' on' : ''), href: '#/servidores/' + s.id, title: s.name, 'aria-current': s.id === active ? 'page' : null, style: { '--sc': s.color } },
      s.official ? h('span', { class: 'sv-ic', html: OBJ }) : h('span', { class: 'sv-ic' }, ini(s.name)), h('span', { class: 'sr-only' }, s.name + (s.unread ? ', ' + s.unread + ' não lidas' : '')), s.unread ? h('i', { class: 'sv-dot', 'aria-hidden': 'true' }, s.unread > 99 ? '99+' : s.unread) : null)),
      h('a', { class: 'sv-tile add' + (!active ? ' on' : ''), href: '#/servidores', title: 'Descobrir ou criar', 'aria-current': !active ? 'page' : null, html: SVG('<path d="M12 5v14M5 12h14"/>') + '<span class="sr-only">Descobrir ou criar servidor</span>' }));
  }

  /* ---------- sem servidor escolhido: descobrir, criar, entrar com convite ---------- */
  async function home() {
    drawRail('');
    const box = h('div', { class: 'sv-home' }); wrap.replaceChildren(h('div', { class: 'sv-app home' }, rail, box));
    const q = h('input', { class: 'inp', type: 'search', placeholder: 'Procurar servidor público', 'aria-label': 'Procurar servidor público' }), res = h('div', { class: 'sv-cards' });
    const runQ = async () => { try { const r = await api('/api/servers/discover?q=' + encodeURIComponent(q.value)); res.replaceChildren(...(r.servers.length ? r.servers.map((s) => h('div', { class: 'sv-card', style: { '--sc': s.color } }, h('span', { class: 'sv-ic big' }, ini(s.name)), h('div', null, h('b', null, s.name), h('p', { class: 'muted' }, s.desc || 'Sem descrição.'), h('small', { class: 'muted' }, s.members + (s.members === 1 ? ' membro' : ' membros'))), h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => { try { await api('/api/servers/' + s.id + '/join', { method: 'POST' }); location.hash = '#/servidores/' + s.id; } catch (e) { toast(e.message); } } }, 'Entrar'))) : [h('div', { class: 'empty' }, q.value ? 'Nenhum servidor público com esse nome.' : 'Ainda não há servidores públicos além dos seus. Crie o primeiro.')])); } catch (e) { res.replaceChildren(errBox(e)); } };
    let tm; q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(runQ, 300); });
    const name = h('input', { class: 'inp', id: 'svn', maxlength: '40', placeholder: 'Ex.: Clube do Anime' }), desc = h('input', { class: 'inp', id: 'svd', maxlength: '200', placeholder: 'Do que o servidor fala' }), pub = h('input', { type: 'checkbox', checked: true }), note = h('p', { class: 'muted', role: 'status' });
    let color = list.colors[0]; const sw = h('div', { class: 'sv-swatches', role: 'radiogroup', 'aria-label': 'Cor do servidor' }, list.colors.map((c, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': 'Cor ' + (i + 1), style: { background: c }, onclick: (e) => { color = c; [...sw.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } })));
    const create = h('form', { class: 'gcard', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (name.value.trim().length < 3) { note.textContent = 'O nome precisa de 3 letras ou mais.'; name.focus(); return; } try { const r = await api('/api/servers', { method: 'POST', body: { name: name.value, desc: desc.value, public: pub.checked, color } }); location.hash = '#/servidores/' + r.server.id; } catch (er) { note.textContent = er.message; } } },
      h('h2', null, 'Criar servidor'), list.canCreate ? null : h('p', { class: 'errline' }, `Seu plano permite ${list.limit} servidor${list.limit > 1 ? 'es' : ''} e você já tem ${list.owned}.`),
      h('div', { class: 'field' }, h('label', { for: 'svn' }, 'Nome'), name), h('div', { class: 'field' }, h('label', { for: 'svd' }, 'Descrição'), desc), h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Cor'), sw),
      h('label', { class: 'fr-priv' }, pub, h('span', null, 'Aparece em Descobrir (público)')), h('button', { class: 'btn btn-primary', type: 'submit', disabled: !list.canCreate }, 'Criar servidor'), note);
    const code = h('input', { class: 'inp', id: 'svc', placeholder: 'Código do convite' }), cnote = h('p', { class: 'muted', role: 'status' });
    const join = h('form', { class: 'gcard', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (!code.value.trim()) { code.focus(); return; } try { const r = await api('/api/servers/join-code', { method: 'POST', body: { code: code.value } }); location.hash = '#/servidores/' + r.server.id; } catch (er) { cnote.textContent = er.message; } } },
      h('h2', null, 'Tenho um convite'), h('div', { class: 'field' }, h('label', { for: 'svc' }, 'Código'), code), h('button', { class: 'btn btn-secondary', type: 'submit' }, 'Entrar com convite'), cnote);
    box.replaceChildren(h('div', { class: 'vhead' }, h('h1', null, 'Servidores'), h('p', null, 'Lugares da comunidade com canais próprios. O OBJECTIVE, primeiro do trilho, é o servidor oficial e já vem em todas as contas.')),
      h('div', { class: 'sv-home-grid' }, h('section', { class: 'vgap', 'aria-label': 'Descobrir' }, h('h2', { class: 'sv-sec' }, 'Descobrir'), q, res), h('div', { class: 'vgap' }, create, join)));
    await runQ();
  }

  /* ---------- servidor aberto ---------- */
  async function open() {
    let s; try { s = (await api('/api/servers/' + sid)).server; } catch (e) { drawRail(sid); wrap.replaceChildren(h('div', { class: 'sv-app' }, rail, h('div', { class: 'sv-main' }, errBox(e)))); return; } if (!alive()) return;
    const ch = s.channels.find((c) => c.id === cid) || s.channels.find((c) => c.id === 'geral') || s.channels[0];
    if (!cid || ch.id !== cid) history.replaceState(null, '', '#/servidores/' + s.id + '/' + ch.id);
    drawRail(s.id);
    const chans = h('nav', { class: 'sv-chans', 'aria-label': 'Canais de ' + s.name },
      h('div', { class: 'sv-head', style: { '--sc': s.color } }, h('b', null, s.name), s.official ? h('span', { class: 'sv-off' }, 'Oficial') : null, h('small', null, s.members + ' membros')),
      h('ul', null, s.channels.map((c) => h('li', null, h('a', { class: 'sv-ch' + (c.id === ch.id ? ' on' : ''), href: '#/servidores/' + s.id + '/' + c.id, 'aria-current': c.id === ch.id ? 'page' : null }, h('span', { class: 'hash', 'aria-hidden': 'true' }, '#'), c.name, c.write === 'staff' ? h('span', { class: 'sv-lock', title: 'Só a moderação escreve' }, 'aviso') : null)))),
      s.canChannels ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => settings('canais') }, 'Canais') : null,
      s.canModerate && !s.official ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => settings('convites') }, 'Convidar') : (!s.official && s.public ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => settings('convites') }, 'Convidar') : null),
      s.canManage ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => settings('geral') }, 'Configurar') : null,
      !s.official && s.myRole !== 'dono' ? confirmBtn('Sair do servidor', 'Confirmar saída', 'btn btn-secondary btn-sm', async () => { try { await api('/api/servers/' + s.id + '/leave', { method: 'POST' }); location.hash = '#/servidores'; } catch (e) { toast(e.message); } }) : null);
    const msgs = h('div', { class: 'sv-msgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensagens de #' + ch.name });
    const input = h('textarea', { class: 'sv-in', rows: '1', maxlength: '1000', placeholder: 'Mensagem para #' + ch.name, 'aria-label': 'Mensagem para #' + ch.name }), send = h('button', { class: 'btn btn-primary', type: 'submit', 'aria-label': 'Enviar', html: SVG('<path d="M4 12l16-8-6 16-3-7z"/>') });
    const form = h('form', { class: 'sv-form', novalidate: true }, input, send), note = h('p', { class: 'sv-note muted', role: 'status' });
    const membersBtn = h('button', { class: 'btn btn-secondary btn-sm sv-mbtn', type: 'button', 'aria-expanded': 'false' }, 'Membros');
    const members = h('aside', { class: 'sv-members', 'aria-label': 'Membros' });
    const main = h('section', { class: 'sv-main' }, h('header', { class: 'sv-top' }, h('div', null, h('h1', null, h('span', { 'aria-hidden': 'true' }, '# '), ch.name), ch.topic ? h('p', { class: 'muted' }, ch.topic) : null), membersBtn), msgs, form, note);
    const app = h('div', { class: 'sv-app' }, rail, chans, main, members);
    membersBtn.addEventListener('click', () => { const on = !app.classList.contains('show-m'); app.classList.toggle('show-m', on); membersBtn.setAttribute('aria-expanded', String(on)); });
    wrap.replaceChildren(app);

    let seq = 0, lastDay = '', canMod = s.canModerate;
    const nearEnd = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 100;
    function row(m, anim) {
      if (msgs.querySelector('[data-id="' + m.id + '"]')) return;
      const d = day(m.ts); if (d !== lastDay) { lastDay = d; msgs.append(h('div', { class: 'lv-day' }, d)); }
      const mine = m.uid === GZ.state.me().id;
      const acts = h('div', { class: 'sv-acts' },
        mine || canMod ? h('button', { type: 'button', onclick: async () => { try { await api('/api/servers/' + s.id + '/messages/' + m.id + '/delete', { method: 'POST' }); r.remove(); } catch (e) { toast(e.message); } } }, 'Apagar') : null,
        !mine ? h('button', { type: 'button', onclick: async () => { const why = prompt('O que há de errado com esta mensagem?'); if (!why) return; try { await api('/api/servers/' + s.id + '/messages/' + m.id + '/report', { method: 'POST', body: { reason: why } }); toast('Denúncia enviada à equipe.'); } catch (e) { toast(e.message); } } }, 'Denunciar') : null,
        !mine ? h('a', { href: '#/amigos', onclick: async (e) => { e.preventDefault(); try { const r = await api('/api/friends/request', { method: 'POST', body: { userId: m.uid } }); toast(r.note || 'Pedido enviado.'); } catch (er) { toast(er.message); } } }, 'Adicionar amigo') : null);
      const r = h('article', { class: 'sv-msg' + (m.hidden ? ' hid' : '') + (mine ? ' mine' : ''), 'data-id': m.id }, GZ.dollEl(m.avatar, 40),
        h('div', { class: 'sv-body' }, h('div', { class: 'sv-meta' }, h('b', null, m.name), m.role ? h('span', { class: 'rtag' + (m.role === 'OBJECTIVE' ? ' r-obj' : '') }, m.role) : null, h('time', { datetime: new Date(m.ts).toISOString() }, hhmm(m.ts))),
          m.hidden ? h('p', { class: 'sv-hid' }, 'Oculta pela IA guardiã até a equipe revisar.') : null, h('p', null, m.text), acts));
      msgs.append(r); if (anim && !GZ.isReduced()) r.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    async function poll(first) {
      const r = await api('/api/servers/' + s.id + '/channels/' + ch.id + '/messages?after=' + seq); if (!alive()) return;
      const was = nearEnd(); r.removed.forEach((id) => msgs.querySelector('[data-id="' + id + '"]')?.remove());
      if (first) { msgs.replaceChildren(); lastDay = ''; }
      r.msgs.forEach((m) => row(m, !first)); if (r.msgs.length) seq = Math.max(seq, ...r.msgs.map((m) => m.seq)); else if (first) seq = r.seq;
      if (first && !r.msgs.length) msgs.append(h('div', { class: 'lv-empty' }, h('b', null, 'Canal vazio.'), h('span', { class: 'muted' }, r.canWrite ? 'Escreva a primeira mensagem.' : 'Os avisos da equipe aparecem aqui.')));
      else if (r.msgs.length) msgs.querySelector('.lv-empty')?.remove();
      if (first || was) msgs.scrollTop = msgs.scrollHeight;
      form.hidden = !r.canWrite; note.textContent = r.canWrite ? '' : 'Só a moderação escreve neste canal.';
      canMod = r.canModerate;
      let changed = false; r.unread.forEach((u) => { const x = list.servers.find((y) => y.id === u.id); if (x && x.unread !== (u.id === s.id ? 0 : u.unread)) { x.unread = u.id === s.id ? 0 : u.unread; changed = true; } }); if (changed) drawRail(s.id);
    }
    async function loadMembers() {
      try { const r = await api('/api/servers/' + s.id + '/members'); if (!alive()) return;
        const groups = [['dono', s.official ? 'OBJECTIVE' : 'Dono'], ['mod', 'Moderação'], ['membro', s.official ? 'Online agora' : 'Membros']];
        members.replaceChildren(h('h2', { class: 'sv-sec' }, r.total + ' membros'), r.note ? h('p', { class: 'muted sv-mnote' }, r.note) : null, ...groups.map(([k, t]) => { const l = r.members.filter((m) => m.serverRole === k); return l.length ? h('div', { class: 'sv-mg' }, h('h3', null, t + ' · ' + l.length), l.map((m) => memberRow(m))) : null; }));
      } catch (e) { members.replaceChildren(errBox(e)); }
    }
    function memberRow(m) {
      const me = GZ.state.me(); const canAct = !s.official && m.id !== me.id && m.serverRole !== 'dono' && (s.myRole === 'dono' || (s.myRole === 'mod' && m.serverRole === 'membro'));
      const act = (a, ok) => async () => { try { await api('/api/servers/' + s.id + '/members/' + m.id, { method: 'POST', body: { action: a } }); toast(ok); loadMembers(); } catch (e) { toast(e.message); } };
      const det = canAct ? h('details', { class: 'sv-mact' }, h('summary', { 'aria-label': 'Ações para ' + m.name }, '···'), h('div', null,
        s.myRole === 'dono' ? h('button', { type: 'button', onclick: act(m.serverRole === 'mod' ? 'membro' : 'mod', m.serverRole === 'mod' ? 'Agora é membro.' : 'Agora é mod.') }, m.serverRole === 'mod' ? 'Tirar mod' : 'Tornar mod') : null,
        h('button', { type: 'button', onclick: act('kick', m.name + ' saiu do servidor.') }, 'Expulsar'), h('button', { type: 'button', class: 'danger', onclick: act('ban', m.name + ' foi banido do servidor.') }, 'Banir'))) : null;
      return h('div', { class: 'sv-mrow' + (m.online ? ' on' : '') }, h('span', { class: 'fr-av' + (m.online ? ' on' : '') }, GZ.dollEl(m.avatar, 34)), h('span', { class: 'sv-mname' }, m.name, ' ', GZ.roleTag(m.role)), det);
    }
    /* ---------- configurações em diálogo ---------- */
    function settings(tabName) {
      const dlg = h('dialog', { class: 'sv-dlg', 'aria-label': 'Configurar ' + s.name }); const body = h('div', { class: 'vgap' });
      const close = () => { dlg.close(); dlg.remove(); };
      const reload = (r) => { s = r.server; close(); GZ.route(); };
      const T = {
        geral() {
          const n = h('input', { class: 'inp', id: 'sgn', value: s.name, maxlength: '40' }), d = h('input', { class: 'inp', id: 'sgd', value: s.desc || '', maxlength: '200' }), p = h('input', { type: 'checkbox', checked: s.public });
          body.replaceChildren(h('div', { class: 'field' }, h('label', { for: 'sgn' }, 'Nome'), n), h('div', { class: 'field' }, h('label', { for: 'sgd' }, 'Descrição'), d), h('label', { class: 'fr-priv' }, p, h('span', null, 'Público (aparece em Descobrir)')),
            h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { try { reload(await api('/api/servers/' + s.id + '/update', { method: 'POST', body: { name: n.value, desc: d.value, public: p.checked } })); toast('Servidor salvo.'); } catch (e) { toast(e.message); } } }, 'Salvar'),
            h('hr'), h('p', { class: 'muted' }, 'Apagar remove canais, mensagens e convites. Não dá para desfazer.'), confirmBtn('Apagar servidor', 'Confirmar: apagar tudo', 'btn btn-danger', async () => { try { await api('/api/servers/' + s.id, { method: 'DELETE' }); close(); location.hash = '#/servidores'; toast('Servidor apagado.'); } catch (e) { toast(e.message); } }));
        },
        canais() {
          const n = h('input', { class: 'inp', id: 'scn', maxlength: '24', placeholder: 'novo-canal' }), t = h('input', { class: 'inp', id: 'sct', maxlength: '140', placeholder: 'Assunto (opcional)' }), w = h('input', { type: 'checkbox' });
          body.replaceChildren(...s.channels.map((c) => h('div', { class: 'row-between sv-crow' }, h('span', null, '# ' + c.name, c.write === 'staff' ? h('small', { class: 'muted' }, '  só moderação') : null), s.channels.length > 1 && c.id !== 'avisos' ? confirmBtn('Apagar', 'Confirmar', 'btn btn-secondary btn-sm', async () => { try { reload(await api('/api/servers/' + s.id + '/channels/' + c.id, { method: 'DELETE' })); } catch (e) { toast(e.message); } }) : null)),
            h('hr'), h('div', { class: 'field' }, h('label', { for: 'scn' }, 'Nome do canal'), n), h('div', { class: 'field' }, h('label', { for: 'sct' }, 'Assunto'), t), h('label', { class: 'fr-priv' }, w, h('span', null, 'Só a moderação escreve')),
            h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { try { reload(await api('/api/servers/' + s.id + '/channels', { method: 'POST', body: { name: n.value, topic: t.value, write: w.checked ? 'staff' : 'all' } })); toast('Canal criado.'); } catch (e) { toast(e.message); } } }, 'Criar canal'));
        },
        async convites() {
          const hrs = h('select', { class: 'inp', id: 'sih' }, [[1, '1 hora'], [24, '1 dia'], [168, '7 dias'], [0, 'Nunca vence']].map(([v, t]) => h('option', { value: v, selected: v === 24 }, t)));
          const uses = h('select', { class: 'inp', id: 'siu' }, [[0, 'Sem limite'], [1, '1 uso'], [5, '5 usos'], [25, '25 usos']].map(([v, t]) => h('option', { value: v }, t)));
          const out = h('div', { class: 'vgap' });
          const show = (inv) => h('div', { class: 'sv-inv' }, h('code', { class: 'mono' }, inv.code), h('small', { class: 'muted' }, (inv.maxUses ? inv.uses + '/' + inv.maxUses + ' usos' : inv.uses + ' usos') + (inv.expiresAt ? ' · vence ' + new Date(inv.expiresAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ' · não vence')), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(inv.code).then(() => toast('Código copiado.'), () => toast('Copie o código: ' + inv.code)); } }, 'Copiar'));
          body.replaceChildren(h('p', { class: 'muted' }, 'Quem tem o código entra em Servidores → Tenho um convite.'), h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', { for: 'sih' }, 'Vale por'), hrs), h('div', { class: 'field' }, h('label', { for: 'siu' }, 'Usos'), uses)),
            h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { try { const r = await api('/api/servers/' + s.id + '/invites', { method: 'POST', body: { hours: Number(hrs.value), maxUses: Number(uses.value) } }); out.prepend(show(r.invite)); } catch (e) { toast(e.message); } } }, 'Gerar convite'), out);
          if (s.canModerate) try { (await api('/api/servers/' + s.id + '/invites')).invites.forEach((i) => out.append(show(i))); } catch (e) { /* lista opcional */ }
        }
      };
      const names = { geral: 'Servidor', canais: 'Canais', convites: 'Convites' };
      dlg.append(h('div', { class: 'sv-dlg-in' }, h('div', { class: 'row-between' }, h('h2', null, names[tabName] + ' · ' + s.name), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fechar', onclick: close, html: SVG('<path d="M6 6l12 12M18 6 6 18"/>') })), body));
      dlg.addEventListener('cancel', () => setTimeout(() => dlg.remove(), 0));
      document.body.append(dlg); dlg.showModal(); T[tabName]();
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const text = input.value.trim(); if (!text) return; send.disabled = true;
      try { const r = await api('/api/servers/' + s.id + '/channels/' + ch.id + '/send', { method: 'POST', body: { text } }); input.value = ''; input.style.height = ''; msgs.querySelector('.lv-empty')?.remove(); row(r.msg, true); seq = Math.max(seq, r.msg.seq); msgs.scrollTop = msgs.scrollHeight; if (r.guardian && r.guardian.hidden) toast(r.guardian.reason); }
      catch (er) { toast(er.message); } finally { send.disabled = false; input.focus(); }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    input.addEventListener('input', () => { input.style.height = ''; input.style.height = Math.min(160, input.scrollHeight) + 'px'; });
    msgs.replaceChildren(loading()); await poll(true); loadMembers();
    stopPoll = every(2500, () => poll(false));
  }
  if (sid) await open(); else await home();
  return { unmount: () => stopPoll() };
};
});
})();
