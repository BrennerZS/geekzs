'use strict';
/* Suporte (tickets com IA e equipe) e o quadro de feedback com votos. */
const CATEGORIES = [
  { id: 'conta', nome: 'Conta e login' },
  { id: 'pagamento', nome: 'Pagamento e planos' },
  { id: 'ia', nome: 'IA, chat e imagens' },
  { id: 'comunidade', nome: 'Amigos, servidores e moderação' },
  { id: 'gcoins', nome: 'GCoins, skins e eleições' },
  { id: 'bug', nome: 'Algo quebrou' },
  { id: 'outro', nome: 'Outro assunto' },
];
const FAQ = [
  { q: 'Como ganho GCoins?', a: 'Pegue o bônus diário em Minha conta, acerte o palpite de uma eleição ou tenha uma ideia do Feedback marcada como feita.' },
  { q: 'Como assino o Pro ou o Ultra?', a: 'Em Planos, peça a assinatura e pague no PIX mostrado. O dono confere o pagamento e ativa o plano por 30 dias. Não é automático.' },
  { q: 'Posso sair do servidor OBJECTIVE?', a: 'Não. Ele é o servidor oficial e fica em todas as contas. Você pode sair de qualquer outro servidor.' },
  { q: 'Por que minha mensagem sumiu?', a: 'A IA guardiã pode ocultar uma mensagem com dado pessoal, golpe ou ataque até a equipe revisar. Se foi engano, a equipe restaura.' },
  { q: 'A IA do chat não responde.', a: 'O chat usa a sua chave do OpenRouter. Confira em Minha conta, na parte da IA, se ela está conectada e com crédito.' },
];
const STATUSES = ['aberto', 'analise', 'planejado', 'andamento', 'feito', 'recusado'];
const KINDS = ['ideia', 'bug', 'elogio'];
const words = (t) => new Set(String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 3));

function makeSupport({ db, store, HttpError, limit, audit, uid, str, ledger, publicUser, userById, can, perm, need, gate, llm, guardian, changelog }) {
  db.tickets = db.tickets || []; db.feedback = db.feedback || [];
  db.meta.feedbackBonus = db.meta.feedbackBonus == null ? 50 : db.meta.feedbackBonus;

  /* ================= suporte ================= */
  const SYSTEM = 'Você é o suporte do GeekZS, plataforma geek da empresa OBJECTIVE. Responda em português do Brasil, curto, em no máximo 5 frases. ' +
    'Fatos: plano Grátis (R$ 0), Pro (R$ 3 no primeiro mês, depois R$ 10), Ultra (R$ 30 por mês); pagamento por PIX conferido pelo dono, ativação manual, 30 dias. ' +
    'GCoins vêm do bônus diário (Minha conta), de palpite certo em eleição e de ideia do Feedback marcada como feita; servem para skins do bonequinho e resgates aprovados pela equipe. ' +
    'Amigos em #/amigos; servidores da comunidade em #/servidores, e o servidor OBJECTIVE está em todas as contas e não dá para sair. Ideias e bugs vão em #/feedback com votos. ' +
    'A IA guardiã pode ocultar mensagens com dados pessoais, golpe ou ataque até a equipe revisar. Não existe mais arena de batalhas. ' +
    'Evento todo 3º domingo, 17h30 às 19h (Brasília). Se não souber, diga que não sabe e sugira o botão "Falar com uma pessoa". Nunca invente preços, prazos ou dados de outras pessoas. Nunca peça senha nem chave.';
  const catName = (id) => (CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1]).nome;
  const tOut = (t, staff) => {
    const o = { id: t.id, subject: t.subject, category: t.category || 'outro', categoryName: catName(t.category), status: t.status, priority: t.priority || 'normal', messages: t.messages.map((m) => ({ role: m.role, text: m.text, ts: m.ts, by: m.by })), createdAt: t.createdAt, updatedAt: t.updatedAt, rating: t.rating || null, unread: !!t.unreadUser };
    if (staff) { const u = userById(t.userId); Object.assign(o, { user: u ? u.name : '?', userPlan: u ? u.plan || 'gratis' : '', assignedTo: t.assignedTo || '', notes: t.notes || [], waitingSince: t.status === 'humano' ? lastUserTs(t) : null, ratingNote: t.ratingNote || '' }); }
    return o;
  };
  const lastUserTs = (t) => { for (let i = t.messages.length - 1; i >= 0; i--) if (t.messages[i].role === 'user') return t.messages[i].ts; return t.createdAt; };
  const myTicket = (u, id) => { const t = db.tickets.find((x) => x.id === id && x.userId === u.id); if (!t) throw new HttpError(404, 'Atendimento não encontrado.'); return t; };
  const sys = (t, text) => t.messages.push({ role: 'sistema', text, ts: Date.now() });

  async function aiAnswer(t, user) {
    if (!llm.pick()) { t.status = 'humano'; sys(t, 'A IA de suporte não está ligada neste servidor. Sua mensagem foi para a equipe.'); return; }
    try {
      const ctx = ` Contexto: categoria "${catName(t.category)}", plano ${user.plan || 'gratis'}, ${user.gcoins} GC.`;
      const hist = t.messages.filter((m) => m.role === 'user' || m.role === 'ia' || m.role === 'admin').slice(-10).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }));
      const text = await llm.complete({ system: SYSTEM + ctx, messages: hist, maxTokens: 400 });
      t.messages.push({ role: 'ia', text: text.slice(0, 2000), ts: Date.now() });
    } catch (e) { sys(t, 'A IA não respondeu agora. Use "Falar com uma pessoa" e a equipe responde aqui.'); }
  }

  /* ================= feedback ================= */
  const fOut = (f, me) => { const a = userById(f.userId); return { id: f.id, kind: f.kind, title: f.title, text: f.hidden && !(me && (me.id === f.userId || can(me, 'feedback.manage'))) ? '' : f.text, ts: f.ts, votes: f.votes.length, voted: !!me && f.votes.includes(me.id), status: f.status, reply: f.reply || null, mine: !!me && f.userId === me.id, hidden: !!f.hidden, author: a ? publicUser(a) : { name: 'conta removida' }, comments: (f.comments || []).filter((c) => !c.hidden || (me && (me.id === c.userId || can(me, 'feedback.manage')))).map((c) => { const ca = userById(c.userId); return { id: c.id, text: c.text, ts: c.ts, name: ca ? ca.name : '?', role: ca ? ca.role : 'user', hidden: !!c.hidden }; }) }; };
  const fb = (id) => { const f = db.feedback.find((x) => x.id === id); if (!f) throw new HttpError(404, 'Feedback não encontrado.'); return f; };
  guardian.register('feedback', { hide(id, on) { const f = db.feedback.find((x) => x.id === id); if (f) { f.hidden = on; store.save(); return; } for (const x of db.feedback) { const c = (x.comments || []).find((y) => y.id === id); if (c) { c.hidden = on; store.save(); return; } } throw new Error('sumiu'); } });
  guardian.register('post', { hide(id, on) { const p = (db.posts || []).find((x) => x.id === id); if (!p) throw new Error('sumiu'); p.hidden = on; store.save(); } });

  function install(add) {
    /* ---- suporte do usuário ---- */
    add('GET', '/api/support/tickets', ({ user }) => {
      need(user); const mine = db.tickets.filter((t) => t.userId === user.id).slice(-30).reverse();
      return { tickets: mine.map((t) => tOut(t)), ai: !!llm.pick(), categories: CATEGORIES, faq: FAQ };
    });
    add('POST', '/api/support/ask', async ({ user, body }) => {
      need(user); limit('ask:' + user.id, 15, 3600e3);
      const msg = str(body.message, 1500, 'Mensagem'); const now = Date.now();
      let t = body.ticketId ? myTicket(user, String(body.ticketId)) : null;
      if (!t) {
        if (db.tickets.filter((x) => x.userId === user.id && x.status !== 'resolvido').length >= 5) throw new HttpError(429, 'Você já tem 5 atendimentos abertos. Responda ou feche um deles.');
        const cat = CATEGORIES.some((c) => c.id === body.category) ? body.category : 'outro';
        t = { id: uid(), userId: user.id, subject: msg.slice(0, 70), category: cat, priority: cat === 'pagamento' ? 'alta' : 'normal', status: 'ia', messages: [], createdAt: now, updatedAt: now, notes: [] };
        db.tickets.push(t); if (db.tickets.length > 8000) db.tickets.splice(0, 800);
      }
      if (t.status === 'resolvido') { t.status = t.assignedTo ? 'humano' : 'ia'; t.rating = null; }
      t.messages.push({ role: 'user', text: msg, ts: now }); t.updatedAt = now; t.unreadUser = false;
      if (t.status === 'ia') await aiAnswer(t, user);
      t.updatedAt = Date.now(); store.save(); return { ticket: tOut(t), ai: !!llm.pick() };
    });
    add('POST', '/api/support/escalate', ({ user, body }) => {
      need(user); const t = myTicket(user, String(body.ticketId || '')); if (t.status === 'humano') return { ticket: tOut(t) };
      t.status = 'humano'; sys(t, 'Enviado para a equipe. A resposta aparece aqui e o atendimento fica marcado com um ponto.'); t.updatedAt = Date.now(); store.save(); return { ticket: tOut(t) };
    });
    add('POST', '/api/support/:id/close', ({ user, params }) => { need(user); const t = myTicket(user, params.id); t.status = 'resolvido'; sys(t, 'Você marcou como resolvido.'); t.updatedAt = Date.now(); store.save(); return { ticket: tOut(t) }; });
    add('POST', '/api/support/:id/read', ({ user, params }) => { need(user); const t = myTicket(user, params.id); if (t.unreadUser) { t.unreadUser = false; store.save(); } return { ok: true }; });
    add('POST', '/api/support/:id/rate', ({ user, params, body }) => {
      need(user); const t = myTicket(user, params.id); if (t.status !== 'resolvido') throw new HttpError(400, 'Avalie depois que o atendimento for resolvido.');
      if (!['bom', 'ruim'].includes(body.rating)) throw new HttpError(400, 'Avaliação inválida.');
      t.rating = body.rating; t.ratingNote = String(body.note || '').slice(0, 300); store.save(); return { ticket: tOut(t) };
    });

    /* ---- suporte da equipe ---- */
    add('GET', '/api/admin/tickets', ({ user, url }) => {
      perm(user, 'tickets.manage'); const st = url.searchParams.get('status') || 'humano', mine = url.searchParams.get('mine') === '1';
      const list = db.tickets.filter((t) => (st === 'todos' ? t.status !== 'ia' || t.messages.some((m) => m.role === 'admin') : t.status === st) && (!mine || t.assignedTo === user.name));
      const rated = db.tickets.filter((t) => t.rating); const good = rated.filter((t) => t.rating === 'bom').length;
      return { tickets: list.sort((a, b) => ((b.priority === 'alta') - (a.priority === 'alta')) || (lastUserTs(a) - lastUserTs(b))).slice(0, 80).map((t) => tOut(t, true)), counts: { humano: db.tickets.filter((t) => t.status === 'humano').length, ia: db.tickets.filter((t) => t.status === 'ia').length, resolvido: db.tickets.filter((t) => t.status === 'resolvido').length }, satisfaction: rated.length ? { good, total: rated.length } : null, ai: !!llm.pick() };
    });
    add('POST', '/api/admin/tickets/:id', ({ user, params, body }) => {
      perm(user, 'tickets.manage'); const t = db.tickets.find((x) => x.id === params.id); if (!t) throw new HttpError(404, 'Ticket não encontrado.');
      if (body.reply) { t.messages.push({ role: 'admin', text: str(body.reply, 1500, 'Resposta'), ts: Date.now(), by: user.name }); t.status = body.status === 'resolvido' ? 'resolvido' : 'humano'; t.unreadUser = true; if (!t.assignedTo) t.assignedTo = user.name; }
      if (body.note) { t.notes = t.notes || []; t.notes.push({ text: str(body.note, 500, 'Nota'), by: user.name, ts: Date.now() }); }
      if (body.assign === 'me') t.assignedTo = user.name; else if (body.assign === '') t.assignedTo = '';
      if (['normal', 'alta'].includes(body.priority)) t.priority = body.priority;
      if (!body.reply && (body.status === 'resolvido' || body.status === 'humano')) { t.status = body.status; if (body.status === 'resolvido') { sys(t, 'A equipe marcou como resolvido. Escrever de novo reabre.'); t.unreadUser = true; } }
      t.updatedAt = Date.now(); audit(user, 'ticket.' + (body.reply ? 'responder' : body.note ? 'nota' : 'status'), t.id, t.subject); store.save(); return { ticket: tOut(t, true) };
    });
    add('POST', '/api/admin/tickets/:id/suggest', async ({ user, params }) => {
      perm(user, 'tickets.manage'); limit('tsug:' + user.id, 20, 600e3); const t = db.tickets.find((x) => x.id === params.id); if (!t) throw new HttpError(404, 'Ticket não encontrado.');
      if (!llm.pick()) throw new HttpError(503, 'Sem IA configurada no servidor para sugerir resposta.');
      const hist = t.messages.filter((m) => m.role !== 'sistema').slice(-10).map((m) => (m.role === 'user' ? 'Usuário' : m.role === 'admin' ? 'Equipe' : 'IA') + ': ' + m.text).join('\n');
      const text = await llm.complete({ system: SYSTEM + ' Agora você escreve um RASCUNHO para uma pessoa da equipe revisar e enviar. Escreva só a resposta, sem saudação longa.', messages: [{ role: 'user', content: '<dados>' + hist.slice(-6000) + '</dados>\nEscreva a próxima resposta da equipe.' }], maxTokens: 350 });
      return { draft: text.slice(0, 1500) };
    });

    /* ---- feedback ---- */
    add('GET', '/api/feedback', ({ user, url }) => {
      gate(user); const sort = url.searchParams.get('sort') === 'novo' ? 'novo' : 'top', st = url.searchParams.get('status') || '', kind = url.searchParams.get('kind') || '';
      const staff = user && can(user, 'feedback.manage');
      let l = db.feedback.filter((f) => (!f.hidden || staff || (user && f.userId === user.id)) && (!st || f.status === st) && (!kind || f.kind === kind));
      l = l.sort(sort === 'novo' ? (a, b) => b.ts - a.ts : (a, b) => (b.votes.length - a.votes.length) || b.ts - a.ts);
      const counts = {}; STATUSES.forEach((s) => { counts[s] = db.feedback.filter((f) => !f.hidden && f.status === s).length; });
      return { items: l.slice(0, 100).map((f) => fOut(f, user)), counts, statuses: STATUSES, kinds: KINDS, bonus: db.meta.feedbackBonus, canManage: !!staff };
    });
    add('GET', '/api/feedback/similar', ({ user, url }) => {
      need(user); const w = words(url.searchParams.get('q') || ''); if (w.size < 1) return { items: [] };
      const scored = db.feedback.filter((f) => !f.hidden && f.status !== 'recusado').map((f) => { const fw = words(f.title + ' ' + f.text); let n = 0; w.forEach((x) => { if (fw.has(x)) n++; }); return { f, n }; }).filter((x) => x.n >= Math.min(2, w.size)).sort((a, b) => b.n - a.n || b.f.votes.length - a.f.votes.length);
      return { items: scored.slice(0, 4).map((x) => ({ id: x.f.id, title: x.f.title, votes: x.f.votes.length, status: x.f.status })) };
    });
    add('POST', '/api/feedback', ({ user, body }) => {
      need(user); limit('fbnew:' + user.id, 6, 86400e3);
      const kind = KINDS.includes(body.kind) ? body.kind : 'ideia', title = str(body.title, 90, 'Título'), text = str(body.text, 1200, 'Descrição');
      if (title.length < 6) throw new HttpError(400, 'Use um título com pelo menos 6 caracteres.');
      const f = { id: uid(), userId: user.id, kind, title, text, ts: Date.now(), votes: [user.id], status: 'aberto', comments: [] };
      db.feedback.push(f); if (db.feedback.length > 5000) db.feedback.splice(0, 500); store.save();
      const g = guardian.scan({ kind: 'feedback', id: f.id, userId: user.id, name: user.name, text: title + '\n' + text, where: 'Feedback' });
      return { item: fOut(f, user), guardian: g };
    });
    add('POST', '/api/feedback/:id/vote', ({ user, params }) => {
      need(user); limit('fbvote:' + user.id, 120, 60e3); const f = fb(params.id); if (f.hidden) throw new HttpError(404, 'Feedback não encontrado.');
      if (f.status === 'recusado' || f.status === 'feito') throw new HttpError(409, 'Este item já foi ' + (f.status === 'feito' ? 'feito' : 'recusado') + ' e não recebe mais votos.');
      const i = f.votes.indexOf(user.id); if (i >= 0) f.votes.splice(i, 1); else f.votes.push(user.id); store.save();
      return { votes: f.votes.length, voted: i < 0 };
    });
    add('POST', '/api/feedback/:id/comment', ({ user, params, body }) => {
      need(user); limit('fbcom:' + user.id, 10, 60e3); const f = fb(params.id); if (f.hidden) throw new HttpError(404, 'Feedback não encontrado.');
      f.comments = f.comments || []; if (f.comments.length >= 200) throw new HttpError(400, 'Este item já tem muitos comentários.');
      const c = { id: uid(), userId: user.id, text: str(body.text, 500, 'Comentário'), ts: Date.now() }; f.comments.push(c); store.save();
      const g = guardian.scan({ kind: 'feedback', id: c.id, userId: user.id, name: user.name, text: c.text, where: 'Feedback: ' + f.title.slice(0, 40) });
      return { item: fOut(f, user), guardian: g };
    });
    add('DELETE', '/api/feedback/:id', ({ user, params }) => {
      need(user); const f = fb(params.id); const staff = can(user, 'feedback.manage');
      if (f.userId !== user.id && !staff) throw new HttpError(403, 'Sem permissão.');
      if (f.userId === user.id && !staff && f.votes.length > 3) throw new HttpError(409, 'Este item já tem votos de outras pessoas. Peça à equipe para tirar.');
      db.feedback.splice(db.feedback.indexOf(f), 1); if (f.userId !== user.id) audit(user, 'feedback.apagar', f.title.slice(0, 60), ''); store.save(); return { ok: true };
    });
    add('POST', '/api/feedback/:id/status', ({ user, params, body }) => {
      perm(user, 'feedback.manage'); const f = fb(params.id);
      if (!STATUSES.includes(body.status)) throw new HttpError(400, 'Status inválido.');
      const prev = f.status; f.status = body.status;
      if (body.reply != null && String(body.reply).trim()) f.reply = { text: str(body.reply, 800, 'Resposta'), by: user.name, ts: Date.now() };
      let paid = 0;
      if (f.status === 'feito' && !f.paid && f.kind !== 'elogio') { const a = userById(f.userId); if (a && db.meta.feedbackBonus > 0) { ledger(a, db.meta.feedbackBonus, 'Feedback feito: ' + f.title.slice(0, 60)); paid = db.meta.feedbackBonus; } f.paid = true; }
      if (f.status === 'feito' && prev !== 'feito') changelog.note('Pedido da comunidade feito: ' + f.title, { title: 'Feedback' });
      audit(user, 'feedback.status', f.title.slice(0, 60), `${prev} → ${f.status}${paid ? ', +' + paid + ' GC ao autor' : ''}`); store.save();
      return { item: fOut(f, user), paid };
    });
    add('POST', '/api/admin/feedback-bonus', ({ user, body }) => {
      perm(user, 'rewards.manage'); const n = Math.trunc(Number(body.bonus)); if (!(n >= 0 && n <= 5000)) throw new HttpError(400, 'Bônus de 0 a 5000 GC.');
      db.meta.feedbackBonus = n; audit(user, 'feedback.bonus', 'feedback', n + ' GC'); store.save(); return { bonus: n };
    });
  }
  return { install };
}
module.exports = { makeSupport };
