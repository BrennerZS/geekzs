'use strict';
/* Sala ao vivo (para todos), chat privado entre contas, "amei" de personagens e painel de moderação.
   O tempo real é feito por consulta curta (poll) a cada poucos segundos: simples, sem dependências e funciona atrás de qualquer proxy. */
const ROOMS = [
  { id: 'geral', name: 'Geral', desc: 'Papo livre da comunidade.', write: 'all' },
  { id: 'arena', name: 'Arena', desc: 'Batalhas, builds e desafios.', write: 'all' },
  { id: 'sugestoes', name: 'Sugestões', desc: 'Ideias para o GeekZS.', write: 'all' },
  { id: 'avisos', name: 'Avisos', desc: 'Só a equipe escreve aqui.', write: 'staff' },
];
const MAX_MSGS = 3000, MAX_TEXT = 500, ONLINE_MS = 35e3;

function makeLive({ db, store, HttpError, limit, audit, uid, publicUser, CHARACTERS, can, hooks = {} }) {
  db.live = db.live || []; db.dms = db.dms || []; db.reports = db.reports || []; db.loves = db.loves || [];
  db.meta.liveSeq = db.meta.liveSeq || 0; db.meta.dmSeq = db.meta.dmSeq || 0;
  db.meta.settings = db.meta.settings || {}; if (!Array.isArray(db.meta.settings.bannedWords)) db.meta.settings.bannedWords = [];
  const presence = new Map(); // userId -> {ts, where}
  const touch = (u, where) => presence.set(u.id, { ts: Date.now(), where });
  const online = () => { const now = Date.now(); return db.users.filter((u) => { const p = presence.get(u.id); return p && now - p.ts < ONLINE_MS && !u.banned; }); };
  const room = (id) => { const r = ROOMS.find((x) => x.id === id); if (!r) throw new HttpError(404, 'Sala não encontrada.'); return r; };
  const isStaff = (u) => ['mod', 'admin', 'vice', 'owner'].includes(u.role);
  const userById = (id) => db.users.find((u) => u.id === id);
  const badge = (u) => (u.role === 'owner' ? 'Dono' : u.role === 'vice' ? 'Vice' : u.role === 'admin' ? 'Admin' : u.role === 'mod' ? 'Mod' : '');
  const outMsg = (m) => ({ id: m.id, seq: m.seq, room: m.room, uid: m.userId, name: m.name, role: m.role, text: m.del ? '' : m.text, del: !!m.del, ts: m.ts });

  /* regras automáticas da sala. Não é IA: são regras fixas e transparentes. */
  const recent = new Map();
  function guard(u, text) {
    if (isStaff(u)) return '';
    const t = text.trim();
    if ((t.match(/https?:\/\/|www\./gi) || []).length > 1) return 'Só um link por mensagem.';
    if (/(.)\1{9,}/.test(t)) return 'Evite repetir o mesmo caractere muitas vezes.';
    const letters = t.replace(/[^A-Za-zÀ-ú]/g, ''); if (letters.length > 24 && letters === letters.toUpperCase()) return 'Evite escrever tudo em maiúsculas.';
    const last = recent.get(u.id); if (last && last.t === t && Date.now() - last.ts < 30e3) return 'Mensagem repetida. Espere um pouco.';
    const low = t.toLowerCase(); const bad = db.meta.settings.bannedWords.find((w) => w && low.includes(w)); if (bad) return 'Sua mensagem tem um termo bloqueado pela moderação.';
    recent.set(u.id, { t, ts: Date.now() }); return '';
  }
  setInterval(() => { const n = Date.now(); for (const [k, v] of recent) if (n - v.ts > 60e3) recent.delete(k); for (const [k, v] of presence) if (n - v.ts > 600e3) presence.delete(k); }, 60e3).unref();

  const dmWith = (c, u) => userById(c.a === u.id ? c.b : c.a);
  const dmMine = (u, id) => { const c = db.dms.find((x) => x.id === id && (x.a === u.id || x.b === u.id)); if (!c) throw new HttpError(404, 'Conversa não encontrada.'); return c; };
  const blocked = (a, b) => (Array.isArray(a.blocked) && a.blocked.includes(b.id)) || (Array.isArray(b.blocked) && b.blocked.includes(a.id));
  const unreadOf = (c, u) => c.msgs.filter((m) => m.from !== u.id && m.seq > (c.read[u.id] || 0)).length;
  const dmOut = (c, u) => { const o = dmWith(c, u); const last = c.msgs[c.msgs.length - 1]; const p = o && presence.get(o.id); return { id: c.id, other: o ? { id: o.id, name: o.name, role: o.role, online: !!(p && Date.now() - p.ts < ONLINE_MS) } : { id: '', name: 'conta removida', role: 'user', online: false }, last: last ? { text: last.text.slice(0, 80), ts: last.ts, mine: last.from === u.id } : null, unread: unreadOf(c, u), updated: c.updated, blocked: !!(o && blocked(u, o)), iBlocked: !!(o && Array.isArray(u.blocked) && u.blocked.includes(o.id)) }; };

  function install(add, need, perm) {
    /* ---- sala ao vivo ---- */
    add('GET', '/api/live/rooms', ({ user }) => { need(user); touch(user, 'live'); const on = online(); return { rooms: ROOMS.map((r) => ({ ...r, last: db.live.filter((m) => m.room === r.id && !m.del).slice(-1).map((m) => m.ts)[0] || 0 })), online: on.length, canStaff: isStaff(user) }; });
    add('GET', '/api/live/:room/messages', ({ user, params, url }) => {
      need(user); const r = room(params.room); touch(user, 'live:' + r.id); const after = Math.max(0, Number(url.searchParams.get('after')) || 0);
      let l = db.live.filter((m) => m.room === r.id && m.seq > after); if (!after) l = l.slice(-60); else l = l.slice(0, 100);
      const edits = after ? db.live.filter((m) => m.room === r.id && m.del && m.delSeq > after && m.seq <= after).map((m) => m.id) : [];
      return { msgs: l.map(outMsg), removed: edits, seq: db.meta.liveSeq, online: online().map((u) => ({ id: u.id, name: u.name, role: u.role })).slice(0, 60), onlineN: online().length, mutedUntil: user.liveMuteUntil > Date.now() ? user.liveMuteUntil : 0, canWrite: r.write === 'all' || isStaff(user) };
    });
    add('POST', '/api/live/:room/send', ({ user, params, body }) => {
      need(user); const r = room(params.room); limit('livesend:' + user.id, 6, 10e3);
      if (user.banned) throw new HttpError(403, 'Conta suspensa.'); if (user.liveMuteUntil > Date.now()) throw new HttpError(403, 'Você está silenciado até ' + new Date(user.liveMuteUntil).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.');
      if (r.write === 'staff' && !isStaff(user)) throw new HttpError(403, 'Só a equipe escreve nesta sala.');
      const text = String(body.text == null ? '' : body.text).replace(/\s+/g, ' ').trim(); if (!text) throw new HttpError(400, 'Escreva algo.'); if (text.length > MAX_TEXT) throw new HttpError(400, 'Máximo de ' + MAX_TEXT + ' caracteres.');
      const why = guard(user, text); if (why) { if (hooks.onBlock) hooks.onBlock(user, 'sala:' + r.id, why, text); throw new HttpError(400, why); }
      const m = { id: uid(), seq: ++db.meta.liveSeq, room: r.id, userId: user.id, name: user.name, role: badge(user), text, ts: Date.now() };
      db.live.push(m); if (db.live.length > MAX_MSGS) db.live.splice(0, db.live.length - MAX_MSGS); touch(user, 'live:' + r.id); store.save(); return { msg: outMsg(m) };
    });
    add('POST', '/api/live/:room/delete/:id', ({ user, params }) => {
      perm(user, 'live.moderate'); const m = db.live.find((x) => x.id === params.id && x.room === params.room); if (!m) throw new HttpError(404, 'Mensagem não encontrada.');
      m.del = true; m.delBy = user.name; m.delSeq = ++db.meta.liveSeq; audit(user, 'live.apagar', m.name, m.text.slice(0, 80)); store.save(); return { ok: true };
    });
    add('POST', '/api/live/mute', ({ user, body }) => {
      perm(user, 'live.moderate'); const t = userById(String(body.userId || '')); if (!t) throw new HttpError(404, 'Usuário não encontrado.');
      if (t.role === 'owner' || ((t.role === 'admin' || t.role === 'vice') && user.role !== 'owner') || t.id === user.id) throw new HttpError(403, 'Você não pode silenciar esta conta.');
      const min = Math.max(0, Math.min(1440, Math.trunc(Number(body.minutes) || 0))); t.liveMuteUntil = min ? Date.now() + min * 60e3 : 0;
      audit(user, min ? 'live.silenciar' : 'live.liberar', t.name, min ? min + ' min' : 'liberado'); store.save(); return { ok: true, until: t.liveMuteUntil };
    });
    add('POST', '/api/live/announce', ({ user, body }) => {
      perm(user, 'live.manage'); const text = String(body.text || '').trim().slice(0, MAX_TEXT); if (!text) throw new HttpError(400, 'Escreva o aviso.');
      const m = { id: uid(), seq: ++db.meta.liveSeq, room: 'avisos', userId: user.id, name: user.name, role: badge(user), text, ts: Date.now() }; db.live.push(m); audit(user, 'live.aviso', 'avisos', text.slice(0, 80)); store.save(); return { msg: outMsg(m) };
    });
    add('GET', '/api/live/admin', ({ user }) => {
      perm(user, 'live.moderate'); const now = Date.now(), hour = db.live.filter((m) => !m.del && now - m.ts < 3600e3);
      const by = {}; hour.forEach((m) => { by[m.name] = (by[m.name] || 0) + 1; });
      return { online: online().map((u) => ({ id: u.id, name: u.name, role: u.role, where: (presence.get(u.id) || {}).where || '' })), total: db.live.length, lastHour: hour.length, perRoom: ROOMS.map((r) => ({ id: r.id, name: r.name, n: db.live.filter((m) => m.room === r.id && !m.del).length })), top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n })),
        muted: db.users.filter((u) => u.liveMuteUntil > now).map((u) => ({ id: u.id, name: u.name, until: u.liveMuteUntil })), reports: db.reports.filter((r) => !r.done).slice(-30).reverse(), bannedWords: db.meta.settings.bannedWords, recent: db.live.slice(-40).reverse().map((m) => ({ ...outMsg(m), room: m.room, delBy: m.delBy || '' })) };
    });
    add('POST', '/api/live/words', ({ user, body }) => {
      perm(user, 'live.manage'); const w = (Array.isArray(body.words) ? body.words : []).map((x) => String(x).toLowerCase().trim().slice(0, 40)).filter(Boolean).slice(0, 200);
      db.meta.settings.bannedWords = [...new Set(w)]; audit(user, 'live.palavras', 'filtro', w.length + ' termos'); store.save(); return { bannedWords: db.meta.settings.bannedWords };
    });
    add('POST', '/api/live/report/:id/done', ({ user, params }) => { perm(user, 'live.moderate'); const r = db.reports.find((x) => x.id === params.id); if (!r) throw new HttpError(404, 'Denúncia não encontrada.'); r.done = true; r.by = user.name; store.save(); return { ok: true }; });

    /* ---- chat privado ---- */
    add('GET', '/api/users/search', ({ user, url }) => {
      need(user); limit('usrsearch:' + user.id, 30, 60e3); const q = (url.searchParams.get('q') || '').trim().toLowerCase(); if (q.length < 2) return { users: [] };
      return { users: db.users.filter((u) => u.id !== user.id && !u.banned && u.name.toLowerCase().includes(q)).slice(0, 8).map((u) => ({ id: u.id, name: u.name, role: u.role })) };
    });
    add('GET', '/api/dm', ({ user }) => { need(user); touch(user, 'dm'); return { chats: db.dms.filter((c) => c.a === user.id || c.b === user.id).sort((a, b) => b.updated - a.updated).map((c) => dmOut(c, user)) }; });
    add('GET', '/api/dm/unread', ({ user }) => { need(user); return { unread: db.dms.filter((c) => c.a === user.id || c.b === user.id).reduce((n, c) => n + unreadOf(c, user), 0) }; });
    add('POST', '/api/dm/start', ({ user, body }) => {
      need(user); limit('dmstart:' + user.id, 20, 60e3); const o = userById(String(body.userId || '')) || db.users.find((u) => u.name.toLowerCase() === String(body.name || '').trim().toLowerCase());
      if (!o || o.banned) throw new HttpError(404, 'Não achei essa conta.'); if (o.id === user.id) throw new HttpError(400, 'Você não pode conversar consigo mesmo.'); if (blocked(user, o)) throw new HttpError(403, 'Não é possível conversar com esta conta.');
      let c = db.dms.find((x) => (x.a === user.id && x.b === o.id) || (x.a === o.id && x.b === user.id));
      if (!c) { if (db.dms.filter((x) => x.a === user.id || x.b === user.id).length >= 200) throw new HttpError(400, 'Limite de conversas privadas atingido.'); c = { id: uid(), a: user.id, b: o.id, msgs: [], read: {}, updated: Date.now() }; db.dms.push(c); store.save(); }
      return { chat: dmOut(c, user) };
    });
    add('GET', '/api/dm/:id', ({ user, params, url }) => {
      need(user); const c = dmMine(user, params.id); touch(user, 'dm'); const after = Math.max(0, Number(url.searchParams.get('after')) || 0);
      const l = c.msgs.filter((m) => m.seq > after).slice(after ? 0 : -80); const top = c.msgs.length ? c.msgs[c.msgs.length - 1].seq : 0;
      if ((c.read[user.id] || 0) < top) { c.read[user.id] = top; store.save(); }
      const o = dmWith(c, user); const otherRead = o ? c.read[o.id] || 0 : 0;
      return { chat: dmOut(c, user), msgs: l.map((m) => ({ seq: m.seq, mine: m.from === user.id, text: m.text, ts: m.ts, read: m.from === user.id && m.seq <= otherRead })) };
    });
    add('POST', '/api/dm/:id/send', ({ user, params, body }) => {
      need(user); const c = dmMine(user, params.id); limit('dmsend:' + user.id, 10, 10e3); const o = dmWith(c, user);
      if (user.banned) throw new HttpError(403, 'Conta suspensa.'); if (!o) throw new HttpError(404, 'A outra conta não existe mais.'); if (blocked(user, o)) throw new HttpError(403, 'Não é possível enviar mensagens nesta conversa.');
      if (user.liveMuteUntil > Date.now()) throw new HttpError(403, 'Você está silenciado no momento.');
      const text = String(body.text == null ? '' : body.text).replace(/[ \t]+/g, ' ').trim(); if (!text) throw new HttpError(400, 'Escreva algo.'); if (text.length > 1000) throw new HttpError(400, 'Máximo de 1000 caracteres.');
      const m = { seq: ++db.meta.dmSeq, from: user.id, text, ts: Date.now() }; c.msgs.push(m); if (c.msgs.length > 1000) c.msgs.splice(0, c.msgs.length - 1000); c.updated = m.ts; c.read[user.id] = m.seq; store.save(); return { msg: { seq: m.seq, mine: true, text, ts: m.ts, read: false } };
    });
    add('POST', '/api/dm/:id/block', ({ user, params, body }) => {
      need(user); const c = dmMine(user, params.id); const o = dmWith(c, user); if (!o) throw new HttpError(404, 'Conta não existe.'); user.blocked = Array.isArray(user.blocked) ? user.blocked : [];
      const on = body.block !== false; user.blocked = user.blocked.filter((x) => x !== o.id); if (on) user.blocked.push(o.id); store.save(); return { chat: dmOut(c, user) };
    });
    add('POST', '/api/dm/:id/report', ({ user, params, body }) => {
      need(user); limit('dmreport:' + user.id, 5, 60e3); const c = dmMine(user, params.id); const o = dmWith(c, user); const reason = String(body.reason || '').trim().slice(0, 300); if (reason.length < 3) throw new HttpError(400, 'Conte o motivo da denúncia.');
      db.reports.push({ id: uid(), kind: 'dm', by: user.name, byId: user.id, against: o ? o.name : '?', againstId: o ? o.id : '', reason, ts: Date.now(), snippet: c.msgs.slice(-15).map((m) => ({ from: m.from === user.id ? user.name : (o ? o.name : '?'), text: m.text.slice(0, 300), ts: m.ts })), done: false });
      store.save(); return { ok: true };
    });
    add('POST', '/api/live/:room/report/:id', ({ user, params, body }) => {
      need(user); limit('livereport:' + user.id, 8, 60e3); const m = db.live.find((x) => x.id === params.id && x.room === params.room); if (!m) throw new HttpError(404, 'Mensagem não encontrada.');
      db.reports.push({ id: uid(), kind: 'live', by: user.name, byId: user.id, against: m.name, againstId: m.userId, reason: String(body.reason || 'sem motivo').slice(0, 300), ts: Date.now(), snippet: [{ from: m.name, text: m.text, ts: m.ts }], done: false }); store.save(); return { ok: true };
    });

    /* ---- personagens amados ---- */
    const loveCount = () => { const c = {}; db.loves.forEach((l) => { c[l.charId] = (c[l.charId] || 0) + 1; }); return c; };
    add('GET', '/api/characters/loves', ({ user }) => ({ mine: user ? db.loves.filter((l) => l.userId === user.id).map((l) => l.charId) : [], counts: loveCount() }));
    add('POST', '/api/characters/:id/love', ({ user, params }) => {
      need(user); limit('love:' + user.id, 60, 60e3); if (!CHARACTERS.some((c) => c.id === params.id)) throw new HttpError(404, 'Personagem inexistente.');
      const i = db.loves.findIndex((l) => l.userId === user.id && l.charId === params.id);
      if (i >= 0) db.loves.splice(i, 1); else { if (db.loves.filter((l) => l.userId === user.id).length >= 12) throw new HttpError(400, 'Você pode amar até 12 personagens. Desfaça um antes.'); db.loves.push({ userId: user.id, charId: params.id, ts: Date.now() }); }
      store.save(); return { loved: i < 0, counts: loveCount() };
    });
    add('GET', '/api/admin/top-loved', ({ user }) => {
      perm(user, 'stats.view'); const c = loveCount();
      const rows = CHARACTERS.map((ch) => ({ id: ch.id, nome: ch.nome, universo: ch.universo, loves: c[ch.id] || 0, picks: db.battles.filter((b) => b.char === ch.id).length }));
      const top = rows.filter((r) => r.loves > 0).sort((a, b) => b.loves - a.loves || b.picks - a.picks).slice(0, 12);
      return { top, totalLoves: db.loves.length, voters: new Set(db.loves.map((l) => l.userId)).size, note: top.length < 12 ? 'Só ' + top.length + ' personagens receberam votos de amor até agora. A lista cresce conforme as pessoas marcam seus favoritos.' : '' };
    });
  }
  return { install, touch, online, guard, badge, isStaff, presence, ONLINE_MS };
}
module.exports = { makeLive, ROOMS };
