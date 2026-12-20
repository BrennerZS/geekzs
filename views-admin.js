/* GeekZS: painel admin. Todos os dados vêm de /api/admin/*, que o servidor protege por cargo. */
(() => {
'use strict';
const { h, api, nf, ago, dt, errBox, loading, needLogin } = GZ.ui;
const { $, $$, toast } = GZ;
const me = () => GZ.state.me();
const COL = { users: 'var(--pink)', battles: 'var(--glitter)', posts: 'var(--magenta)' };

function bars(series, color, label) {
  const max = Math.max(1, ...series.map((s) => s.n)), W = 420, H = 120, bw = W / series.length;
  const s = `<svg class="spark" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="${label}: ${series.map((x) => x.day.slice(5) + ' = ' + x.n).join(', ')}" preserveAspectRatio="none">${series.map((x, i) => { const hh = Math.round((x.n / max) * H); return `<rect x="${i * bw + 3}" y="${H - hh}" width="${bw - 6}" height="${Math.max(hh, x.n ? 2 : 1)}" rx="2" style="fill:${color}" opacity="${x.n ? 1 : .25}"><title>${x.day}: ${x.n}</title></rect>`; }).join('')}<text x="0" y="${H + 14}" fill="#9A8794" font-size="10" font-family="JetBrains Mono, monospace">${series[0].day.slice(5)}</text><text x="${W}" y="${H + 14}" text-anchor="end" fill="#9A8794" font-size="10" font-family="JetBrains Mono, monospace">${series[series.length - 1].day.slice(5)}</text></svg>`;
  const d = h('div'); d.innerHTML = s; return d.firstChild;
}
const confirmBtn = (label, confirmLabel, cls, fn) => h('button', { class: cls, type: 'button', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = confirmLabel; setTimeout(() => { if (b.isConnected) { b.dataset.c = ''; b.textContent = label; } }, 4000); return; } b.disabled = true; try { await fn(); } catch (er) { toast(er.message); } b.disabled = false; b.dataset.c = ''; b.textContent = label; } }, label);

GZ.views.admin = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(needLogin('O painel é só para a administração.')); return; }
  if (!GZ.state.isAdmin()) { wrap.replaceChildren(h('div', { class: 'gcard notice-big', role: 'alert' }, h('h3', null, 'Acesso negado'), h('p', { class: 'muted' }, 'Sua conta não tem cargo de moderação. O servidor também bloqueia estas rotas, então esconder o menu não é a única proteção.'))); return; }
  const rc = (el, ...a) => el.replaceChildren(...a.flat(Infinity).filter((x) => x != null && x !== false));
  const P = (p) => GZ.state.hasPerm(p), owner = GZ.state.isOwner();
  const body = h('div', { class: 'vgap' });
  const ALL = [['aprovacoes', 'Aprovações', 'approvals.decide'], ['resumo', 'Resumo', 'stats.view'], ['aovivo', 'Ao vivo', 'live.moderate'], ['guardiao', 'Guardião', 'guardian.view'], ['usuarios', 'Usuários', 'users.view'], ['cargos', 'Cargos', 'users.view'], ['pagamentos', 'Pagamentos', 'payments.view'], ['planos', 'Planos e PIX', 'plans.manage'], ['modelos', 'Modelos de IA', 'models.manage'], ['tickets', 'Suporte', 'tickets.manage'], ['resgates', 'Resgates', 'redemptions.manage'], ['economia', 'Economia e notas', 'rewards.manage'], ['auditoria', 'Auditoria', 'audit.view'], ['sistema', 'Sistema', 'system.view']];
  const TABS = ALL.filter((t) => P(t[2])); let tab = TABS[0][0];
  const nav = h('div', { class: 'admin-nav tabs', role: 'tablist', 'aria-label': 'Seções do painel' }, TABS.map(([k, t]) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; $$('.tab', nav).forEach((b, i) => b.setAttribute('aria-selected', String(TABS[i][0] === k))); load(); } }, t)));
  wrap.replaceChildren(h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, owner ? 'Dono' : 'Moderação'), h('h1', null, owner ? 'Painel do dono' : 'Painel'), h('p', null, owner ? 'Aprovações, pagamentos, planos e tudo do site. Ações grandes de admins esperam a sua decisão aqui.' : 'Dados reais do servidor. Ações sensíveis passam pela IA de segurança ou pelo dono e ficam na auditoria.')), nav, body);
  const verdict = (r) => !r || !r.review ? null : `IA de segurança (${r.review.reviewer}): ${r.review.decisao}, risco ${r.review.risco}. ${r.review.motivo}`;
  const report = (r, okMsg) => { if (r.status === 'pendente') toast('Enviado ao dono para aprovar.' + (verdict(r) ? ' ' + verdict(r) : '')); else toast(okMsg + (verdict(r) ? ' ' + verdict(r) : '')); };
  const S = {
    async resumo() {
      const s = await api('/api/admin/stats'), t = s.totals;
      const chart = (title, series, c) => h('div', { class: 'gcard' }, h('h3', null, title), bars(series, c, title), h('span', { class: 'mono muted', style: { fontSize: '12px' } }, 'últimos 14 dias · total ' + series.reduce((a, x) => a + x.n, 0)));
      const maxp = Math.max(1, ...s.topChars.map((c) => c.picks));
      rc(body, 
        h('div', { class: 'grid3' }, [['Usuários', t.users], ['Banidos', t.banned], ['Batalhas', t.battles], ['Posts', t.posts], ['Tickets abertos', t.ticketsOpen], ['Resgates pendentes', t.redemptionsPending], ['GC em circulação', t.gcoinsInCirculation], ['GC emitidos', t.gcoinsIssued], ['GC gastos', t.gcoinsSpent]].map(([k, v]) => h('div', { class: 'gcard stat' }, h('b', null, nf.format(v)), h('span', null, k)))),
        h('div', { class: 'grid3' }, chart('Cadastros por dia', s.usersByDay, COL.users), chart('Batalhas por dia', s.battlesByDay, COL.battles), chart('Posts por dia', s.postsByDay, COL.posts)),
        h('div', { class: 'gcard' }, h('h3', null, 'Personagens mais escolhidos'), h('div', { class: 'bars' }, s.topChars.map((c) => h('div', { class: 'bar', style: { gridTemplateColumns: '120px 1fr 90px' } }, h('span', null, c.nome), h('i', null, h('b', { style: { width: (c.picks / maxp * 100) + '%' } })), h('span', null, c.picks + ' (' + (c.picks ? Math.round(c.wins / c.picks * 100) : 0) + '% V)'))))));
    },
    async usuarios() {
      const q = h('input', { class: 'inp', type: 'search', placeholder: 'Buscar por nome' + (P('users.manage') ? ' ou e-mail' : ''), 'aria-label': 'Buscar usuário', style: { maxWidth: '360px' } }); const out = h('div', { class: 'tscroll' });
      const manage = P('users.manage');
      async function run() {
        const r = await api('/api/admin/users?q=' + encodeURIComponent(q.value));
        const call = (u, body, ok) => async () => { try { report(await api('/api/admin/users/' + u.id, { method: 'POST', body }), ok); } catch (er) { toast(er.message); } run(); };
        const cols = ['Nome', manage && 'E-mail', 'Cargo', 'Plano', 'GC', 'ELO', 'Ações'].filter(Boolean);
        out.replaceChildren(r.users.length ? h('table', { class: 'tbl' }, h('thead', null, h('tr', null, cols.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, r.users.map((u) => {
          const prot = u.protected || u.id === me().id;
          const opt = (list, cur) => list.map((v) => h('option', { value: v, selected: v === cur }, v));
          const role = prot || !manage || (u.role === 'vice' && !owner) ? h('span', { class: 'badge ' + (u.role === 'owner' ? 'pk' : '') }, u.role) : h('select', { class: 'inp', 'aria-label': 'Cargo de ' + u.name, style: { width: 'auto' }, onchange: async (e) => { try { report(await api('/api/admin/users/' + u.id, { method: 'POST', body: { action: 'role', role: e.target.value } }), 'Cargo alterado.'); } catch (er) { toast(er.message); } run(); } }, opt(owner ? ['user', 'mod', 'admin', 'vice'] : ['user', 'mod', 'admin'], u.role));
          const plan = prot || !manage ? h('span', { class: 'badge' }, u.plan) : h('select', { class: 'inp', 'aria-label': 'Plano de ' + u.name, style: { width: 'auto' }, onchange: async (e) => { try { report(await api('/api/admin/users/' + u.id, { method: 'POST', body: { action: 'plan', plan: e.target.value } }), 'Plano alterado.'); } catch (er) { toast(er.message); } run(); } }, opt(['gratis', 'pro', 'ultra'], u.plan));
          const gc = manage && !prot ? h('input', { class: 'inp', type: 'number', placeholder: '± GC', 'aria-label': 'Ajustar GCoins de ' + u.name, style: { width: '90px', minWidth: '0' } }) : null;
          const acts = prot ? h('span', { class: 'muted', style: { fontSize: '13px' } }, u.id === me().id ? 'sua conta' : 'protegida') : h('div', { class: 'inline-form' }, gc, gc && h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { const n = Number(gc.value); if (!n) { toast('Digite um valor diferente de zero.'); gc.focus(); return; } call(u, { action: 'gcoins', amount: n, reason: 'Painel' }, 'GCoins ajustados.')(); } }, 'Aplicar'),
            u.banned ? (manage ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: call(u, { action: 'unban' }, 'Usuário reativado.') }, 'Reativar') : null) : confirmBtn(manage ? 'Banir' : 'Propor banimento', 'Confirmar', 'btn btn-danger btn-sm', call(u, { action: 'ban', reason: 'Painel' }, 'Banimento solicitado.')));
          return h('tr', null, h('td', null, u.name, u.banned ? h('span', { class: 'badge bad', style: { marginLeft: '8px' } }, 'banido') : null), manage && h('td', { class: 'mono', style: { fontSize: '12px' } }, u.email), h('td', null, role), h('td', null, plan), h('td', { class: 'mono' }, nf.format(u.gcoins)), h('td', { class: 'mono' }, u.elo), h('td', null, acts));
        }))) : h('div', { class: 'empty' }, 'Nenhum usuário encontrado.'));
      }
      let tm; q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 300); });
      rc(body, q, out); await run();
    },
    async cargos() {
      const r = await api('/api/admin/roles'); const all = Object.keys(r.labels);
      rc(body, h('div', { class: 'gcard' }, h('h2', null, 'Cargos e permissões'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Dono: só os e-mails fixos do servidor, sempre com plano owner e protegidos. Mudanças de cargo comuns passam pela IA de segurança. Banir, mexer em plano, promover ou rebaixar admin vai para o dono aprovar.'),
        h('div', { class: 'tscroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [h('th', { scope: 'col' }, 'Permissão'), ...r.roles.map((x) => h('th', { scope: 'col' }, x.id))])), h('tbody', null, all.map((p) => h('tr', null, h('td', null, r.labels[p]), ...r.roles.map((x) => h('td', { 'aria-label': x.perms.includes(p) ? 'sim' : 'não' }, x.perms.includes(p) ? '✓' : '—')))))))));
    },
    async aprovacoes() {
      const r = await api('/api/owner/approvals'); const pend = r.approvals.filter((a) => a.status === 'pendente'), done = r.approvals.filter((a) => a.status !== 'pendente').slice(0, 20);
      const what = (a) => a.kind === 'resgate' ? 'Aprovar resgate que concede plano' : a.action === 'role' ? 'Cargo → ' + a.payload.role : a.action === 'plan' ? 'Plano → ' + a.payload.plan : a.action === 'gcoins' ? (a.payload.amount > 0 ? '+' : '') + a.payload.amount + ' GC' : a.action === 'ban' ? 'Banir' : 'Reativar';
      const dec = (a, d) => async () => { try { await api('/api/owner/approvals/' + a.id, { method: 'POST', body: { decision: d } }); toast(d === 'aprovar' ? 'Aprovado e executado.' : 'Recusado.'); GZ.ui.loadMe(); load(); } catch (er) { toast(er.message); } };
      rc(body, h('div', { class: 'gcard' }, h('h2', null, 'Aguardando você (' + pend.length + ')'),
        pend.length ? pend.map((a) => h('div', { class: 'move', style: { gridTemplateColumns: '1fr auto', alignItems: 'center', gap: '12px' } }, h('div', null, h('b', null, what(a) + ' · ' + a.targetName), h('div', { class: 'muted', style: { fontSize: '13px' } }, `pedido por ${a.actorName} (${a.actorRole}) · ${dt(a.ts)}`), h('div', { class: 'muted', style: { fontSize: '13px' } }, a.why), a.payload && a.payload.reason ? h('div', { style: { fontSize: '13px' } }, 'Motivo: ' + a.payload.reason) : null, a.review ? h('div', { style: { fontSize: '13px' } }, `IA de segurança (${a.review.reviewer}): ${a.review.decisao}, risco ${a.review.risco}. ${a.review.motivo}`) : null), h('div', { class: 'row-gap' }, confirmBtn('Aprovar', 'Confirmar', 'btn btn-primary btn-sm', dec(a, 'aprovar')), confirmBtn('Recusar', 'Confirmar recusa', 'btn btn-danger btn-sm', dec(a, 'recusar'))))) : h('div', { class: 'empty' }, 'Nada aguardando.')),
        done.length ? h('div', { class: 'gcard' }, h('h3', null, 'Decididos recentemente'), done.map((a) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '14px' } }, h('span', null, `${what(a)} · ${a.targetName} (por ${a.actorName})`), h('span', { class: 'badge ' + (a.status === 'aprovado' ? 'ok' : 'bad') }, a.status + (a.decidedBy ? ' · ' + a.decidedBy : ''))))) : null);
    },
    async pagamentos() {
      const r = await api('/api/owner/payments'), s = r.summary; const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const dec = (p, d) => async () => { try { await api('/api/owner/payments/' + p.id, { method: 'POST', body: { decision: d } }); toast(d === 'confirmar' ? 'Pagamento confirmado, plano ativado.' : 'Pagamento recusado.'); load(); } catch (er) { toast(er.message); } };
      rc(body, h('div', { class: 'grid3' }, [['Recebido (confirmado)', brl(s.confirmedCents)], ['Últimos 30 dias', brl(s.last30Cents)], ['Aguardando', s.pending], ['Assinaturas ativas', s.activeSubs]].map(([k, v]) => h('div', { class: 'gcard stat' }, h('span', { class: 'muted' }, k), h('b', { class: 'mono', style: { fontSize: '24px' } }, String(v))))),
        h('div', { class: 'gcard' }, h('h2', null, 'Pagamentos PIX'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'O PIX é conferido por você no seu banco. Só confirme depois de ver o dinheiro entrar.'),
          r.payments.length ? h('div', { class: 'tscroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Quando', 'Usuário', 'Plano', 'Valor', 'Status', 'Ação'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, r.payments.map((p) => h('tr', null, h('td', null, dt(p.ts)), h('td', null, p.userName), h('td', null, p.plan + (p.firstMonth ? ' (1º mês)' : '')), h('td', { class: 'mono' }, brl(p.cents)), h('td', null, h('span', { class: 'badge ' + (p.status === 'confirmado' ? 'ok' : p.status === 'pendente' ? 'warn' : 'bad') }, p.status)), h('td', null, p.status === 'pendente' ? h('div', { class: 'row-gap' }, confirmBtn('Confirmar recebido', 'Confirmar mesmo', 'btn btn-primary btn-sm', dec(p, 'confirmar')), confirmBtn('Recusar', 'Confirmar recusa', 'btn btn-danger btn-sm', dec(p, 'recusar'))) : '—')))))) : h('div', { class: 'empty' }, 'Nenhum pagamento ainda.')));
    },
    async planos() {
      const r = await api('/api/owner/payments'); const brl = (c) => (c / 100).toFixed(2).replace('.', ',');
      const num = (v) => Math.round(Number(String(v).replace(',', '.')) * 100);
      const pk = h('input', { class: 'inp', value: r.settings.pixKey, maxlength: '120', 'aria-label': 'Chave PIX', placeholder: 'e-mail, CPF, telefone ou chave aleatória' }), pn = h('input', { class: 'inp', value: r.settings.pixName, maxlength: '80', 'aria-label': 'Nome do favorecido', placeholder: 'Nome que aparece no PIX' });
      rc(body, h('div', { class: 'gcard vgap' }, h('h2', null, 'PIX para receber'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Sem chave PIX, ninguém consegue pedir assinatura (o site avisa isso com honestidade). Integração automática com Mercado Pago não existe: a confirmação é manual.'), h('div', { class: 'field' }, h('label', null, 'Chave PIX'), pk), h('div', { class: 'field' }, h('label', null, 'Favorecido'), pn), h('div', null, h('button', { class: 'btn btn-primary', onclick: async () => { try { await api('/api/owner/settings', { method: 'POST', body: { pixKey: pk.value, pixName: pn.value } }); toast('PIX salvo.'); } catch (er) { toast(er.message); } } }, 'Salvar PIX'))),
        ...r.plans.map((p) => { const a = h('input', { class: 'inp', value: brl(p.primeiroMesCents), inputmode: 'decimal', 'aria-label': 'Primeiro mês de ' + p.nome, style: { width: '110px' } }), m = h('input', { class: 'inp', value: brl(p.mensalCents), inputmode: 'decimal', 'aria-label': 'Mensal de ' + p.nome, style: { width: '110px' } });
          return h('div', { class: 'gcard vgap' }, h('h3', null, 'Plano ' + p.nome), h('div', { class: 'row-gap', style: { alignItems: 'end' } }, h('div', { class: 'field' }, h('label', null, 'Primeiro mês (R$)'), a), h('div', { class: 'field' }, h('label', null, 'Mensal (R$)'), m), h('button', { class: 'btn btn-secondary', onclick: async () => { try { await api('/api/owner/plans/' + p.id, { method: 'POST', body: { primeiroMesCents: num(a.value), mensalCents: num(m.value) } }); toast('Preço salvo e anunciado em Novidades.'); } catch (er) { toast(er.message); } } }, 'Salvar preço'))); }));
    },
    async modelos() {
      const r = await api('/api/owner/models'); const ta = h('textarea', { class: 'inp mono', rows: '16', 'aria-label': 'Catálogo de modelos em JSON', spellcheck: 'false', style: { fontSize: '12px' } }); ta.value = JSON.stringify(r.models, null, 1);
      rc(body, h('div', { class: 'gcard vgap' }, h('h2', null, 'Modelos de IA por plano'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Cada item: id do OpenRouter, label, family (claude, gpt, gemini), tier (gratis, pro, ultra) e kind (chat ou image). Se um ID não existir no OpenRouter, o site mostra "não encontrado" ao usuário.'), ta, h('div', null, h('button', { class: 'btn btn-primary', onclick: async () => { let m; try { m = JSON.parse(ta.value); } catch (e) { toast('JSON inválido.'); return; } try { await api('/api/owner/models', { method: 'POST', body: { models: m } }); toast('Catálogo salvo.'); } catch (er) { toast(er.message); } } }, 'Salvar catálogo'))));
    },
    async tickets() {
      const r = await api('/api/admin/tickets');
      rc(body, ...(r.tickets.length ? r.tickets.map((t) => {
        const ta = h('textarea', { class: 'inp', rows: '2', maxlength: '1500', 'aria-label': 'Resposta para ' + t.user, placeholder: 'Resposta para ' + t.user });
        return h('div', { class: 'gcard' }, h('div', { class: 'row-gap', style: { justifyContent: 'space-between' } }, h('b', null, t.user + ' · ' + t.subject), h('span', { class: 'badge ' + (t.status === 'resolvido' ? 'ok' : 'warn') }, t.status)),
          h('div', { class: 'chat' }, t.messages.map((m) => h('div', { class: 'bub ' + (m.role === 'user' ? 'a' : m.role === 'admin' ? 'h' : 'a') }, h('small', null, m.role), m.text))), ta,
          h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-primary btn-sm', onclick: async () => { if (!ta.value.trim()) { ta.focus(); toast('Escreva a resposta.'); return; } try { await api('/api/admin/tickets/' + t.id, { method: 'POST', body: { reply: ta.value.trim() } }); toast('Resposta enviada.'); load(); } catch (e) { toast(e.message); } } }, 'Responder'), t.status !== 'resolvido' ? h('button', { class: 'btn btn-secondary btn-sm', onclick: async () => { try { await api('/api/admin/tickets/' + t.id, { method: 'POST', body: { status: 'resolvido' } }); load(); } catch (e) { toast(e.message); } } }, 'Marcar resolvido') : null));
      }) : [h('div', { class: 'empty' }, 'Nenhum ticket aguardando a equipe.')]));
    },
    async resgates() {
      const r = await api('/api/admin/redemptions'); const dec = (x, a) => async () => { await api('/api/admin/redemptions/' + x.id, { method: 'POST', body: { action: a } }); toast(a === 'approve' ? 'Aprovado.' : 'Recusado e estornado.'); load(); };
      rc(body, r.redemptions.length ? h('div', { class: 'tscroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Quando', 'Usuário', 'Item', 'Custo', 'Status', 'Ação'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, r.redemptions.map((x) => h('tr', null, h('td', null, dt(x.ts)), h('td', null, x.user), h('td', null, x.nome), h('td', { class: 'mono' }, x.custo + ' GC'), h('td', null, h('span', { class: 'badge ' + (x.status === 'aprovado' ? 'ok' : x.status === 'recusado' ? 'bad' : 'warn') }, x.status)), h('td', null, x.status === 'pendente' ? h('div', { class: 'row-gap' }, confirmBtn('Aprovar', 'Confirmar aprovação', 'btn btn-primary btn-sm', dec(x, 'approve')), confirmBtn('Recusar', 'Confirmar recusa', 'btn btn-danger btn-sm', dec(x, 'reject'))) : '—')))))) : h('div', { class: 'empty' }, 'Nenhum pedido de resgate.'));
    },
    async economia() {
      const w = await api('/api/rewards'); const ti = h('input', { class: 'inp', maxlength: '80', placeholder: 'Título', 'aria-label': 'Título da nota' }), tx = h('textarea', { class: 'inp', rows: '3', maxlength: '600', placeholder: 'O que mudou, em linguagem simples', 'aria-label': 'Texto da nota' });
      rc(body, h('div', { class: 'gcard' }, h('h2', null, 'Custo das recompensas'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Mudanças aparecem em Novidades automaticamente.'), w.rewards.map((r) => { const i = h('input', { class: 'inp', type: 'number', min: '1', value: r.custo, 'aria-label': 'Custo de ' + r.nome, style: { width: '120px' } }); return h('div', { class: 'inline-form' }, h('b', { style: { minWidth: '180px' } }, r.nome), i, h('button', { class: 'btn btn-secondary btn-sm', onclick: async () => { try { await api('/api/admin/rewards', { method: 'POST', body: { id: r.id, custo: Number(i.value) } }); toast('Custo atualizado.'); } catch (e) { toast(e.message); } } }, 'Salvar')); })),
        h('div', { class: 'gcard' }, h('h2', null, 'Nota manual em Novidades'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Para avisos que o servidor não detecta sozinho, como um evento ou uma regra nova.'), ti, tx, h('div', null, h('button', { class: 'btn btn-primary', onclick: async () => { if (!ti.value.trim() || !tx.value.trim()) { toast('Preencha título e texto.'); return; } try { await api('/api/admin/changelog', { method: 'POST', body: { title: ti.value.trim(), text: tx.value.trim() } }); ti.value = tx.value = ''; toast('Nota publicada em Novidades.'); } catch (e) { toast(e.message); } } }, 'Publicar nota'))));
    },
    async auditoria() {
      const r = await api('/api/admin/audit');
      rc(body, r.audit.length ? h('div', { class: 'tscroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Quando', 'Quem', 'Ação', 'Alvo', 'Detalhe', ''].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, r.audit.map((a) => h('tr', null, h('td', null, dt(a.ts)), h('td', null, a.actorName || a.actor), h('td', { class: 'mono' }, a.action), h('td', null, a.target), h('td', { class: 'muted' }, a.detail), h('td', null, a.undo && !a.undone ? confirmBtn('Desfazer', 'Confirmar', 'btn btn-secondary btn-sm', async () => { await api('/api/admin/audit/' + a.id + '/undo', { method: 'POST', body: {} }); toast('Ação desfeita.'); load(); }) : a.undone ? h('span', { class: 'badge' }, 'desfeito') : null)))))) : h('div', { class: 'empty' }, 'Nenhuma ação registrada ainda.'));
    },
    async guardiao() {
      const draw = async () => {
        const r = await api('/api/guardian'); if (!document.body.contains(body) || tab !== 'guardiao') return; const c = r.central;
        const tile = (t, n) => h('div', { class: 'gcard stat' }, h('span', { class: 'eyebrow' }, t), h('b', { class: 'big-n' }, String(n)));
        const lab = { bloqueio: 'Mensagem bloqueada', 'silencio-auto': 'Silêncio automático', liberado: 'Liberado' };
        rc(body, h('p', { class: 'muted' }, 'O Guardião é um conjunto de regras fixas e transparentes, sem IA. Ele bloqueia mensagens, registra tudo aqui e silencia automaticamente quem insiste. A revisão por IA existe só nas ações de administradores.'),
          h('div', { class: 'grid3' }, tile('Online agora', c.online), tile('Contas', c.users), tile('Banidas', c.banned), tile('Servidores', c.servers), tile('Amizades', c.friendsPairs), tile('Sugestões abertas', c.feedbackOpen), tile('Denúncias abertas', c.reportsOpen), tile('Aprovações pendentes', c.pendingApprovals), tile('Bloqueios em 24 h', c.blocked24h), tile('Silêncios automáticos (24 h)', c.autoMutes24h), tile('Silenciados agora', c.muted)),
          h('div', { class: 'grid2' },
            h('div', { class: 'gcard vgap' }, h('h3', null, 'Regras ativas'), h('ul', { class: 'plain' }, r.rules.map((x) => h('li', null, x)))),
            h('div', { class: 'gcard vgap' }, h('h3', null, 'Quem mais foi bloqueado (24 h)'), r.repeat.length ? r.repeat.map((x) => h('div', { class: 'row-between' }, h('span', null, x.name), h('b', null, x.n + 'x'))) : h('p', { class: 'muted' }, 'Ninguém foi bloqueado nas últimas 24 horas.'))),
          h('div', { class: 'gcard vgap' }, h('h3', null, 'Últimos eventos'), r.events.length ? r.events.slice(0, 40).map((e) => h('div', { class: 'rep' }, h('div', { class: 'row-between' }, h('span', null, h('b', null, lab[e.type] || e.type), ' · ', e.name), h('small', { class: 'muted' }, dt(e.ts))), h('small', { class: 'muted' }, e.detail + (e.text ? ' — “' + e.text + '”' : '')), e.type === 'silencio-auto' && P('live.moderate') ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async () => { try { await api('/api/guardian/unmute/' + e.userId, { method: 'POST', body: {} }); toast('Liberado.'); draw(); } catch (er) { toast(er.message); } } }, 'Liberar') : null)) : h('p', { class: 'muted' }, 'Nenhum evento registrado ainda.')));
      };
      await draw(); const t = setInterval(() => { if (!document.body.contains(body) || tab !== 'guardiao') return clearInterval(t); draw(); }, 10000);
    },
    async sistema() {
      const s = (await api('/api/admin/stats')).system, up = Math.floor(s.uptimeS / 3600) + ' h ' + Math.floor(s.uptimeS % 3600 / 60) + ' min';
      rc(body, h('div', { class: 'gcard' }, h('h2', null, 'Servidor'), h('dl', { class: 'info', style: { position: 'static', gridTemplateColumns: 'auto 1fr', display: 'grid' } }, [['Tempo ligado', up], ['Node', s.node], ['Batalhas em andamento', s.activeBattles], ['Contas dono (fixas)', (s.owners || ['só o dono vê']).join(', ')], ['IA do suporte', s.aiSupport ? s.aiSupport.providerId + ' · ' + s.aiSupport.model : 'sem chave configurada']].flatMap(([k, v]) => [h('dt', { style: { padding: '9px 12px' } }, k), h('dd', { style: { padding: '9px 12px', margin: 0 } }, String(v))]))),
        h('div', { class: 'gcard' }, h('h2', null, 'Provedores de IA'), s.providers.map((p) => h('div', { class: 'row-gap', style: { justifyContent: 'space-between' } }, h('span', null, p.name), h('span', { class: 'badge ' + (p.hasKey ? 'ok' : 'warn') }, p.hasKey ? 'chave configurada' : 'sem chave'))), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Chaves ficam só no servidor (.env). Esta tela nunca as mostra.')));
    }
  };

  /* ---------- Resumo: personagens mais amados (dado real das pessoas) ---------- */
  const baseResumo = S.resumo;
  S.resumo = async () => {
    await baseResumo();
    try {
      const r = await api('/api/admin/top-loved'); const max = Math.max(1, ...r.top.map((x) => x.loves));
      body.append(h('div', { class: 'gcard vgap' }, h('div', { class: 'row-between' }, h('h3', { style: { margin: 0 } }, 'Os 12 personagens mais amados'), h('span', { class: 'mono muted', style: { fontSize: '12px' } }, r.totalLoves + ' votos de ' + r.voters + ' pessoas')),
        r.top.length ? h('ol', { class: 'top-loved' }, r.top.map((c, i) => h('li', { style: { '--w': Math.round(c.loves / max * 100) + '%' } }, h('span', { class: 'tl-n' }, i + 1), h('span', { class: 'tl-name' }, h('b', null, c.nome), h('small', null, c.universo)), h('span', { class: 'tl-bar', 'aria-hidden': 'true' }, h('i')), h('span', { class: 'tl-v mono' }, c.loves + ' ♥')))) : h('p', { class: 'muted' }, 'Ninguém marcou um personagem favorito ainda. A lista aparece sozinha quando as pessoas votarem.'),
        r.note && r.top.length ? h('p', { class: 'muted', style: { fontSize: '13px' } }, r.note) : null));
    } catch (e) { body.append(errBox(e)); }
  };

  /* ---------- Ao vivo: moderação da sala e denúncias ---------- */
  let liveT = 0;
  S.aovivo = async () => {
    clearInterval(liveT);
    const manage = P('live.manage');
    const draw = async (first) => {
      const r = await api('/api/live/admin'); if (!document.body.contains(body) || tab !== 'aovivo') { clearInterval(liveT); return; }
      const tile = (t, v) => h('div', { class: 'gcard stat' }, h('span', { class: 'eyebrow' }, t), h('b', { class: 'big-n' }, String(v)));
      const mute = async (id, min) => { try { await api('/api/live/mute', { method: 'POST', body: { userId: id, minutes: min } }); toast(min ? 'Silenciado.' : 'Liberado.'); draw(); } catch (e) { toast(e.message); } };
      const words = h('textarea', { class: 'inp', rows: '3', 'aria-label': 'Termos bloqueados, um por linha', placeholder: 'Um termo por linha. Mensagens que contenham o termo são recusadas.' }); words.value = r.bannedWords.join('\n');
      const ann = h('textarea', { class: 'inp', rows: '2', maxlength: '500', 'aria-label': 'Texto do aviso', placeholder: 'Aviso para todos (vai para #avisos)' });
      rc(body,
        h('div', { class: 'grid3' }, tile('Online agora', r.online.length), tile('Mensagens na última hora', r.lastHour), tile('Mensagens guardadas', r.total)),
        h('div', { class: 'grid2' },
          h('div', { class: 'gcard vgap' }, h('h3', null, 'Quem está online'), r.online.length ? h('ul', { class: 'plain' }, r.online.map((u) => h('li', { class: 'row-between' }, h('span', null, h('b', null, u.name), ' ', h('small', { class: 'muted' }, u.role + (u.where ? ' · ' + u.where : ''))), u.role === 'user' || u.role === 'mod' ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => mute(u.id, 10) }, 'Silenciar 10 min') : null))) : h('p', { class: 'muted' }, 'Ninguém online agora.')),
          h('div', { class: 'gcard vgap' }, h('h3', null, 'Atividade'), h('div', { class: 'bars' }, r.perRoom.map((x) => h('div', { class: 'bar', style: { gridTemplateColumns: '110px 1fr 60px' } }, h('span', null, '# ' + x.name), h('i', null, h('b', { style: { width: Math.round(x.n / Math.max(1, ...r.perRoom.map((y) => y.n)) * 100) + '%' } })), h('span', { class: 'mono' }, x.n)))), r.top.length ? h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Mais ativos na última hora: ' + r.top.map((t) => t.name + ' (' + t.n + ')').join(', ')) : null)),
        h('div', { class: 'gcard vgap' }, h('h3', null, 'Denúncias abertas (' + r.reports.length + ')'), r.reports.length ? r.reports.map((x) => h('div', { class: 'rep' }, h('div', { class: 'row-between' }, h('b', null, (x.kind === 'dm' ? 'Chat privado' : 'Sala ao vivo') + ': ' + x.by + ' denunciou ' + x.against), h('span', { class: 'muted mono', style: { fontSize: '12px' } }, ago(x.ts))), h('p', { class: 'muted' }, 'Motivo: ' + x.reason), h('blockquote', { class: 'rep-q' }, x.snippet.map((m) => h('div', null, h('b', null, m.from + ': '), m.text))), h('div', { class: 'row-gap' }, x.againstId ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => mute(x.againstId, 60) }, 'Silenciar 1 h') : null, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => { try { await api('/api/live/report/' + x.id + '/done', { method: 'POST', body: {} }); draw(); } catch (e) { toast(e.message); } } }, 'Marcar como resolvida')))) : h('p', { class: 'muted' }, 'Nenhuma denúncia aberta. Denúncias de chat privado só mostram as últimas 15 mensagens da conversa denunciada; o resto fica privado.')),
        r.muted.length ? h('div', { class: 'gcard vgap' }, h('h3', null, 'Silenciados'), r.muted.map((u) => h('div', { class: 'row-between' }, h('span', null, u.name, ' ', h('small', { class: 'muted' }, 'até ' + dt(u.until))), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => mute(u.id, 0) }, 'Liberar')))) : null,
        h('div', { class: 'gcard vgap' }, h('h3', null, 'Últimas mensagens'), h('div', { class: 'file-list' }, r.recent.map((m) => h('div', { class: 'file-row' + (m.del ? ' gone' : '') }, h('div', { class: 'fr-main' }, h('b', null, m.name + (m.role ? ' · ' + m.role : '') + ' em #' + m.room), h('small', { class: 'muted' }, m.del ? 'apagada' + (m.delBy ? ' por ' + m.delBy : '') : m.text)), h('span', { class: 'muted mono', style: { fontSize: '12px' } }, ago(m.ts)), !m.del ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async () => { try { await api('/api/live/' + m.room + '/delete/' + m.id, { method: 'POST', body: {} }); draw(); } catch (e) { toast(e.message); } } }, 'Apagar') : null)))),
        manage ? h('div', { class: 'grid2' },
          h('form', { class: 'gcard vgap', onsubmit: async (e) => { e.preventDefault(); if (!ann.value.trim()) return; try { await api('/api/live/announce', { method: 'POST', body: { text: ann.value } }); ann.value = ''; toast('Aviso publicado em #avisos.'); draw(); } catch (er) { toast(er.message); } } }, h('h3', null, 'Publicar aviso'), ann, h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Publicar em #avisos')),
          h('form', { class: 'gcard vgap', onsubmit: async (e) => { e.preventDefault(); try { await api('/api/live/words', { method: 'POST', body: { words: words.value.split('\n') } }); toast('Filtro salvo.'); draw(); } catch (er) { toast(er.message); } } }, h('h3', null, 'Termos bloqueados'), words, h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Salvar filtro'))) : null,
        h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Regras automáticas da sala: um link por mensagem, sem repetição em 30 s, sem texto todo em maiúsculas e o filtro acima. São regras fixas, não uma IA. A equipe não é limitada por elas. Atualiza a cada 4 segundos.'));
    };
    await draw(true); liveT = setInterval(() => draw().catch(() => {}), 4000);
  };
  async function load() { clearInterval(liveT); rc(body, loading()); try { await S[tab](); } catch (e) { rc(body, errBox(e)); } }
  if (owner && GZ.state.me().pendingApprovals && tab !== 'aprovacoes') { /* aprovações já é a primeira aba do dono */ }
  await load();
};
})();
