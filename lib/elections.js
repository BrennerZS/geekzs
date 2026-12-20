'use strict';
/* Eleições com palpite.
   Fases: inscrições → votação → apurada (ou cancelada).
   Cada conta vota uma vez e dá um palpite de quem vai vencer. O placar fica escondido até a apuração,
   e quem acertou o palpite ganha um bônus em GCoins. Quem vence ganha o selo "eleito" (libera a skin Holográfico)
   e, se a eleição valer cargo, vira pedido de promoção a moderador na fila de aprovações.
   Contra contas criadas só para votar: a conta precisa existir 24 h antes de a votação abrir. */
const PHASES = ['inscricoes', 'votacao', 'apurada', 'cancelada'];
const MIN_AGE = 24 * 3600e3;

function makeElections({ db, store, HttpError, limit, audit, uid, str, ledger, publicUser, userById, perm, need, can, changelog, guardian }) {
  db.elections = db.elections || [];
  const el = (id) => { const e = db.elections.find((x) => x.id === id); if (!e) throw new HttpError(404, 'Eleição não encontrada.'); return e; };
  const eligible = (e, u) => !u.banned && e.votingStartedAt && u.createdAt <= e.votingStartedAt - MIN_AGE;
  const whyNot = (e, u) => (!e.votingStartedAt ? '' : u.createdAt > e.votingStartedAt - MIN_AGE ? 'Sua conta precisa ter sido criada pelo menos 24 h antes de a votação abrir.' : '');
  function out(e, u) {
    const shown = e.phase === 'apurada';
    const tally = {}; if (shown) e.votes.forEach((v) => { tally[v.candId] = (tally[v.candId] || 0) + 1; });
    const myVote = e.votes.find((v) => v.userId === u.id), myGuess = e.guesses.find((g) => g.userId === u.id);
    return {
      id: e.id, title: e.title, desc: e.desc, phase: e.phase, bonus: e.bonus, prize: e.prize, createdAt: e.createdAt, endsAt: e.endsAt || 0, votingStartedAt: e.votingStartedAt || 0, closedAt: e.closedAt || 0,
      candidates: e.candidates.map((c) => { const cu = userById(c.userId); return { userId: c.userId, pitch: c.pitch, user: cu ? publicUser(cu) : { name: 'conta removida' }, votes: shown ? tally[c.userId] || 0 : null, winner: shown && e.result.winners.includes(c.userId) }; }),
      totalVotes: e.votes.length, totalGuesses: e.guesses.length,
      myVote: myVote ? myVote.candId : null, myGuess: myGuess ? myGuess.candId : null, applied: e.candidates.some((c) => c.userId === u.id),
      canVote: e.phase === 'votacao' && eligible(e, u), whyNot: e.phase === 'votacao' ? whyNot(e, u) : '',
      result: shown ? { winners: e.result.winners, paid: e.result.paid, guessedRight: !!myGuess && e.result.winners.includes(myGuess.candId), tie: e.result.winners.length > 1 } : null,
    };
  }
  function close(e, actor) {
    if (e.phase !== 'votacao') throw new HttpError(409, 'Só dá para apurar durante a votação.');
    const tally = {}; e.votes.forEach((v) => { tally[v.candId] = (tally[v.candId] || 0) + 1; });
    const max = Math.max(0, ...Object.values(tally)); const winners = max > 0 ? e.candidates.map((c) => c.userId).filter((id) => tally[id] === max) : [];
    let paid = 0;
    if (winners.length && e.bonus > 0) for (const g of e.guesses) if (winners.includes(g.candId)) { const gu = userById(g.userId); if (gu && !gu.banned) { ledger(gu, e.bonus, 'Palpite certo: ' + e.title.slice(0, 50)); paid++; } }
    for (const w of winners) { const wu = userById(w); if (wu) { wu.badges = Array.isArray(wu.badges) ? wu.badges : []; if (!wu.badges.includes('eleito')) wu.badges.push('eleito'); } }
    if (e.prize === 'mod') for (const w of winners) {
      const wu = userById(w); if (!wu || wu.role !== 'user') continue;
      db.approvals.unshift({ id: uid(), ts: Date.now(), kind: 'eleicao', action: 'role', payload: { role: 'mod', election: e.title }, targetId: wu.id, targetName: wu.name, targetRole: wu.role, actorId: actor.id, actorName: actor.name, actorRole: actor.role, why: 'Venceu a eleição "' + e.title + '", que vale o cargo de moderador.', review: null, status: 'pendente' });
    }
    e.phase = 'apurada'; e.closedAt = Date.now(); e.result = { winners, paid, tally };
    const names = winners.map((w) => (userById(w) || {}).name || '?');
    audit(actor, 'eleicao.apurar', e.title, `${e.votes.length} votos; venceu ${names.join(' e ') || 'ninguém'}; ${paid} palpites certos`);
    changelog.note(`Eleição "${e.title}" apurada: ${names.length ? (names.length > 1 ? 'empate entre ' : 'venceu ') + names.join(' e ') : 'sem votos'}.`, { title: 'Eleições' });
    store.save();
  }
  /* fecha sozinha quando o prazo passa */
  setInterval(() => { const now = Date.now(); db.elections.filter((e) => e.phase === 'votacao' && e.endsAt && e.endsAt < now).forEach((e) => { try { close(e, { id: 'sistema', name: 'sistema', role: 'owner' }); } catch (er) { /* já fechada */ } }); }, 30e3).unref();

  function install(add) {
    add('GET', '/api/elections', ({ user }) => {
      need(user); const order = { votacao: 0, inscricoes: 1, apurada: 2, cancelada: 3 };
      const list = db.elections.filter((e) => e.phase !== 'cancelada' || can(user, 'elections.view')).sort((a, b) => order[a.phase] - order[b.phase] || b.createdAt - a.createdAt);
      return { elections: list.slice(0, 30).map((e) => out(e, user)), canManage: can(user, 'elections.manage') };
    });
    add('POST', '/api/elections', ({ user, body }) => {
      perm(user, 'elections.manage'); limit('elnew:' + user.id, 10, 3600e3);
      if (db.elections.filter((e) => e.phase === 'inscricoes' || e.phase === 'votacao').length >= 3) throw new HttpError(409, 'Já existem 3 eleições em andamento.');
      const bonus = Math.trunc(Number(body.bonus)); if (!(bonus >= 0 && bonus <= 1000)) throw new HttpError(400, 'Bônus do palpite: de 0 a 1000 GC.');
      const e = { id: uid(), title: str(body.title, 80, 'Título'), desc: String(body.desc || '').trim().slice(0, 500), bonus, prize: body.prize === 'mod' ? 'mod' : 'nenhum', createdBy: user.id, createdAt: Date.now(), phase: 'inscricoes', candidates: [], votes: [], guesses: [], endsAt: 0, result: null };
      db.elections.unshift(e); audit(user, 'eleicao.criar', e.title, `bônus ${bonus} GC, prêmio ${e.prize}`); store.save(); return { election: out(e, user) };
    });
    add('POST', '/api/elections/:id/apply', ({ user, params, body }) => {
      need(user); limit('elapply:' + user.id, 10, 3600e3); const e = el(params.id);
      if (e.phase !== 'inscricoes') throw new HttpError(409, 'As inscrições estão fechadas.');
      if (e.candidates.length >= 12) throw new HttpError(409, 'Já há 12 candidaturas.');
      if (e.candidates.some((c) => c.userId === user.id)) throw new HttpError(409, 'Você já se inscreveu.');
      const pitch = str(body.pitch, 280, 'Proposta'); if (pitch.length < 10) throw new HttpError(400, 'Conte em pelo menos 10 caracteres por que votar em você.');
      e.candidates.push({ userId: user.id, pitch, ts: Date.now() }); store.save();
      guardian.scan({ kind: 'eleicao', id: e.id + ':' + user.id, userId: user.id, name: user.name, text: pitch, where: 'Eleição: ' + e.title });
      return { election: out(e, user) };
    });
    add('POST', '/api/elections/:id/withdraw', ({ user, params }) => {
      need(user); const e = el(params.id); if (e.phase !== 'inscricoes') throw new HttpError(409, 'Só dá para desistir durante as inscrições.');
      e.candidates = e.candidates.filter((c) => c.userId !== user.id); store.save(); return { election: out(e, user) };
    });
    add('POST', '/api/elections/:id/candidates', ({ user, params, body }) => {
      perm(user, 'elections.manage'); const e = el(params.id); if (e.phase !== 'inscricoes') throw new HttpError(409, 'Candidatos só mudam nas inscrições.');
      const t = db.users.find((u) => u.name.toLowerCase() === String(body.name || '').trim().toLowerCase()); if (!t || t.banned) throw new HttpError(404, 'Conta não encontrada.');
      if (e.candidates.some((c) => c.userId === t.id)) throw new HttpError(409, 'Já é candidato.'); if (e.candidates.length >= 12) throw new HttpError(409, 'Máximo de 12.');
      e.candidates.push({ userId: t.id, pitch: String(body.pitch || 'Indicado pela equipe.').slice(0, 280), ts: Date.now() }); store.save(); return { election: out(e, user) };
    });
    add('DELETE', '/api/elections/:id/candidates/:uid', ({ user, params }) => {
      perm(user, 'elections.manage'); const e = el(params.id); if (e.phase !== 'inscricoes') throw new HttpError(409, 'Candidatos só mudam nas inscrições.');
      e.candidates = e.candidates.filter((c) => c.userId !== params.uid); audit(user, 'eleicao.tirar-candidato', e.title, (userById(params.uid) || {}).name || '?'); store.save(); return { election: out(e, user) };
    });
    add('POST', '/api/elections/:id/phase', ({ user, params, body }) => {
      perm(user, 'elections.manage'); const e = el(params.id); const to = body.to;
      if (to === 'votacao') {
        if (e.phase !== 'inscricoes') throw new HttpError(409, 'A votação só abre depois das inscrições.');
        if (e.candidates.length < 2) throw new HttpError(400, 'A votação precisa de pelo menos 2 candidatos.');
        const hours = Math.trunc(Number(body.hours) || 0); if (hours && !(hours >= 1 && hours <= 720)) throw new HttpError(400, 'Duração de 1 a 720 horas.');
        e.phase = 'votacao'; e.votingStartedAt = Date.now(); e.endsAt = hours ? Date.now() + hours * 3600e3 : 0;
        audit(user, 'eleicao.abrir', e.title, hours ? hours + ' h' : 'sem prazo'); store.save();
      } else if (to === 'apurada') close(e, user);
      else if (to === 'cancelada') { if (e.phase === 'apurada') throw new HttpError(409, 'Eleição já apurada.'); e.phase = 'cancelada'; e.closedAt = Date.now(); audit(user, 'eleicao.cancelar', e.title, ''); store.save(); }
      else throw new HttpError(400, 'Fase inválida.');
      return { election: out(e, user) };
    });
    const pickCand = (e, body) => { const id = String(body.candId || ''); if (!e.candidates.some((c) => c.userId === id)) throw new HttpError(400, 'Candidato inválido.'); return id; };
    add('POST', '/api/elections/:id/vote', ({ user, params, body }) => {
      need(user); limit('elvote:' + user.id, 20, 60e3); const e = el(params.id);
      if (e.phase !== 'votacao') throw new HttpError(409, 'A votação não está aberta.');
      if (!eligible(e, user)) throw new HttpError(403, whyNot(e, user) || 'Sua conta não pode votar nesta eleição.');
      if (e.votes.some((v) => v.userId === user.id)) throw new HttpError(409, 'Você já votou. O voto não muda.');
      const c = pickCand(e, body); if (c === user.id) throw new HttpError(400, 'Não dá para votar em si mesmo.');
      e.votes.push({ userId: user.id, candId: c, ts: Date.now() }); store.save(); return { election: out(e, user) };
    });
    add('POST', '/api/elections/:id/guess', ({ user, params, body }) => {
      need(user); limit('elguess:' + user.id, 20, 60e3); const e = el(params.id);
      if (e.phase !== 'votacao') throw new HttpError(409, 'Palpites só durante a votação.');
      if (!eligible(e, user)) throw new HttpError(403, whyNot(e, user) || 'Sua conta não pode dar palpite nesta eleição.');
      if (e.guesses.some((g) => g.userId === user.id)) throw new HttpError(409, 'Você já deu o seu palpite. Ele não muda.');
      e.guesses.push({ userId: user.id, candId: pickCand(e, body), ts: Date.now() }); store.save(); return { election: out(e, user) };
    });
  }
  return { install };
}
module.exports = { makeElections };
