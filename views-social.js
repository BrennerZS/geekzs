/* GeekZS: comunidade, conta (carteira/resgates), novidades, suporte com IA. */
(() => {
'use strict';
const { h, api, nf, ago, dt, errBox, loading, needLogin, logout, initials } = GZ.ui;
const { $, $$, toast } = GZ;
const me = () => GZ.state.me();
const head = (t, p) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, 'GeekZS'), h('h1', null, t), p && h('p', null, p));
const roleBadge = (r) => r && r !== 'user' ? h('span', { class: 'badge pk' }, { owner: 'dono', vice: 'vice', admin: 'admin', mod: 'mod' }[r] || r) : null;
const planBadge = (p) => p && p !== 'gratis' ? h('span', { class: 'badge' }, p) : null;

/* ---------- Comunidade ---------- */
GZ.views.comunidade = async (el, rest, alive) => {
  const wrap = el.firstChild; const list = h('div', { class: 'vgap' }); const status = h('p', { class: 'muted', role: 'status' });
  const ta = h('textarea', { id: 'pt', maxlength: '280', rows: '3', placeholder: 'Escreva algo para a comunidade' });
  const cnt = h('span', { class: 'mono muted', style: { fontSize: '12px' } }, '0/280'); ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/280'; });
  const send = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Publicar');
  const form = h('form', { class: 'gcard', novalidate: true }, h('div', { class: 'field' }, h('label', { for: 'pt' }, 'Nova publicação'), ta), h('div', { class: 'row-gap', style: { alignItems: 'center' } }, send, cnt), status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const text = ta.value.trim(); if (!text) { status.textContent = 'Escreva algo antes de publicar.'; ta.focus(); return; }
    send.disabled = true; status.textContent = 'Publicando…';
    try { await api('/api/posts', { method: 'POST', body: { text } }); ta.value = ''; cnt.textContent = '0/280'; status.textContent = ''; load(); } catch (err) { status.textContent = err.message; } finally { send.disabled = false; }
  });
  function card(p) {
    const like = h('button', { class: 'like', type: 'button', 'aria-pressed': String(p.liked), 'aria-label': (p.liked ? 'Descurtir' : 'Curtir') + ' publicação de ' + p.author.name }, (p.liked ? '♥ ' : '♡ ') + p.likes);
    like.addEventListener('click', async () => { if (!me()) { GZ.openAuth('entrar', { why: 'Entre para curtir' }); return; } try { const r = (await api('/api/posts/' + p.id + '/like', { method: 'POST', body: {} })).post; like.setAttribute('aria-pressed', String(r.liked)); like.textContent = (r.liked ? '♥ ' : '♡ ') + r.likes; } catch (e) { toast(e.message); } });
    const canDel = p.mine || (me() && me().role !== 'user');
    const del = canDel ? h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = 'Confirmar exclusão'; setTimeout(() => { b.dataset.c = ''; b.textContent = 'Excluir'; }, 4000); return; } try { await api('/api/posts/' + p.id, { method: 'DELETE' }); card_.remove(); toast('Publicação removida.'); } catch (er) { toast(er.message); } } }, 'Excluir') : null;
    const card_ = h('article', { class: 'gcard post' }, h('div', { class: 'post-h' }, h('span', { class: 'av' }, initials(p.author.name)), h('div', null, h('b', null, p.author.name, ' '), roleBadge(p.author.role), ' ', planBadge(p.author.plan), h('div', { class: 'mono muted', style: { fontSize: '12px' } }, 'nível ' + (p.author.level || 1) + ' · há ' + ago(p.ts)))), h('p', null, p.text), h('div', { class: 'post-f' }, like, del));
    return card_;
  }
  async function load() {
    try { const r = await api('/api/posts'); if (!alive()) return; list.replaceChildren(...(r.posts.length ? r.posts.map(card) : [h('div', { class: 'empty' }, 'Nenhuma publicação ainda. Seja a primeira pessoa a escrever.')])); }
    catch (e) { list.replaceChildren(errBox(e)); }
  }
  wrap.replaceChildren(head('Comunidade', 'Feed real do servidor. Posts de até 280 caracteres, curtidas e moderação. Sem publicações de enfeite.'), me() ? form : needLogin('Para publicar e curtir você precisa de uma conta. Ler o feed é livre.'), list);
  list.replaceChildren(loading()); await load();
};

/* ---------- Conta ---------- */
GZ.views.conta = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Minha conta'), needLogin('Entre para ver seu perfil, saldo de GCoins e resgates.')); return; }
  const w = await api('/api/wallet'); if (!alive()) return; const u = me(); const box = h('div', { class: 'vgap' });
  function draw(w) {
    box.replaceChildren(
      h('div', { class: 'grid3' }, [['GCoins', w.gcoins], ['ELO', u.elo], ['Nível', u.level], ['Vitórias', u.wins], ['Derrotas', u.losses], ['Melhor sequência', u.bestStreak]].map(([k, v]) => h('div', { class: 'gcard stat' }, h('b', null, nf.format(v)), h('span', null, k)))),
      h('div', { class: 'gcard' }, h('h2', null, 'Resgatar com GCoins'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Todo resgate fica pendente até a administração aprovar. Se for recusado, os GCoins voltam.'),
        h('div', { class: 'vgap' }, w.rewards.map((r) => h('div', { class: 'move', style: { gridTemplateColumns: '1fr auto', alignItems: 'center', gap: '12px' } }, h('div', null, h('b', null, r.nome), h('div', { class: 'muted', style: { fontSize: '14px' } }, r.desc || ''), h('div', { class: 'mono', style: { color: 'var(--glitter)' } }, nf.format(r.custo) + ' GC')),
          h('button', { class: 'btn btn-primary btn-sm', disabled: w.gcoins < r.custo, onclick: async (e) => { if (e.currentTarget.dataset.c !== '1') { e.currentTarget.dataset.c = '1'; e.currentTarget.textContent = 'Confirmar'; return; } try { const rr = await api('/api/rewards/redeem', { method: 'POST', body: { id: r.id } }); toast('Pedido enviado. Aguarde a aprovação.'); GZ.state.setMe({ ...me(), gcoins: rr.gcoins }); draw(await api('/api/wallet')); } catch (er) { toast(er.message); } } }, w.gcoins < r.custo ? 'Faltam ' + nf.format(r.custo - w.gcoins) : 'Resgatar'))))),
      h('div', { class: 'grid2' },
        h('div', { class: 'gcard' }, h('h2', null, 'Pedidos'), w.redemptions.length ? w.redemptions.map((r) => h('div', { class: 'move' }, h('b', null, r.nome), h('span', { class: 'muted', style: { fontSize: '13px' } }, dt(r.ts)), h('span', { class: 'badge ' + (r.status === 'aprovado' ? 'ok' : r.status === 'recusado' ? 'bad' : 'warn') }, r.status))) : h('p', { class: 'muted' }, 'Nenhum pedido ainda.')),
        h('div', { class: 'gcard' }, h('h2', null, 'Extrato'), w.ledger.length ? w.ledger.map((l) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '14px', borderBottom: '1px solid var(--line)', padding: '6px 0' } }, h('span', null, l.reason, h('small', { class: 'muted' }, ' · ' + dt(l.ts))), h('b', { class: 'mono', style: { color: l.delta > 0 ? 'var(--ok)' : 'var(--danger)' } }, (l.delta > 0 ? '+' : '') + l.delta))) : h('p', { class: 'muted' }, 'Sem movimentos.'))),
      h('div', { class: 'gcard' }, h('h2', null, 'Plano'), h('p', null, 'Plano atual: ', h('b', null, { gratis: 'Grátis', pro: 'Pro', ultra: 'Ultra' }[u.plan] || 'Grátis')), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Pagamentos ainda não estão integrados: o plano muda quando a administração aprova um pedido ou confirma o pagamento manualmente.')),
      h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-secondary', onclick: logout }, 'Sair da conta')));
  }
  wrap.replaceChildren(head(u.name, u.email), box); draw(w);
};

/* ---------- Novidades (changelog automático) ---------- */
GZ.views.novidades = async (el, rest, alive) => {
  const wrap = el.firstChild; const r = await api('/api/changelog'); if (!alive()) return;
  const kindL = { arquivo: 'Arquivo', novo: 'Novo', removido: 'Removido', personagem: 'Personagem', golpe: 'Golpe', stat: 'Atributo', config: 'Configuração', sistema: 'Sistema', nota: 'Nota' };
  wrap.replaceChildren(head('Novidades', 'Esta página se escreve sozinha. O servidor compara os arquivos e os dados dos personagens a cada minuto e registra o que mudou. Resumos em texto corrido só aparecem se a IA estiver configurada, e partem apenas da lista real de mudanças.'),
    h('div', { class: 'vgap' }, r.entries.length ? r.entries.map((e) => h('article', { class: 'log-entry' }, h('div', null, h('h2', { style: { font: '700 22px var(--f-display)' } }, e.title), h('span', { class: 'mono muted', style: { fontSize: '12px' } }, dt(e.ts) + (e.auto ? ' · automático' : ' · nota da equipe' + (e.by ? ' de ' + e.by : '')))),
      e.summary ? h('p', { class: 'muted' }, e.summary, h('small', { class: 'mono' }, ' (resumo por IA)')) : null,
      h('ul', null, (e.changes || []).map((c) => h('li', null, h('span', { class: 'badge', style: { marginRight: '8px' } }, kindL[c.kind] || c.kind), c.text))))) : [h('div', { class: 'empty' }, 'Nenhuma atualização registrada ainda.')]));
};

/* ---------- Suporte com IA ---------- */
GZ.views.suporte = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Suporte', 'A IA responde dúvidas sobre planos, GCoins, arena e eventos. Se não resolver, passa para uma pessoa da equipe.'), needLogin('Entre para abrir um atendimento. Assim a equipe consegue te responder.')); return; }
  const r0 = await api('/api/support/tickets'); if (!alive()) return; let tickets = r0.tickets, tid = tickets[0] && tickets[0].status !== 'resolvido' ? tickets[0].id : null, ai = r0.ai;
  const chat = h('div', { class: 'chat', 'aria-live': 'polite', 'aria-label': 'Conversa de suporte' }); const status = h('p', { class: 'muted', role: 'status', style: { fontSize: '14px' } });
  const ta = h('textarea', { id: 'sq', rows: '2', maxlength: '1500', placeholder: 'Descreva sua dúvida' }); const send = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar');
  const esc = h('button', { class: 'btn btn-secondary', type: 'button' }, 'Falar com uma pessoa');
  const form = h('form', { class: 'vgap', novalidate: true }, h('div', { class: 'field' }, h('label', { for: 'sq' }, 'Sua mensagem'), ta), h('div', { class: 'row-gap' }, send, esc), status);
  const cur = () => tickets.find((t) => t.id === tid);
  function draw() {
    const t = cur(); chat.replaceChildren(...(t ? t.messages.map((m) => h('div', { class: 'bub ' + (m.role === 'user' ? 'u' : m.role === 'admin' ? 'h' : 'a') }, h('small', null, m.role === 'user' ? 'Você' : m.role === 'admin' ? 'Equipe' : m.role === 'sistema' ? 'Sistema' : 'IA de suporte'), m.text)) : [h('div', { class: 'empty' }, 'Nenhuma conversa aberta. Escreva abaixo para começar.')]));
    chat.scrollTop = chat.scrollHeight; esc.hidden = !t || t.status === 'humano';
    status.textContent = t ? ({ ia: 'Atendimento pela IA.', humano: 'Com a equipe: respondemos aqui mesmo nesta conversa.', resolvido: 'Resolvido. Escrever de novo reabre.' }[t.status] || '') : (ai ? '' : 'A IA de suporte não está configurada neste servidor. Suas mensagens vão direto para a equipe.');
  }
  function upsert(t) { const i = tickets.findIndex((x) => x.id === t.id); i >= 0 ? tickets[i] = t : tickets.unshift(t); tid = t.id; draw(); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = ta.value.trim(); if (!msg) { status.textContent = 'Escreva sua dúvida primeiro.'; ta.focus(); return; }
    send.disabled = true; status.textContent = 'A IA está respondendo…'; ta.value = '';
    try { const r = await api('/api/support/ask', { method: 'POST', body: { message: msg, ticketId: tid || undefined } }); upsert(r.ticket); } catch (er) { status.textContent = er.message; ta.value = msg; } finally { send.disabled = false; }
  });
  esc.addEventListener('click', async () => { try { upsert((await api('/api/support/escalate', { method: 'POST', body: { ticketId: tid } })).ticket); toast('Enviado para a equipe.'); } catch (er) { toast(er.message); } });
  wrap.replaceChildren(head('Suporte', 'A IA responde dúvidas sobre planos, GCoins, arena e eventos usando só fatos cadastrados no servidor. Se ela não souber, ela diz e você pode chamar uma pessoa.'), h('div', { class: 'gcard' }, chat, form)); draw();
};
})();
