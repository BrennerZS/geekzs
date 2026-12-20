'use strict';
/* Lote 3: amizades, servidores da comunidade, sugestões com votos e o Guardião (regras fixas + registro).
   Tudo validado no servidor. O Guardião NÃO é IA: são regras fixas e transparentes; a revisão por IA de ações de admin continua em security.js. */
const MAX_TEXT = 500;
const FB_KINDS = ['sugestao', 'bug', 'elogio'];
const FB_STATUS = ['aberta', 'analise', 'planejada', 'feita', 'recusada'];
const SRV_ROLES = ['dono', 'vice', 'admin', 'mod', 'membro'];

function makeSocial({ db, store, HttpError, limit, audit, uid, userById, live, can, ledger }) {
  db.friends = db.friends || []; db.servers = db.servers || []; db.smsgs = db.smsgs || []; db.feedback = db.feedback || []; db.guardLog = db.guardLog || []; db.ratings = db.ratings || [];
  db.meta.smsgSeq = db.meta.smsgSeq || 0;
  const now = () => Date.now();
  const clean = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const isOnline = (id) => { const p = live.presence.get(id); return !!(p && now() - p.ts < live.ONLINE_MS); };

  /* ---------- Guardião ---------- */
  function glog(type, user, detail, extra = {}) {
    db.guardLog.push({ id: uid(), ts: now(), type, userId: user ? user.id : '', name: user ? user.name : '', detail: String(detail).slice(0, 200), ...extra });
    if (db.guardLog.length > 2000) db.guardLog.splice(0, db.guardLog.length - 2000);
  }
  /* 5 mensagens bloqueadas em 10 min = silêncio automático de 10 min (equipe é isenta). Fica registrado e a equipe pode liberar. */
  function onBlock(user, where, why, text) {
    glog('bloqueio', user, where + ': ' + why, { text: String(text || '').slice(0, 120) });
    const since = now() - 10 * 60e3;
    const n = db.guardLog.filter((e) => e.type === 'bloqueio' && e.userId === user.id && e.ts > since).length;
    if (n >= 5 && !(user.liveMuteUntil > now())) { user.liveMuteUntil = now() + 10 * 60e3; glog('silencio-auto', user, 'Silenciado por 10 min depois de ' + n + ' mensagens bloqueadas.'); store.save(); }
    store.save();
  }
  const staffMsgGuard = (u, text) => live.guard(u, text);

  /* ---------- Servidores ---------- */
  const OBJ_ID = 'objective';
  function ensureObjective() {
    let s = db.servers.find((x) => x.id === OBJ_ID);
    if (!s) { s = { id: OBJ_ID, name: 'OBJECTIVE', desc: 'Servidor oficial da OBJECTIVE, empresa que criou o GeekZS. Avisos, novidades e conversa com a equipe.', system: true, public: true, ownerId: '', members: [], channels: [{ id: 'avisos', name: 'avisos', write: 'staff' }, { id: 'geral', name: 'geral', write: 'all' }, { id: 'suporte', name: 'suporte', write: 'all' }], createdAt: now(), code: 'OBJECTIVE' }; db.servers.unshift(s); store.save(); }
    return s;
  }
  const srv = (id) => { const s = db.servers.find((x) => x.id === id); if (!s) throw new HttpError(404, 'Servidor não encontrado.'); return s; };
  const memberOf = (s, u) => s.system ? true : s.members.some((m) => m.u === u.id);
  /* cargo no servidor: no OBJECTIVE vem do cargo do site; nos outros, do que o dono definiu */
  function roleIn(s, u) {
    if (s.system) return { owner: 'dono', vice: 'vice', admin: 'admin', mod: 'mod' }[u.role] || 'membro';
    const m = s.members.find((x) => x.u === u.id); return m ? m.role : null;
  }
  const canModerate = (s, u) => can(u, 'servers.moderate') || ['dono', 'vice', 'admin', 'mod'].includes(roleIn(s, u) || '');
  const canManage = (s, u) => !s.system && (s.ownerId === u.id || can(u, 'servers.moderate')) || (s.system && can(u, 'live.manage'));
  const sOut = (s, u) => ({ id: s.id, name: s.name, desc: s.desc, system: !!s.system, public: !!s.public, members: s.system ? db.users.filter((x) => !x.banned).length : s.members.length, joined: memberOf(s, u), myRole: memberOf(s, u) ? roleIn(s, u) : null, channels: s.channels.map((c) => ({ id: c.id, name: c.name, write: c.write })), ownerName: s.ownerId ? (userById(s.ownerId) || {}).name || '?' : 'OBJECTIVE', code: s.ownerId === u.id || can(u, 'servers.moderate') ? s.code : undefined });
  const newCode = () => uid().replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase();

  function chanOf(s, id) { const c = s.channels.find((x) => x.id === id); if (!c) throw new HttpError(404, 'Canal não encontrado.'); return c; }
  const mOut = (m) => ({ id: m.id, seq: m.seq, uid: m.userId, name: m.name, role: m.role, text: m.del ? '' : m.text, del: !!m.del, ts: m.ts });

  function install(add, need, perm) {
    ensureObjective();

    /* ===== amizades ===== */
    const fr = (a, b) => db.friends.find((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a));
    const blockedEither = (x, y) => (Array.isArray(x.blocked) && x.blocked.includes(y.id)) || (Array.isArray(y.blocked) && y.blocked.includes(x.id));
    const fOut = (f, u) => { const oid = f.a === u.id ? f.b : f.a; const o = userById(oid); return { id: f.id, status: f.status, incoming: f.status === 'pendente' && f.to === u.id, user: o ? { id: o.id, name: o.name, role: o.role, level: undefined, online: isOnline(o.id) } : { id: oid, name: 'conta removida', role: 'user', online: false }, since: f.ts }; };
    add('GET', '/api/friends', ({ user }) => {
      need(user); live.touch(user, 'amigos');
      const mine = db.friends.filter((f) => f.a === user.id || f.b === user.id).map((f) => fOut(f, user));
      return { friends: mine.filter((x) => x.status === 'aceito').sort((a, b) => Number(b.user.online) - Number(a.user.online) || a.user.name.localeCompare(b.user.name)), incoming: mine.filter((x) => x.incoming), outgoing: mine.filter((x) => x.status === 'pendente' && !x.incoming), max: 100 };
    });
    add('POST', '/api/friends/request', ({ user, body }) => {
      need(user); limit('frreq:' + user.id, 15, 3600e3);
      const o = userById(String(body.userId || '')) || db.users.find((u) => u.name.toLowerCase() === clean(body.name, 24).toLowerCase());
      if (!o || o.banned) throw new HttpError(404, 'Não achei essa conta.'); if (o.id === user.id) throw new HttpError(400, 'Você não pode adicionar a si mesmo.');
      if (blockedEither(user, o)) throw new HttpError(403, 'Não é possível enviar este pedido.');
      const ex = fr(user.id, o.id);
      if (ex) { if (ex.status === 'aceito') throw new HttpError(409, 'Vocês já são amigos.'); if (ex.to === user.id) { ex.status = 'aceito'; ex.ts = now(); store.save(); return { friend: fOut(ex, user), autoAccepted: true }; } throw new HttpError(409, 'Pedido já enviado. Aguarde a resposta.'); }
      if (db.friends.filter((f) => (f.a === user.id || f.b === user.id) && f.status === 'aceito').length >= 100) throw new HttpError(400, 'Limite de 100 amigos.');
      if (db.friends.filter((f) => f.a === user.id && f.status === 'pendente').length >= 30) throw new HttpError(400, 'Muitos pedidos pendentes. Espere respostas.');
      const f = { id: uid(), a: user.id, b: o.id, to: o.id, status: 'pendente', ts: now() }; db.friends.push(f); store.save(); return { friend: fOut(f, user) };
    });
    const frMine = (user, id) => { const f = db.friends.find((x) => x.id === id && (x.a === user.id || x.b === user.id)); if (!f) throw new HttpError(404, 'Pedido não encontrado.'); return f; };
    add('POST', '/api/friends/:id/accept', ({ user, params }) => { need(user); const f = frMine(user, params.id); if (f.status !== 'pendente' || f.to !== user.id) throw new HttpError(400, 'Só quem recebeu pode aceitar.'); f.status = 'aceito'; f.ts = now(); store.save(); return { friend: fOut(f, user) }; });
    add('POST', '/api/friends/:id/remove', ({ user, params }) => { need(user); const f = frMine(user, params.id); db.friends.splice(db.friends.indexOf(f), 1); store.save(); return { ok: true }; });

    /* ===== servidores ===== */
    add('GET', '/api/servers', ({ user }) => {
      need(user); live.touch(user, 'servidores');
      const mine = db.servers.filter((s) => memberOf(s, user)).map((s) => sOut(s, user));
      const open = db.servers.filter((s) => s.public && !memberOf(s, user)).sort((a, b) => b.members.length - a.members.length).slice(0, 30).map((s) => sOut(s, user));
      return { mine, open, limits: { create: 3, join: 15 } };
    });
    add('POST', '/api/servers', ({ user, body }) => {
      need(user); limit('srvnew:' + user.id, 5, 3600e3);
      const name = clean(body.name, 32); if (name.length < 3) throw new HttpError(400, 'Nome com 3 a 32 caracteres.');
      if (/objective|geekzs/i.test(name) && !can(user, 'servers.moderate')) throw new HttpError(400, 'Esse nome é reservado.');
      if (db.servers.some((s) => s.name.toLowerCase() === name.toLowerCase())) throw new HttpError(409, 'Já existe um servidor com esse nome.');
      if (db.servers.filter((s) => s.ownerId === user.id).length >= 3) throw new HttpError(400, 'Você pode criar até 3 servidores.');
      const why = staffMsgGuard(user, name); if (why && !/repetida/.test(why)) throw new HttpError(400, why);
      const s = { id: uid(), name, desc: clean(body.desc, 200), system: false, public: body.public !== false, ownerId: user.id, members: [{ u: user.id, role: 'dono', ts: now() }], channels: [{ id: 'avisos', name: 'avisos', write: 'staff' }, { id: 'geral', name: 'geral', write: 'all' }], createdAt: now(), code: newCode() };
      db.servers.push(s); audit(user, 'servidor.criar', name, ''); store.save(); return { server: sOut(s, user) };
    });
    add('POST', '/api/servers/join', ({ user, body }) => {
      need(user); limit('srvjoin:' + user.id, 20, 3600e3);
      const s = db.servers.find((x) => x.id === body.id || x.code === clean(body.code, 12).toUpperCase()); if (!s || (!s.public && s.code !== clean(body.code, 12).toUpperCase())) throw new HttpError(404, 'Servidor não encontrado ou código inválido.');
      if (memberOf(s, user)) throw new HttpError(409, 'Você já está neste servidor.');
      if (s.banned && s.banned.includes(user.id)) throw new HttpError(403, 'Você foi removido deste servidor.');
      if (db.servers.filter((x) => !x.system && memberOf(x, user)).length >= 15) throw new HttpError(400, 'Limite de 15 servidores.');
      s.members.push({ u: user.id, role: 'membro', ts: now() }); store.save(); return { server: sOut(s, user) };
    });
    add('POST', '/api/servers/:id/leave', ({ user, params }) => {
      need(user); const s = srv(params.id); if (s.system) throw new HttpError(400, 'O servidor OBJECTIVE é de todos e não dá para sair.');
      if (!memberOf(s, user)) throw new HttpError(400, 'Você não está neste servidor.'); if (s.ownerId === user.id) throw new HttpError(400, 'O dono não pode sair. Apague o servidor ou passe a posse.');
      s.members = s.members.filter((m) => m.u !== user.id); store.save(); return { ok: true };
    });
    add('POST', '/api/servers/:id/delete', ({ user, params }) => {
      need(user); const s = srv(params.id); if (s.system) throw new HttpError(403, 'O servidor oficial não pode ser apagado.'); if (s.ownerId !== user.id && !can(user, 'servers.moderate')) throw new HttpError(403, 'Só o dono do servidor apaga.');
      db.servers.splice(db.servers.indexOf(s), 1); db.smsgs = db.smsgs.filter((m) => m.server !== s.id); audit(user, 'servidor.apagar', s.name, ''); store.save(); return { ok: true };
    });
    add('GET', '/api/servers/:id', ({ user, params }) => {
      need(user); const s = srv(params.id); if (!memberOf(s, user)) throw new HttpError(403, 'Entre no servidor para ver.'); live.touch(user, 'srv:' + s.id);
      const ids = s.system ? db.users.filter((u) => !u.banned && isOnline(u.id)).map((u) => u.id) : s.members.map((m) => m.u);
      const members = ids.map((id) => userById(id)).filter(Boolean).filter((u) => !u.banned).map((u) => ({ id: u.id, name: u.name, role: roleIn(s, u), online: isOnline(u.id) })).sort((a, b) => Number(b.online) - Number(a.online) || SRV_ROLES.indexOf(a.role) - SRV_ROLES.indexOf(b.role)).slice(0, 100);
      return { server: sOut(s, user), members, canModerate: canModerate(s, user), canManage: canManage(s, user), membersNote: s.system ? 'Mostrando quem está online agora; todo mundo do GeekZS faz parte.' : '' };
    });
    add('POST', '/api/servers/:id/member/:uid', ({ user, params, body }) => {
      need(user); const s = srv(params.id); if (s.system) throw new HttpError(400, 'No servidor oficial os cargos vêm do cargo no site.');
      if (!canManage(s, user)) throw new HttpError(403, 'Só o dono do servidor gerencia membros.');
      const m = s.members.find((x) => x.u === params.uid); if (!m) throw new HttpError(404, 'Membro não encontrado.'); if (m.role === 'dono') throw new HttpError(403, 'Não dá para mudar o dono.');
      if (body.action === 'kick') { s.members = s.members.filter((x) => x !== m); s.banned = Array.isArray(s.banned) ? s.banned : []; if (body.ban) s.banned.push(m.u); }
      else if (body.action === 'role' && ['mod', 'membro'].includes(body.role)) m.role = body.role; else throw new HttpError(400, 'Ação inválida.');
      store.save(); return { ok: true };
    });
    add('GET', '/api/servers/:id/:ch/messages', ({ user, params, url }) => {
      need(user); const s = srv(params.id); if (!memberOf(s, user)) throw new HttpError(403, 'Entre no servidor para ver.'); const c = chanOf(s, params.ch); live.touch(user, 'srv:' + s.id);
      const after = Math.max(0, Number(url.searchParams.get('after')) || 0); let l = db.smsgs.filter((m) => m.server === s.id && m.ch === c.id && m.seq > after); l = after ? l.slice(0, 100) : l.slice(-60);
      const removed = after ? db.smsgs.filter((m) => m.server === s.id && m.ch === c.id && m.del && m.delSeq > after && m.seq <= after).map((m) => m.id) : [];
      return { msgs: l.map(mOut), removed, seq: db.meta.smsgSeq, canWrite: c.write === 'all' || canModerate(s, user), mutedUntil: user.liveMuteUntil > now() ? user.liveMuteUntil : 0 };
    });
    add('POST', '/api/servers/:id/:ch/send', ({ user, params, body }) => {
      need(user); const s = srv(params.id); if (!memberOf(s, user)) throw new HttpError(403, 'Entre no servidor para escrever.'); const c = chanOf(s, params.ch);
      limit('srvsend:' + user.id, 6, 10e3); if (user.liveMuteUntil > now()) throw new HttpError(403, 'Você está silenciado no momento.');
      if (c.write === 'staff' && !canModerate(s, user)) throw new HttpError(403, 'Só a moderação escreve neste canal.');
      const text = clean(body.text, MAX_TEXT + 1); if (!text) throw new HttpError(400, 'Escreva algo.'); if (text.length > MAX_TEXT) throw new HttpError(400, 'Máximo de ' + MAX_TEXT + ' caracteres.');
      const why = staffMsgGuard(user, text); if (why) { onBlock(user, 'servidor ' + s.name, why, text); throw new HttpError(400, why); }
      const m = { id: uid(), seq: ++db.meta.smsgSeq, server: s.id, ch: c.id, userId: user.id, name: user.name, role: roleIn(s, user) === 'membro' ? '' : roleIn(s, user), text, ts: now() };
      db.smsgs.push(m); if (db.smsgs.length > 6000) db.smsgs.splice(0, db.smsgs.length - 6000); store.save(); return { msg: mOut(m) };
    });
    add('POST', '/api/servers/:id/:ch/delete/:mid', ({ user, params }) => {
      need(user); const s = srv(params.id); if (!canModerate(s, user)) throw new HttpError(403, 'Sem permissão de moderação neste servidor.');
      const m = db.smsgs.find((x) => x.id === params.mid && x.server === s.id && x.ch === params.ch); if (!m) throw new HttpError(404, 'Mensagem não encontrada.');
      m.del = true; m.delSeq = ++db.meta.smsgSeq; audit(user, 'servidor.apagar-msg', m.name, s.name + ': ' + m.text.slice(0, 60)); store.save(); return { ok: true };
    });

    /* ===== sugestões ===== */
    const fbOut = (f, u, full) => ({ id: f.id, kind: f.kind, title: f.title, body: full ? f.body : f.body.slice(0, 160), status: f.status, answer: f.answer || '', answerBy: f.answerBy || '', author: f.name, mine: f.userId === u.id, votes: f.votes.length, voted: f.votes.includes(u.id), comments: f.comments.length, ts: f.ts, ...(full ? { thread: f.comments.map((c) => ({ id: c.id, name: c.name, role: c.role, text: c.text, ts: c.ts })) } : {}) });
    add('GET', '/api/feedback', ({ user, url }) => {
      need(user); const st = url.searchParams.get('status') || '', k = url.searchParams.get('kind') || '', sort = url.searchParams.get('sort') === 'novas' ? 'novas' : 'votos';
      let l = db.feedback.filter((f) => (!st || f.status === st) && (!k || f.kind === k)); l = l.sort((a, b) => sort === 'novas' ? b.ts - a.ts : b.votes.length - a.votes.length || b.ts - a.ts).slice(0, 100);
      const count = {}; FB_STATUS.forEach((s) => { count[s] = db.feedback.filter((f) => f.status === s).length; });
      return { items: l.map((f) => fbOut(f, user)), count, total: db.feedback.length, canManage: can(user, 'feedback.manage') };
    });
    add('POST', '/api/feedback', ({ user, body }) => {
      need(user); limit('fbnew:' + user.id, 5, 3600e3); if (user.liveMuteUntil > now()) throw new HttpError(403, 'Você está silenciado no momento.');
      const kind = FB_KINDS.includes(body.kind) ? body.kind : 'sugestao', title = clean(body.title, 80), text = String(body.body == null ? '' : body.body).replace(/[ \t]+/g, ' ').trim().slice(0, 800);
      if (title.length < 5) throw new HttpError(400, 'Título com pelo menos 5 caracteres.'); if (text.length < 10) throw new HttpError(400, 'Descreva com pelo menos 10 caracteres.');
      const bad = (db.meta.settings.bannedWords || []).find((w) => w && (title + ' ' + text).toLowerCase().includes(w)); if (bad) throw new HttpError(400, 'O texto tem um termo bloqueado pela moderação.');
      const dup = db.feedback.find((f) => f.title.toLowerCase() === title.toLowerCase() && f.status !== 'recusada'); if (dup) throw new HttpError(409, 'Já existe uma sugestão com esse título. Vote nela: ' + dup.title);
      const f = { id: uid(), userId: user.id, name: user.name, kind, title, body: text, status: 'aberta', votes: [user.id], comments: [], ts: now() }; db.feedback.push(f); store.save(); return { item: fbOut(f, user, true) };
    });
    const fb = (id) => { const f = db.feedback.find((x) => x.id === id); if (!f) throw new HttpError(404, 'Sugestão não encontrada.'); return f; };
    add('GET', '/api/feedback/:id', ({ user, params }) => { need(user); return { item: fbOut(fb(params.id), user, true) }; });
    add('POST', '/api/feedback/:id/vote', ({ user, params }) => {
      need(user); limit('fbvote:' + user.id, 40, 60e3); const f = fb(params.id); const i = f.votes.indexOf(user.id); if (i >= 0) f.votes.splice(i, 1); else f.votes.push(user.id); store.save(); return { votes: f.votes.length, voted: i < 0 };
    });
    add('POST', '/api/feedback/:id/comment', ({ user, params, body }) => {
      need(user); limit('fbcom:' + user.id, 10, 60e3); if (user.liveMuteUntil > now()) throw new HttpError(403, 'Você está silenciado no momento.'); const f = fb(params.id);
      const text = clean(body.text, 400); if (text.length < 2) throw new HttpError(400, 'Escreva um comentário.'); const why = staffMsgGuard(user, text); if (why) { onBlock(user, 'sugestão', why, text); throw new HttpError(400, why); }
      if (f.comments.length >= 200) throw new HttpError(400, 'Limite de comentários atingido.');
      f.comments.push({ id: uid(), userId: user.id, name: user.name, role: live.badge(user), text, ts: now() }); store.save(); return { item: fbOut(f, user, true) };
    });
    add('POST', '/api/feedback/:id/status', ({ user, params, body }) => {
      perm(user, 'feedback.manage'); const f = fb(params.id); if (!FB_STATUS.includes(body.status)) throw new HttpError(400, 'Status inválido.');
      const was = f.status; f.status = body.status; if (typeof body.answer === 'string') { f.answer = clean(body.answer, 400); f.answerBy = user.name; }
      if (f.status === 'feita' && was !== 'feita' && !f.rewarded) { const a = userById(f.userId); if (a && !a.banned && f.kind === 'sugestao') { ledger(a, 50, 'Sugestão implementada: ' + f.title.slice(0, 40)); f.rewarded = true; } }
      audit(user, 'sugestao.status', f.title.slice(0, 40), was + ' → ' + f.status); store.save(); return { item: fbOut(f, user, true) };
    });
    add('POST', '/api/feedback/:id/delete', ({ user, params }) => {
      need(user); const f = fb(params.id); if (f.userId !== user.id && !can(user, 'feedback.manage')) throw new HttpError(403, 'Só quem escreveu ou a equipe apaga.');
      db.feedback.splice(db.feedback.indexOf(f), 1); if (f.userId !== user.id) audit(user, 'sugestao.apagar', f.title.slice(0, 40), ''); store.save(); return { ok: true };
    });

    /* ===== avaliação do site: 1 por conta, editável ===== */
    const rSummary = (u) => { const l = db.ratings, n = l.length, dist = [0, 0, 0, 0, 0]; l.forEach((r) => { dist[r.stars - 1]++; }); const mine = l.find((r) => r.userId === u.id);
      return { count: n, avg: n ? Math.round(l.reduce((a, r) => a + r.stars, 0) / n * 10) / 10 : 0, dist, mine: mine ? { stars: mine.stars, text: mine.text } : null, recent: l.filter((r) => r.text).sort((a, b) => b.ts - a.ts).slice(0, 8).map((r) => ({ name: r.name, stars: r.stars, text: r.text, ts: r.ts })) }; };
    add('GET', '/api/ratings', ({ user }) => { need(user); return rSummary(user); });
    add('POST', '/api/ratings', ({ user, body }) => {
      need(user); limit('rate:' + user.id, 10, 3600e3); const stars = Math.round(Number(body.stars)); if (!(stars >= 1 && stars <= 5)) throw new HttpError(400, 'Escolha de 1 a 5 estrelas.');
      const text = clean(body.text, 300); if (text) { if (user.liveMuteUntil > now()) throw new HttpError(403, 'Você está silenciado no momento.'); const why = staffMsgGuard(user, text); if (why) { onBlock(user, 'avaliação', why, text); throw new HttpError(400, why); } }
      let r = db.ratings.find((x) => x.userId === user.id); if (r) { r.stars = stars; r.text = text; r.ts = now(); r.name = user.name; } else db.ratings.push({ userId: user.id, name: user.name, stars, text, ts: now() });
      store.save(); return rSummary(user);
    });

    /* ===== Guardião e central da equipe ===== */
    add('GET', '/api/guardian', ({ user }) => {
      perm(user, 'guardian.view'); const day = now() - 864e5, log = db.guardLog;
      const central = { users: db.users.length, banned: db.users.filter((u) => u.banned).length, online: live.online().length, servers: db.servers.length, friendsPairs: db.friends.filter((f) => f.status === 'aceito').length, feedbackOpen: db.feedback.filter((f) => f.status === 'aberta' || f.status === 'analise').length, reportsOpen: db.reports.filter((r) => !r.done).length, pendingApprovals: (db.approvals || []).filter((a) => a.status === 'pendente').length, blocked24h: log.filter((e) => e.type === 'bloqueio' && e.ts > day).length, autoMutes24h: log.filter((e) => e.type === 'silencio-auto' && e.ts > day).length, muted: db.users.filter((u) => u.liveMuteUntil > now()).length };
      const top = {}; log.filter((e) => e.type === 'bloqueio' && e.ts > day).forEach((e) => { top[e.name] = (top[e.name] || 0) + 1; });
      return { central, events: log.slice(-80).reverse(), repeat: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, n]) => ({ name, n })), rules: ['Mais de um link por mensagem', 'Repetir o mesmo caractere 10 vezes ou mais', 'Texto longo todo em maiúsculas', 'Mesma mensagem repetida em 30 segundos', 'Termos da lista de bloqueio da moderação', '5 bloqueios em 10 minutos: silêncio automático de 10 minutos (equipe isenta)', 'Ações de admin: revisão pela IA de segurança quando há IA configurada; sem IA, regras fixas'] };
    });
    add('POST', '/api/guardian/unmute/:id', ({ user, params }) => { perm(user, 'guardian.view'); perm(user, 'live.moderate'); const t = userById(params.id); if (!t) throw new HttpError(404, 'Usuário não encontrado.'); t.liveMuteUntil = 0; glog('liberado', t, 'Liberado por ' + user.name); audit(user, 'guardiao.liberar', t.name, ''); store.save(); return { ok: true }; });
  }
  return { install, onBlock, glog, ensureObjective };
}
module.exports = { makeSocial };
