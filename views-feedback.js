/* GeekZS: quadro de feedback com votos e eleições com palpite. */
(() => {
'use strict';
const wait = (f) => { if (window.GZ && GZ.ui && GZ.dollEl) f(); else addEventListener('load', f); };
wait(() => {
const { h, api, nf, ago, dt, errBox, needLogin, loading } = GZ.ui; const { toast } = GZ;
const ha = (ts) => { const a = GZ.ui.ago(ts); return a === 'agora' ? 'agora' : 'há ' + a; };

const ST = { aberto: 'Aberto', analise: 'Em análise', planejado: 'Planejado', andamento: 'Em andamento', feito: 'Feito', recusado: 'Recusado' };
const KIND = { ideia: 'Ideia', bug: 'Bug', elogio: 'Elogio' };

/* ================= Feedback ================= */
GZ.views.feedback = async (el, rest, alive) => {
  const wrap = el.firstChild; const me = GZ.state.me();
  let sort = 'top', status = '', kind = '', data = null;
  const head = h('div', { class: 'vhead' }, h('h1', null, 'Feedback'), h('p', null, 'Ideias, bugs e elogios para o GeekZS. Vote no que você quer ver primeiro: a equipe lê por ordem de votos e responde aqui.'));
  const listEl = h('div', { class: 'fb-list' }), side = h('aside', { class: 'vgap fb-side' });
  const sortBar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Ordem' }, [['top', 'Mais votados'], ['novo', 'Mais novos']].map(([k, t]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(k === sort), onclick: (e) => { sort = k; [...sortBar.children].forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); load(); } }, t)));
  const stSel = h('select', { class: 'inp fb-sel', 'aria-label': 'Filtrar por status', onchange: (e) => { status = e.target.value; load(); } }, h('option', { value: '' }, 'Todos os status'), Object.entries(ST).map(([k, t]) => h('option', { value: k }, t)));
  const kSel = h('select', { class: 'inp fb-sel', 'aria-label': 'Filtrar por tipo', onchange: (e) => { kind = e.target.value; load(); } }, h('option', { value: '' }, 'Todos os tipos'), Object.entries(KIND).map(([k, t]) => h('option', { value: k }, t)));
  function item(f) {
    const vote = h('button', { class: 'fb-vote' + (f.voted ? ' on' : ''), type: 'button', 'aria-pressed': String(f.voted), 'aria-label': (f.voted ? 'Tirar voto de ' : 'Votar em ') + f.title + ', ' + f.votes + ' votos', disabled: f.status === 'feito' || f.status === 'recusado' || !me },
      h('svg:svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('svg:path', { d: 'M6 15l6-6 6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })), h('b', null, nf.format(f.votes)));
    vote.addEventListener('click', async () => { try { const r = await api('/api/feedback/' + f.id + '/vote', { method: 'POST' }); f.votes = r.votes; f.voted = r.voted; card.replaceWith(item(f)); } catch (e) { toast(e.message); } });
    const more = h('details', { class: 'fb-more' }, h('summary', null, f.comments.length ? f.comments.length + (f.comments.length > 1 ? ' comentários' : ' comentário') : 'Comentar'));
    more.addEventListener('toggle', () => { if (!more.open || more.dataset.ok) return; more.dataset.ok = '1';
      const ta = h('input', { class: 'inp', maxlength: '500', placeholder: 'Seu comentário', 'aria-label': 'Comentário' });
      more.append(h('div', { class: 'fb-coms' }, f.comments.map((c) => h('div', { class: 'fb-com' + (c.hidden ? ' hid' : '') }, h('b', null, c.name, ' ', GZ.roleTag(c.role)), h('span', null, c.hidden ? '(oculto pela guardiã) ' + c.text : c.text), h('small', { class: 'muted' }, ago(c.ts)))),
        me ? h('form', { class: 'inline-form', onsubmit: async (e) => { e.preventDefault(); if (!ta.value.trim()) return; try { const r = await api('/api/feedback/' + f.id + '/comment', { method: 'POST', body: { text: ta.value } }); if (r.guardian && r.guardian.hidden) toast(r.guardian.reason); const nf2 = item(r.item); card.replaceWith(nf2); nf2.querySelector('details').open = true; } catch (er) { toast(er.message); } } }, ta, h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Enviar')) : null)); });
    const manage = data.canManage ? (() => { const sel = h('select', { class: 'inp fb-sel', 'aria-label': 'Status de ' + f.title }, Object.entries(ST).map(([k, t]) => h('option', { value: k, selected: k === f.status }, t))); const rep = h('input', { class: 'inp', maxlength: '800', placeholder: 'Resposta pública (opcional)', 'aria-label': 'Resposta da equipe', value: f.reply ? f.reply.text : '' });
      return h('div', { class: 'fb-manage' }, sel, rep, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => { try { const r = await api('/api/feedback/' + f.id + '/status', { method: 'POST', body: { status: sel.value, reply: rep.value } }); toast(r.paid ? 'Salvo. O autor ganhou ' + r.paid + ' GC.' : 'Status salvo.'); card.replaceWith(item(r.item)); } catch (e) { toast(e.message); } } }, 'Salvar')); })() : null;
    const del = (f.mine || data.canManage) ? h('button', { class: 'fb-del', type: 'button', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = 'Confirmar exclusão'; return; } try { await api('/api/feedback/' + f.id, { method: 'DELETE' }); card.remove(); } catch (er) { toast(er.message); } } }, 'Excluir') : null;
    const card = h('article', { class: 'fb-item st-' + f.status + (f.hidden ? ' hid' : '') }, vote,
      h('div', { class: 'fb-body' }, h('div', { class: 'fb-tags' }, h('span', { class: 'fb-kind k-' + f.kind }, KIND[f.kind]), h('span', { class: 'fb-st' }, ST[f.status]), f.hidden ? h('span', { class: 'badge bad' }, 'oculto') : null),
        h('h3', null, f.title), f.text ? h('p', null, f.text) : null,
        f.reply ? h('div', { class: 'fb-reply' }, h('b', null, 'Equipe (' + f.reply.by + ')'), h('p', null, f.reply.text)) : null,
        h('div', { class: 'fb-foot' }, GZ.dollEl(f.author.avatar, 24), h('span', null, f.author.name + ', ' + ha(f.ts)), more, del), manage));
    return card;
  }
  async function load() {
    listEl.replaceChildren(loading());
    try { data = await api('/api/feedback?sort=' + sort + '&status=' + status + '&kind=' + kind); if (!alive()) return;
      listEl.replaceChildren(...(data.items.length ? data.items.map(item) : [h('div', { class: 'empty' }, status || kind ? 'Nada com esse filtro.' : 'Nenhum feedback ainda. Mande a primeira ideia.')]));
      drawSide();
    } catch (e) { listEl.replaceChildren(errBox(e)); }
  }
  function drawSide() {
    const total = Object.values(data.counts).reduce((a, b) => a + b, 0) || 1;
    const prog = h('div', { class: 'gcard fb-prog' }, h('h3', null, 'Como está a fila'), ['aberto', 'analise', 'planejado', 'andamento', 'feito'].map((k) => h('div', { class: 'fb-pr' }, h('span', null, ST[k]), h('i', { 'aria-hidden': 'true' }, h('b', { class: 'st-' + k, style: { width: Math.round(data.counts[k] / total * 100) + '%' } })), h('b', { class: 'mono' }, data.counts[k]))));
    if (!me) { side.replaceChildren(needLogin('Entre para mandar ideias e votar.'), prog); return; }
    const k = h('select', { class: 'inp', id: 'fbk' }, Object.entries(KIND).map(([v, t]) => h('option', { value: v }, t)));
    const t = h('input', { class: 'inp', id: 'fbt', maxlength: '90', placeholder: 'Resuma em uma frase' }), x = h('textarea', { class: 'inp', id: 'fbx', rows: '4', maxlength: '1200', placeholder: 'O que você quer, ou o que aconteceu e como repetir' }), note = h('p', { class: 'muted', role: 'status' }), sim = h('div', { class: 'fb-sim' });
    let tm; t.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(async () => { if (t.value.trim().length < 6) { sim.replaceChildren(); return; } try { const r = await api('/api/feedback/similar?q=' + encodeURIComponent(t.value)); sim.replaceChildren(...(r.items.length ? [h('small', null, 'Já existe algo parecido. Que tal votar?'), ...r.items.map((i) => h('div', { class: 'fb-simi' }, h('span', null, i.title), h('b', { class: 'mono' }, i.votes + ' votos')))] : [])); } catch (e) { /* opcional */ } }, 350); });
    const form = h('form', { class: 'gcard', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (t.value.trim().length < 6) { note.textContent = 'O título precisa de 6 letras ou mais.'; t.focus(); return; } if (!x.value.trim()) { note.textContent = 'Conte um pouco mais na descrição.'; x.focus(); return; } try { const r = await api('/api/feedback', { method: 'POST', body: { kind: k.value, title: t.value, text: x.value } }); t.value = ''; x.value = ''; sim.replaceChildren(); note.textContent = r.guardian && r.guardian.hidden ? r.guardian.reason : 'Enviado. Seu voto já conta.'; sort = 'novo'; [...sortBar.children].forEach((b, i) => b.setAttribute('aria-selected', String(i === 1))); load(); } catch (er) { note.textContent = er.message; } } },
      h('h2', null, 'Mandar feedback'), h('div', { class: 'field' }, h('label', { for: 'fbk' }, 'Tipo'), k), h('div', { class: 'field' }, h('label', { for: 'fbt' }, 'Título'), t), sim, h('div', { class: 'field' }, h('label', { for: 'fbx' }, 'Descrição'), x), h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar feedback'),
      data.bonus ? h('p', { class: 'muted fb-tip' }, `Quando uma ideia ou bug seu é marcado como feito, você ganha ${data.bonus} GC.`) : null, note);
    side.replaceChildren(form, prog);
  }
  wrap.replaceChildren(head, h('div', { class: 'fb-layout' }, h('div', { class: 'vgap' }, h('div', { class: 'fb-bar' }, sortBar, stSel, kSel), listEl), side));
  await load();
};

/* ================= Eleições ================= */
const PH = { inscricoes: 'Inscrições abertas', votacao: 'Votação aberta', apurada: 'Apurada', cancelada: 'Cancelada' };
const left = (ts) => { const s = Math.max(0, ts - Date.now()) / 1000; const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} d ${hh} h` : hh ? `${hh} h ${m} min` : `${m} min`; };
GZ.views.eleicoes = async (el, rest, alive) => {
  const wrap = el.firstChild;
  const head = h('div', { class: 'vhead' }, h('h1', null, 'Eleições'), h('p', null, 'Cada conta vota uma vez e dá um palpite de quem vai vencer. O placar fica escondido até a apuração. Acertou o palpite, ganhou GCoins.'));
  if (!GZ.state.me()) { wrap.replaceChildren(head, needLogin('Entre para votar e dar o seu palpite.')); return; }
  let d; const box = h('div', { class: 'vgap' });
  async function load() { try { d = await api('/api/elections'); if (!alive()) return; draw(); } catch (e) { box.replaceChildren(errBox(e)); } }
  const replace = (e) => { const i = d.elections.findIndex((x) => x.id === e.id); if (i >= 0) d.elections[i] = e; else d.elections.unshift(e); draw(); };
  const post = (p, body, ok) => async () => { try { const r = await api(p, { method: 'POST', body }); replace(r.election); if (ok) toast(ok); } catch (e) { toast(e.message); } };
  function card(e) {
    const me = GZ.state.me(); const voting = e.phase === 'votacao', done = e.phase === 'apurada';
    const max = Math.max(1, ...e.candidates.map((c) => c.votes || 0));
    const cands = h('div', { class: 'el-cands' + (done ? ' done' : '') }, e.candidates.length ? e.candidates.map((c) => {
      const isMe = c.userId === me.id, votedHere = e.myVote === c.userId, guessedHere = e.myGuess === c.userId;
      return h('div', { class: 'el-cand' + (c.winner ? ' win' : '') + (votedHere ? ' voted' : ''), style: done ? { '--p': Math.round((c.votes || 0) / max * 100) + '%' } : null },
        h('div', { class: 'el-doll', html: GZ.doll(c.user.avatar, { label: 'Bonequinho de ' + c.user.name }) }),
        h('b', null, c.user.name, ' ', GZ.roleTag(c.user.role)), h('p', null, '“' + c.pitch + '”'),
        done ? h('div', { class: 'el-res' }, h('i', { 'aria-hidden': 'true' }, h('b')), h('span', { class: 'mono' }, nf.format(c.votes) + (c.votes === 1 ? ' voto' : ' votos')), c.winner ? h('span', { class: 'el-crown' }, e.result.tie ? 'Empate' : 'Venceu') : null) : null,
        voting ? h('div', { class: 'el-btns' },
          e.myVote ? (votedHere ? h('span', { class: 'el-mark' }, 'Seu voto') : null) : h('button', { class: 'btn btn-primary btn-sm', type: 'button', disabled: !e.canVote || isMe, title: isMe ? 'Não dá para votar em si' : '', onclick: confirmOnce('Votar', 'Confirmar voto', post('/api/elections/' + e.id + '/vote', { candId: c.userId }, 'Voto registrado.')) }, 'Votar'),
          e.myGuess ? (guessedHere ? h('span', { class: 'el-mark g' }, 'Seu palpite') : null) : h('button', { class: 'btn btn-secondary btn-sm', type: 'button', disabled: !e.canVote, onclick: confirmOnce('Vai vencer', 'Confirmar palpite', post('/api/elections/' + e.id + '/guess', { candId: c.userId }, 'Palpite registrado. Boa sorte.')) }, 'Vai vencer')) : null,
        done && guessedHere ? h('span', { class: 'el-mark g' }, 'Seu palpite') : null,
        d.canManage && e.phase === 'inscricoes' ? h('button', { class: 'fb-del', type: 'button', onclick: async () => { try { const r = await api('/api/elections/' + e.id + '/candidates/' + c.userId, { method: 'DELETE' }); replace(r.election); } catch (er) { toast(er.message); } } }, 'Tirar da eleição') : null);
    }) : [h('div', { class: 'empty' }, 'Ninguém se inscreveu ainda.')]);
    const status = voting ? [e.endsAt ? 'Fecha em ' + left(e.endsAt) : 'Fecha quando a equipe apurar', nf.format(e.totalVotes) + ' votos até agora'] : done ? ['Apurada em ' + dt(e.closedAt), nf.format(e.totalVotes) + ' votos, ' + nf.format(e.totalGuesses) + ' palpites'] : e.phase === 'inscricoes' ? [e.candidates.length + ' de 12 candidaturas'] : [];
    let mine = null;
    if (done && e.myGuess) mine = h('p', { class: 'el-you ' + (e.result.guessedRight ? 'ok' : '') }, e.result.guessedRight ? `Você acertou o palpite e ganhou ${e.bonus} GC.` : 'Seu palpite não venceu desta vez.');
    if (voting && e.whyNot) mine = h('p', { class: 'el-you' }, e.whyNot);
    if (voting && e.canVote) mine = h('p', { class: 'el-you' }, !e.myVote && !e.myGuess ? `Dê o seu voto e o seu palpite. Palpite certo vale ${e.bonus} GC. Os dois são finais.` : !e.myGuess ? `Falta o palpite: quem você acha que vence? Vale ${e.bonus} GC.` : !e.myVote ? 'Falta o seu voto.' : 'Voto e palpite feitos. O resultado aparece na apuração.');
    let apply = null;
    if (e.phase === 'inscricoes') {
      if (e.applied) apply = h('div', { class: 'row-gap' }, h('span', { class: 'el-mark' }, 'Você é candidato'), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: post('/api/elections/' + e.id + '/withdraw', {}, 'Candidatura retirada.') }, 'Desistir'));
      else { const p = h('input', { class: 'inp', maxlength: '280', placeholder: 'Por que votar em você? (até 280 letras)', 'aria-label': 'Sua proposta' }); apply = h('form', { class: 'inline-form', onsubmit: (ev) => { ev.preventDefault(); post('/api/elections/' + e.id + '/apply', { pitch: p.value }, 'Inscrição feita.')(); } }, p, h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Me candidatar')); }
    }
    let admin = null;
    if (d.canManage && (e.phase === 'inscricoes' || e.phase === 'votacao')) {
      const n = h('input', { class: 'inp', placeholder: 'Indicar pelo nome', 'aria-label': 'Nome para indicar', style: { maxWidth: '200px' } }), hrs = h('select', { class: 'inp', 'aria-label': 'Duração da votação', style: { width: 'auto' } }, [[0, 'Sem prazo'], [24, '24 h'], [72, '3 dias'], [168, '7 dias']].map(([v, t]) => h('option', { value: v }, t)));
      admin = h('div', { class: 'el-admin' }, h('b', null, 'Equipe'),
        e.phase === 'inscricoes' ? [h('form', { class: 'inline-form', onsubmit: (ev) => { ev.preventDefault(); post('/api/elections/' + e.id + '/candidates', { name: n.value }, 'Candidato indicado.')(); } }, n, h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Indicar')), hrs, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => post('/api/elections/' + e.id + '/phase', { to: 'votacao', hours: Number(hrs.value) }, 'Votação aberta.')() }, 'Abrir votação')] : null,
        e.phase === 'votacao' ? h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: confirmOnce('Apurar agora', 'Confirmar apuração', post('/api/elections/' + e.id + '/phase', { to: 'apurada' }, 'Apurada. Bônus pagos.')) }, 'Apurar agora') : null,
        h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: confirmOnce('Cancelar eleição', 'Confirmar cancelamento', post('/api/elections/' + e.id + '/phase', { to: 'cancelada' }, 'Eleição cancelada.')) }, 'Cancelar eleição'));
    }
    return h('article', { class: 'el-card ph-' + e.phase },
      h('header', { class: 'el-head' }, h('div', null, h('span', { class: 'el-ph' }, PH[e.phase]), h('h2', null, e.title), e.desc ? h('p', { class: 'muted' }, e.desc) : null),
        h('dl', { class: 'el-facts' }, h('div', null, h('dt', null, 'Palpite certo'), h('dd', { class: 'mono' }, e.bonus + ' GC')), h('div', null, h('dt', null, 'Quem vence'), h('dd', null, e.prize === 'mod' ? 'Selo eleito + cargo de mod' : 'Selo eleito + skin Holográfico')))),
      status.length ? h('p', { class: 'el-status' }, status.join('. ') + '.') : null, mine, cands, apply, admin);
  }
  function confirmOnce(label, c, fn) { return (ev) => { const b = ev.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = c; setTimeout(() => { if (b.isConnected) { b.dataset.c = ''; b.textContent = label; } }, 4000); return; } fn(); }; }
  function draw() {
    const creator = d.canManage ? (() => {
      const t = h('input', { class: 'inp', id: 'elt', maxlength: '80', placeholder: 'Ex.: Moderador do mês' }), x = h('input', { class: 'inp', id: 'elx', maxlength: '500', placeholder: 'O que está em jogo' }), b = h('input', { class: 'inp', id: 'elb', type: 'number', min: '0', max: '1000', value: '100' }), p = h('select', { class: 'inp', id: 'elp' }, h('option', { value: 'nenhum' }, 'Só o selo eleito'), h('option', { value: 'mod' }, 'Selo + cargo de moderador'));
      return h('details', { class: 'gcard el-new' }, h('summary', null, 'Nova eleição'), h('form', { class: 'vgap', onsubmit: async (ev) => { ev.preventDefault(); try { const r = await api('/api/elections', { method: 'POST', body: { title: t.value, desc: x.value, bonus: Number(b.value), prize: p.value } }); replace(r.election); toast('Eleição criada. Inscrições abertas.'); } catch (er) { toast(er.message); } } },
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', { for: 'elt' }, 'Título'), t), h('div', { class: 'field' }, h('label', { for: 'elx' }, 'Descrição'), x), h('div', { class: 'field' }, h('label', { for: 'elb' }, 'Bônus do palpite certo (GC)'), b), h('div', { class: 'field' }, h('label', { for: 'elp' }, 'Prêmio de quem vence'), p)),
        h('p', { class: 'muted' }, 'Cargo de moderador vira pedido na fila de aprovações depois da apuração. Contas criadas menos de 24 h antes de a votação abrir não votam.'), h('button', { class: 'btn btn-primary', type: 'submit' }, 'Criar e abrir inscrições')));
    })() : null;
    box.replaceChildren(creator, ...(d.elections.length ? d.elections.map(card) : [h('div', { class: 'empty' }, 'Nenhuma eleição por enquanto. Quando a equipe abrir uma, ela aparece aqui.')]));
  }
  wrap.replaceChildren(head, box); box.replaceChildren(loading()); await load();
};
});
})();
