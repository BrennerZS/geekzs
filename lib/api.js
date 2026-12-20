'use strict';
/* API do GeekZS: contas, arena, ranking, comunidade, carteira, suporte, admin e changelog. */
const crypto = require('node:crypto');
const { CHARACTERS } = require('./characters');
const game = require('./game');
const { makeAi } = require('./ai');
const { makeSearch } = require('./search');
const { makeHub } = require('./hub');
const { makeLive } = require('./live');
const { makeSocial } = require('./social');
const { hashPassword, verifyPassword, loadSecret, makeSession, parseCookies } = require('./auth');
const { createChangelog } = require('./changelog');
const makeLlm = require('./llm');
const rbac = require('./rbac');
const makeSecurity = require('./security');

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const uid = () => crypto.randomBytes(8).toString('hex');
const DAY = 864e5;
const NAME_RE = /^[A-Za-z0-9_.]{3,24}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const { ROLES, ASSIGNABLE, can, permsOf, classify } = rbac;
const DEFAULT_OWNERS = 'brennerzarantonelli11@gmail.com,objective.ofc.company@gmail.com';
const DEFAULT_PLANS = [{ id: 'pro', nome: 'Pro', primeiroMesCents: 300, mensalCents: 1000 }, { id: 'ultra', nome: 'Ultra', primeiroMesCents: 3000, mensalCents: 3000 }];
const DEFAULT_REWARDS = [{ id: 'pro-mes', nome: '1 mês de Pro', custo: 2000 }, { id: 'ultra-40', nome: '40% de desconto no Ultra', custo: 3000 }];
const DAILY_BATTLE_GC = 150;

function createApi({ store, providers, env, root, port }) {
  const db = store.db;
  const secret = loadSecret(store.dir, env);
  const session = makeSession(secret);
  const llm = makeLlm(providers, env, port);
  const changelog = createChangelog({ store, llm, root });
  const security = makeSecurity({ llm, db });
  const ownerEmails = [...new Set([...(env.OWNER_EMAILS || DEFAULT_OWNERS).split(','), env.ADMIN_EMAIL || ''].map((x) => x.trim().toLowerCase()).filter(Boolean))];
  const isOwnerEmail = (e) => ownerEmails.includes(String(e || '').toLowerCase());
  const isProtected = (u) => isOwnerEmail(u.email);
  const startedAt = Date.now();
  const active = new Map(); // batalhas em andamento: userId -> estado
  const buckets = new Map();
  if (!db.meta.rewards) db.meta.rewards = DEFAULT_REWARDS.map((r) => ({ ...r }));
  if (!db.meta.plans) db.meta.plans = DEFAULT_PLANS.map((p) => ({ ...p }));
  if (!db.meta.settings) db.meta.settings = { pixKey: '', pixName: '' };
  db.approvals = db.approvals || []; db.payments = db.payments || [];

  /* ---------- utilidades ---------- */
  function limit(key, max, ms) {
    const now = Date.now(); let b = buckets.get(key);
    if (!b || now > b.reset) { b = { n: 0, reset: now + ms }; buckets.set(key, b); }
    if (++b.n > max) throw new HttpError(429, `Muitas tentativas. Tente de novo em ${Math.ceil((b.reset - now) / 1000)}s.`);
  }
  setInterval(() => { const n = Date.now(); for (const [k, v] of buckets) if (n > v.reset) buckets.delete(k); active.forEach((b, k) => { if (n - b.createdAt > 30 * 60e3) active.delete(k); }); }, 60e3).unref();
  const userById = (id) => db.users.find((u) => u.id === id);
  const levelOf = (u) => game.levelOf(u.xp || 0);
  const publicUser = (u) => ({ id: u.id, name: u.name, role: u.role, plan: u.plan || 'gratis', level: levelOf(u), elo: u.elo, wins: u.wins, losses: u.losses, streak: u.streak, createdAt: u.createdAt });
  const selfUser = (u) => ({ ...publicUser(u), email: u.email, gcoins: u.gcoins, xp: u.xp, bestStreak: u.bestStreak, draws: u.draws || 0, planUntil: u.planUntil || null, aiConnected: !!u.orKey, aiLast4: u.orKeyLast4 || '', perms: permsOf(u), pendingApprovals: can(u, 'approvals.decide') ? db.approvals.filter((a) => a.status === 'pendente').length : 0 });
  function ledger(u, delta, reason, extra = {}) { u.gcoins = Math.max(0, (u.gcoins || 0) + delta); db.ledger.push({ id: uid(), userId: u.id, delta, reason, ts: Date.now(), balance: u.gcoins, ...extra }); if (db.ledger.length > 20000) db.ledger.splice(0, 2000); }
  function audit(actor, action, target, detail, undo) { db.audit.unshift({ id: uid(), ts: Date.now(), actor: actor.id, actorName: actor.name, action, target, detail, undo: undo || null, undone: false }); db.audit.length = Math.min(db.audit.length, 1000); }
  function newUser({ name, email, password, role = 'user', hash }) {
    const u = { id: uid(), name, email: email.toLowerCase(), pass: hash || hashPassword(password), role, tv: 0, gcoins: 100, xp: 0, elo: game.elo.start, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, plan: 'gratis', banned: false, createdAt: Date.now() };
    db.users.push(u); db.ledger.push({ id: uid(), userId: u.id, delta: 100, reason: 'Bônus de boas-vindas', ts: Date.now(), balance: 100 }); store.save(); return u;
  }

  /* donos fixos (e-mails definidos no servidor): sempre role owner e plano owner; ninguém pode se cadastrar com esses e-mails */
  function ensureOwners() {
    ownerEmails.forEach((email, i) => {
      let u = db.users.find((x) => x.email === email);
      if (u) { if (u.role !== 'owner' || u.plan !== 'owner' || u.banned) { u.role = 'owner'; u.plan = 'owner'; u.banned = false; u.planUntil = null; store.save(); } return; }
      let pw = env['OWNER_PASSWORD_' + (i + 1)] || (i === 0 ? env.ADMIN_PASSWORD : '') || env.OWNER_PASSWORD || '';
      const generated = !pw; if (generated) pw = crypto.randomBytes(9).toString('base64url');
      let name = email.split('@')[0].replace(/[^A-Za-z0-9_.]/g, '').slice(0, 24); if (name.length < 3) name = 'dono' + (i + 1);
      while (db.users.some((x) => x.name.toLowerCase() === name.toLowerCase())) name = (name.slice(0, 21) + Math.floor(Math.random() * 900 + 100));
      u = newUser({ name, email, password: pw, role: 'owner' }); u.plan = 'owner'; store.save();
      if (generated) console.log(`\n[GeekZS] Conta dona criada: ${email}\n[GeekZS] Senha gerada (aparece só agora): ${pw}\n`); else console.log(`[GeekZS] Conta dona criada: ${email}`);
    });
  }
  ensureOwners();

  function currentUser(req) {
    const tok = parseCookies(req.headers.cookie).gz_s; const s = session.verify(tok); if (!s) return null;
    const u = userById(s.u); return u && !u.banned && u.tv === s.t ? u : null;
  }
  function setCookie(res, req, token, clear) {
    const secure = env.COOKIE_SECURE === 'true' || (env.NODE_ENV === 'production' && req.headers['x-forwarded-proto'] === 'https');
    res.setHeader('Set-Cookie', `gz_s=${clear ? '' : token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${clear ? 0 : 14 * 86400}${secure ? '; Secure' : ''}`);
  }
  const SITE_LOCK = env.SITE_LOGIN_REQUIRED !== 'false';
  const gate = (u) => { if (SITE_LOCK) need(u); };
  const perm = (u, p) => { if (!u) throw new HttpError(401, 'Entre na sua conta para continuar.'); if (!can(u, p)) throw new HttpError(403, 'Seu cargo não tem esta permissão.'); return u; };
  const need = (u, role) => { if (!u) throw new HttpError(401, 'Entre na sua conta para continuar.'); if (role === 'mod' && u.role === 'user') throw new HttpError(403, 'Sem permissão.'); if (role === 'admin' && !can(u, 'users.manage')) throw new HttpError(403, 'Apenas administradores.'); return u; };
  const str = (v, max, name) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new HttpError(400, `${name} inválido (até ${max} caracteres).`); return v.trim(); };

  /* ---------- rotas ---------- */
  const routes = [];
  const add = (m, p, fn) => routes.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

  add('POST', '/api/auth/register', ({ body, ip, res, req }) => {
    limit('reg:' + ip, 5, 3600e3);
    const name = str(body.name, 24, 'Nome'), email = str(body.email, 254, 'E-mail').toLowerCase(), pw = typeof body.password === 'string' ? body.password : '';
    if (!NAME_RE.test(name)) throw new HttpError(400, 'Use de 3 a 24 letras, números, ponto ou _ no nome.');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Digite um e-mail válido.');
    if (pw.length < 8 || pw.length > 200) throw new HttpError(400, 'A senha precisa ter de 8 a 200 caracteres.');
    if (isOwnerEmail(email)) throw new HttpError(409, 'Este e-mail é reservado. Use outro.');
    if (db.users.some((u) => u.email === email)) throw new HttpError(409, 'Já existe uma conta com este e-mail.');
    if (db.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) throw new HttpError(409, 'Este nome já está em uso.');
    const u = newUser({ name, email, password: pw });
    setCookie(res, req, session.sign(u.id, u.tv)); return { user: selfUser(u) };
  });
  add('POST', '/api/auth/login', ({ body, ip, res, req }) => {
    const email = String(body.email || '').toLowerCase().trim(), pw = typeof body.password === 'string' ? body.password : '';
    limit('login:' + ip, 20, 600e3); limit('loginE:' + email, 8, 600e3);
    const u = db.users.find((x) => x.email === email);
    const ok = u && verifyPassword(pw, u.pass);
    if (!ok) throw new HttpError(401, 'E-mail ou senha incorretos.');
    if (u.banned) throw new HttpError(403, 'Esta conta está suspensa.');
    setCookie(res, req, session.sign(u.id, u.tv)); return { user: selfUser(u) };
  });
  add('POST', '/api/auth/logout', ({ res, req }) => { setCookie(res, req, '', true); return { ok: true }; });
  add('GET', '/api/me', ({ user }) => ({ user: user ? selfUser(user) : null }));

  /* arte e voz que existem de verdade em assets/chars/<id>/ (cache de 20 s). Nada é inventado: pasta vazia = sem arte. */
  let artAt = 0, artMap = {};
  function artOf() {
    if (Date.now() - artAt < 20e3) return artMap; artAt = Date.now(); artMap = {};
    const root = require('path').join(__dirname, '..', 'assets', 'chars'), fs = require('fs');
    try { for (const id of fs.readdirSync(root)) {
      const out = { portrait: false, full: false, voices: {} }; let fl = []; try { fl = fs.readdirSync(require('path').join(root, id)); } catch { continue; }
      out.portrait = fl.some((x) => /^portrait\.(webp|png)$/.test(x)); out.full = fl.some((x) => /^full\.(webp|png)$/.test(x));
      try { for (const v of fs.readdirSync(require('path').join(root, id, 'voice'))) { const m = /^([a-z]+)-(\d{1,2})\.(mp3|ogg)$/.exec(v); if (m) out.voices[m[1]] = Math.max(out.voices[m[1]] || 0, +m[2] + 1); } } catch { /* sem voz */ }
      artMap[id] = out; } } catch { /* sem pasta */ }
    return artMap;
  }
  add('GET', '/api/characters', ({ user }) => { gate(user); const art = artOf(); return ({ characters: CHARACTERS.map((c) => ({ ...c, moves: game.movesOf(c), art: art[c.id] || { portrait: false, full: false, voices: {} } })) }); });

  /* arena */
  add('POST', '/api/battle/start', ({ user, body }) => {
    need(user); limit('bstart:' + user.id, 30, 60e3);
    const today = db.battles.filter((b) => b.userId === user.id && Date.now() - b.ts < DAY).length;
    if (today >= 200) throw new HttpError(429, 'Limite diário de batalhas atingido.');
    const prev = active.get(user.id);
    if (prev && prev.turn > 0 && !prev.over) finishBattle(user, prev, 'b', true);
    const seed = crypto.randomBytes(4).readUInt32LE();
    const b = game.newBattle({ userId: user.id, charId: String(body.char || ''), botId: typeof body.bot === 'string' ? body.bot : '', difficulty: body.difficulty, seed });
    b.id = uid(); active.set(user.id, b); return { battle: game.publicState(b) };
  });
  add('GET', '/api/battle/current', ({ user }) => { need(user); const b = active.get(user.id); return { battle: b ? game.publicState(b) : null }; });
  add('POST', '/api/battle/move', ({ user, body }) => {
    need(user); limit('bmove:' + user.id, 120, 60e3);
    const b = active.get(user.id); if (!b || b.id !== body.id) throw new HttpError(404, 'Batalha não encontrada. Comece outra.');
    try { game.playTurn(b, String(body.move || '')); } catch (e) { throw e.status ? new HttpError(e.status, e.message) : e; }
    let result = null; if (b.over) result = finishBattle(user, b, b.winner, false);
    return { battle: game.publicState(b), result };
  });
  function finishBattle(u, b, winner, forfeit) {
    if (b.settled) return b.result; b.settled = true; b.over = true; b.winner = winner;
    const d = b.difficulty, delta = game.eloDelta(u.elo, d, winner), win = winner === 'p', draw = winner === 'empate';
    u.elo = Math.max(100, u.elo + delta);
    if (win) { u.wins++; u.streak++; u.bestStreak = Math.max(u.bestStreak, u.streak); } else if (draw) u.draws = (u.draws || 0) + 1; else { u.losses++; u.streak = 0; }
    const xp = win ? 30 + d * 5 : draw ? 15 : 10; u.xp += xp;
    let gc = 0;
    if (win) { const used = db.ledger.filter((l) => l.userId === u.id && l.reason === 'Vitória na arena' && Date.now() - l.ts < DAY).reduce((a, l) => a + l.delta, 0); gc = Math.max(0, Math.min(15 + d * 5, DAILY_BATTLE_GC - used)); if (gc) ledger(u, gc, 'Vitória na arena'); }
    db.battles.push({ id: b.id, userId: u.id, char: b.p.id, bot: b.b.id, difficulty: d, winner, turns: b.turn, forfeit, eloDelta: delta, ts: Date.now() });
    if (db.battles.length > 50000) db.battles.splice(0, 5000);
    store.save(); active.delete(u.id);
    return (b.result = { winner, eloDelta: delta, elo: u.elo, xp, gcoins: gc, level: levelOf(u), forfeit });
  }
  add('GET', '/api/battle/history', ({ user }) => { need(user); return { battles: db.battles.filter((b) => b.userId === user.id).slice(-20).reverse() }; });

  /* ranking */
  add('GET', '/api/ranking', ({ url, user }) => {
    gate(user);
    const by = ['elo', 'wins', 'streak', 'level'].includes(url.searchParams.get('by')) ? url.searchParams.get('by') : 'elo';
    const rows = db.users.filter((u) => !u.banned && (u.wins + u.losses + (u.draws || 0)) > 0)
      .map((u) => ({ ...publicUser(u), games: u.wins + u.losses + (u.draws || 0), bestStreak: u.bestStreak }))
      .sort((a, b) => (b[by === 'level' ? 'level' : by] - a[by === 'level' ? 'level' : by]) || b.elo - a.elo || a.createdAt - b.createdAt).slice(0, 50).map((r, i) => ({ pos: i + 1, ...r }));
    return { by, rows, total: db.users.filter((u) => !u.banned).length, updatedAt: Date.now() };
  });

  /* comunidade */
  const postOut = (p, me) => { const a = userById(p.userId); return { id: p.id, text: p.text, ts: p.ts, likes: p.likes.length, liked: !!me && p.likes.includes(me.id), author: a ? { name: a.name, role: a.role, plan: a.plan || 'gratis', level: levelOf(a) } : { name: 'conta removida', role: 'user' }, mine: !!me && p.userId === me.id }; };
  add('GET', '/api/posts', ({ user }) => { gate(user); return { posts: db.posts.filter((p) => !p.hidden).slice(-60).reverse().map((p) => postOut(p, user)) }; });
  add('POST', '/api/posts', ({ user, body }) => {
    need(user); limit('post:' + user.id, 5, 60e3);
    const text = str(body.text, 280, 'Texto'); const p = { id: uid(), userId: user.id, text, ts: Date.now(), likes: [] };
    db.posts.push(p); if (db.posts.length > 5000) db.posts.splice(0, 500); store.save(); return { post: postOut(p, user) };
  });
  add('POST', '/api/posts/:id/like', ({ user, params }) => {
    need(user); limit('like:' + user.id, 60, 60e3); const p = db.posts.find((x) => x.id === params.id && !x.hidden); if (!p) throw new HttpError(404, 'Publicação não encontrada.');
    const i = p.likes.indexOf(user.id); if (i >= 0) p.likes.splice(i, 1); else p.likes.push(user.id); store.save(); return { post: postOut(p, user) };
  });
  add('DELETE', '/api/posts/:id', ({ user, params }) => {
    need(user); const p = db.posts.find((x) => x.id === params.id); if (!p) throw new HttpError(404, 'Publicação não encontrada.');
    if (p.userId !== user.id && !can(user, 'posts.moderate')) throw new HttpError(403, 'Sem permissão.');
    p.hidden = true; if (p.userId !== user.id) audit(user, 'post.remover', p.id, p.text.slice(0, 80)); store.save(); return { ok: true };
  });

  /* carteira e resgates */
  add('GET', '/api/wallet', ({ user }) => { need(user); return { gcoins: user.gcoins, ledger: db.ledger.filter((l) => l.userId === user.id).slice(-30).reverse(), rewards: db.meta.rewards, redemptions: db.redemptions.filter((r) => r.userId === user.id).slice(-10).reverse() }; });
  add('GET', '/api/rewards', ({ user }) => { gate(user); return { rewards: db.meta.rewards }; });
  add('POST', '/api/rewards/redeem', ({ user, body }) => {
    need(user); limit('redeem:' + user.id, 5, 3600e3);
    const r = db.meta.rewards.find((x) => x.id === body.id); if (!r) throw new HttpError(404, 'Recompensa inexistente.');
    if (db.redemptions.some((x) => x.userId === user.id && x.status === 'pendente' && x.reward === r.id)) throw new HttpError(409, 'Você já tem um pedido pendente para esta recompensa.');
    if (user.gcoins < r.custo) throw new HttpError(400, `Saldo insuficiente: faltam ${r.custo - user.gcoins} GC.`);
    ledger(user, -r.custo, 'Resgate: ' + r.nome);
    const red = { id: uid(), userId: user.id, reward: r.id, nome: r.nome, custo: r.custo, status: 'pendente', ts: Date.now() }; db.redemptions.push(red); store.save();
    return { redemption: red, gcoins: user.gcoins };
  });

  /* suporte com IA */
  const SUPPORT_SYSTEM = 'Você é o suporte do GeekZS, plataforma geek com IA, comunidade, arena de batalhas, ranking, GCoins e eventos. Responda em português do Brasil, curto e direto. Fatos que você pode usar: plano Grátis (R$ 0); Pro (R$ 3 no primeiro mês, depois R$ 10 por mês); Ultra (R$ 30 por mês). Pagamento por PIX ou Mercado Pago: depois de confirmado, a equipe aprova a ativação do plano, que não é automática. GCoins são ganhas na arena e em atividades; o custo dos resgates é definido pelo administrador e os resgates ficam pendentes até a equipe aprovar. O evento é todo 3º domingo do mês, das 17:30 às 19:00, horário de Brasília. O ranking usa pontos de batalha contra a arena. Se não souber a resposta, diga que não sabe e sugira o botão "Falar com a equipe". Nunca invente preços, prazos, recursos ou dados de outras pessoas. Nunca peça senha.';
  const tOut = (t) => ({ id: t.id, subject: t.subject, status: t.status, messages: t.messages, createdAt: t.createdAt, updatedAt: t.updatedAt });
  add('GET', '/api/support/tickets', ({ user }) => { need(user); return { tickets: db.tickets.filter((t) => t.userId === user.id).slice(-20).reverse().map(tOut), ai: !!llm.pick() }; });
  add('POST', '/api/support/ask', async ({ user, body }) => {
    need(user); limit('ask:' + user.id, 12, 3600e3);
    const msg = str(body.message, 1500, 'Mensagem'); const now = Date.now();
    let t = body.ticketId ? db.tickets.find((x) => x.id === body.ticketId && x.userId === user.id) : null;
    if (body.ticketId && !t) throw new HttpError(404, 'Ticket não encontrado.');
    if (!t) { t = { id: uid(), userId: user.id, subject: msg.slice(0, 60), status: 'ia', messages: [], createdAt: now, updatedAt: now }; db.tickets.push(t); }
    if (t.status === 'resolvido') t.status = 'ia';
    t.messages.push({ role: 'user', text: msg, ts: now }); t.updatedAt = now;
    if (t.status === 'humano') { store.save(); return { ticket: tOut(t), note: 'A equipe vai responder aqui.' }; }
    if (!llm.pick()) { t.status = 'humano'; t.messages.push({ role: 'sistema', text: 'A IA de suporte está sem chave configurada no servidor. Sua mensagem foi enviada para a equipe.', ts: Date.now() }); store.save(); return { ticket: tOut(t), ai: false }; }
    try {
      const ctx = `Contexto do usuário: plano ${user.plan || 'gratis'}, ${user.gcoins} GC, nível ${levelOf(user)}.`;
      const hist = t.messages.filter((m) => m.role === 'user' || m.role === 'ia').slice(-10).map((m) => ({ role: m.role === 'ia' ? 'assistant' : 'user', content: m.text }));
      const text = await llm.complete({ system: SUPPORT_SYSTEM + ' ' + ctx, messages: hist, maxTokens: 400 });
      t.messages.push({ role: 'ia', text: text.slice(0, 2000), ts: Date.now() });
    } catch (e) {
      t.messages.push({ role: 'sistema', text: 'A IA não respondeu agora (' + (e.code || 'erro') + '). Use "Falar com a equipe" para atendimento humano.', ts: Date.now() });
    }
    t.updatedAt = Date.now(); store.save(); return { ticket: tOut(t), ai: true };
  });
  add('POST', '/api/support/escalate', ({ user, body }) => {
    need(user); const t = db.tickets.find((x) => x.id === body.ticketId && x.userId === user.id); if (!t) throw new HttpError(404, 'Ticket não encontrado.');
    t.status = 'humano'; t.messages.push({ role: 'sistema', text: 'Ticket enviado para a equipe.', ts: Date.now() }); t.updatedAt = Date.now(); store.save(); return { ticket: tOut(t) };
  });

  /* changelog público */
  add('GET', '/api/changelog', ({ user }) => { gate(user); return { entries: db.changelog.slice(0, 50) }; });

  /* ---------- painel: estatísticas, usuários, auditoria ---------- */
  const series = (items, key, days) => { const out = []; const end = new Date(); end.setHours(0, 0, 0, 0); for (let i = days - 1; i >= 0; i--) { const s = end.getTime() - i * DAY; out.push({ day: new Date(s).toISOString().slice(0, 10), n: items.filter((x) => x[key] >= s && x[key] < s + DAY).length }); } return out; };
  const SYS = { id: 'sistema', name: 'sistema' };
  add('GET', '/api/admin/stats', ({ user }) => {
    perm(user, 'stats.view'); const now = Date.now();
    const gIn = db.ledger.filter((l) => l.delta > 0).reduce((a, l) => a + l.delta, 0), gOut = db.ledger.filter((l) => l.delta < 0).reduce((a, l) => a - l.delta, 0);
    return {
      totals: { users: db.users.length, banned: db.users.filter((u) => u.banned).length, battles: db.battles.length, posts: db.posts.filter((p) => !p.hidden).length, ticketsOpen: db.tickets.filter((t) => t.status === 'humano').length, redemptionsPending: db.redemptions.filter((r) => r.status === 'pendente').length, gcoinsInCirculation: db.users.reduce((a, u) => a + u.gcoins, 0), gcoinsIssued: gIn, gcoinsSpent: gOut },
      usersByDay: series(db.users, 'createdAt', 14), battlesByDay: series(db.battles, 'ts', 14), postsByDay: series(db.posts, 'ts', 14),
      topChars: CHARACTERS.map((c) => ({ id: c.id, nome: c.nome, picks: db.battles.filter((b) => b.char === c.id).length, wins: db.battles.filter((b) => b.char === c.id && b.winner === 'p').length })),
      system: { uptimeS: Math.round((now - startedAt) / 1000), activeBattles: active.size, aiSupport: llm.pick(), providers: Object.values(providers).map((p) => ({ id: p.id, name: p.name, hasKey: !!p.key })), node: process.version, owners: user.role === 'owner' ? ownerEmails : undefined }
    };
  });
  add('GET', '/api/admin/roles', ({ user }) => { perm(user, 'users.view'); return { roles: ROLES.map((r) => ({ id: r, perms: permsOf({ role: r }) })), labels: rbac.LABELS, mine: user.role }; });
  add('GET', '/api/admin/users', ({ user, url }) => {
    perm(user, 'users.view'); const q = (url.searchParams.get('q') || '').toLowerCase(); const full = can(user, 'users.manage');
    return { users: db.users.filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.includes(q)).slice(0, 100).map((u) => { const o = { ...selfUser(u), banned: u.banned, protected: isProtected(u) }; delete o.perms; delete o.pendingApprovals; if (!full) delete o.email; return o; }) };
  });

  function validateAction(action, b) {
    const p = { reason: String(b.reason || '').slice(0, 200) };
    if (action === 'role') { if (!ASSIGNABLE.includes(b.role)) throw new HttpError(400, 'Cargo inválido.'); p.role = b.role; }
    else if (action === 'gcoins') { const d = Math.trunc(Number(b.amount)); if (!Number.isFinite(d) || d === 0 || Math.abs(d) > 100000) throw new HttpError(400, 'Valor inválido.'); p.amount = d; }
    else if (action === 'plan') { if (!['gratis', 'pro', 'ultra'].includes(b.plan)) throw new HttpError(400, 'Plano inválido.'); p.plan = b.plan; }
    else if (action !== 'ban' && action !== 'unban') throw new HttpError(400, 'Ação desconhecida.');
    return p;
  }
  function applyUserAction(u, action, p, actor, extra) {
    const tail = extra ? ' · ' + extra : '';
    switch (action) {
      case 'ban': case 'unban': { const prev = u.banned; u.banned = action === 'ban'; u.tv++; audit(actor, 'usuario.' + action, u.name, (p.reason || '') + tail, { type: 'ban', userId: u.id, prev }); break; }
      case 'role': { const prev = u.role; u.role = p.role; audit(actor, 'usuario.cargo', u.name, `${prev} → ${p.role}${tail}`, { type: 'role', userId: u.id, prev }); break; }
      case 'gcoins': { const before = u.gcoins; ledger(u, p.amount, 'Ajuste da administração: ' + (p.reason || 'sem motivo').slice(0, 120)); audit(actor, 'usuario.gcoins', u.name, `${p.amount > 0 ? '+' : ''}${p.amount} GC (${before} → ${u.gcoins})${tail}`, { type: 'gcoins', userId: u.id, delta: p.amount }); break; }
      case 'plan': { const prev = u.plan || 'gratis'; u.plan = p.plan; u.planUntil = null; audit(actor, 'usuario.plano', u.name, `${prev} → ${p.plan}${tail}`, { type: 'plan', userId: u.id, prev }); break; }
    }
  }
  function queueApproval(actor, u, action, payload, why, review) {
    if (db.approvals.some((a) => a.status === 'pendente' && a.kind === 'usuario' && a.targetId === u.id && a.action === action && JSON.stringify(a.payload) === JSON.stringify(payload))) throw new HttpError(409, 'Já existe um pedido igual aguardando o dono.');
    const a = { id: uid(), ts: Date.now(), kind: 'usuario', action, payload, targetId: u.id, targetName: u.name, actorId: actor.id, actorName: actor.name, actorRole: actor.role, why, review: review || null, status: 'pendente' };
    db.approvals.unshift(a); db.approvals.length = Math.min(db.approvals.length, 500);
    audit(actor, 'aprovacao.pedido', u.name, `${action}${payload.role ? ' → ' + payload.role : ''}${payload.amount ? ' ' + payload.amount + ' GC' : ''}${payload.plan ? ' → ' + payload.plan : ''} aguardando o dono`); store.save(); return a;
  }
  add('POST', '/api/admin/users/:id', async ({ user, params, body }) => {
    if (!can(user, 'users.manage') && !can(user, 'users.propose')) throw new HttpError(403, 'Seu cargo não tem esta permissão.');
    limit('uact:' + user.id, 30, 60e3);
    const u = userById(params.id); if (!u) throw new HttpError(404, 'Usuário não encontrado.');
    const action = String(body.action || ''); const payload = validateAction(action, body);
    if (u.id === user.id) throw new HttpError(400, 'Você não pode alterar a própria conta aqui.');
    const c = classify({ actor: user, target: u, action, payload, protectedTarget: isProtected(u) });
    if (c.tier === 'blocked') throw new HttpError(403, c.why);
    if (c.tier === 'direct') { applyUserAction(u, action, payload, user); store.save(); return { status: 'executado', user: { ...selfUser(u), banned: u.banned } }; }
    if (c.tier === 'review') {
      const v = await security.review({ actor: user, target: u, action, payload });
      if (v.decisao === 'aprovar') { applyUserAction(u, action, payload, user, `revisão ${v.reviewer === 'ia' ? 'da IA de segurança' : 'por regras fixas'}: ${v.motivo}`); store.save(); return { status: 'executado', review: v, user: { ...selfUser(u), banned: u.banned } }; }
      if (v.decisao === 'recusar') { audit(user, 'usuario.bloqueado', u.name, `${action}: ${v.motivo}`); store.save(); throw new HttpError(403, 'Bloqueado pela IA de segurança: ' + v.motivo); }
      const a = queueApproval(user, u, action, payload, c.why, v); return { status: 'pendente', approval: a, review: v };
    }
    const a = queueApproval(user, u, action, payload, c.why, null); return { status: 'pendente', approval: a };
  });
  add('GET', '/api/admin/audit', ({ user }) => { perm(user, 'audit.view'); return { audit: db.audit.slice(0, 100) }; });
  add('POST', '/api/admin/audit/:id/undo', ({ user, params }) => {
    perm(user, 'audit.undo'); const a = db.audit.find((x) => x.id === params.id); if (!a || !a.undo || a.undone) throw new HttpError(404, 'Registro sem desfazer disponível.');
    const u = userById(a.undo.userId); if (!u) throw new HttpError(404, 'Usuário não existe mais.');
    if (isProtected(u)) throw new HttpError(403, 'Contas de dono são protegidas.');
    if (a.undo.type === 'ban') { u.banned = a.undo.prev; u.tv++; } else if (a.undo.type === 'role') u.role = a.undo.prev; else if (a.undo.type === 'plan') u.plan = a.undo.prev; else if (a.undo.type === 'gcoins') ledger(u, -a.undo.delta, 'Desfazer ajuste ' + a.id);
    a.undone = true; audit(user, 'desfazer', u.name, a.action); store.save(); return { ok: true };
  });

  /* ---------- fila de aprovação do dono ---------- */
  add('GET', '/api/owner/approvals', ({ user, url }) => {
    perm(user, 'approvals.decide'); const st = url.searchParams.get('status');
    return { approvals: db.approvals.filter((a) => !st || a.status === st).slice(0, 100), pending: db.approvals.filter((a) => a.status === 'pendente').length };
  });
  add('POST', '/api/owner/approvals/:id', ({ user, params, body }) => {
    perm(user, 'approvals.decide'); const a = db.approvals.find((x) => x.id === params.id); if (!a || a.status !== 'pendente') throw new HttpError(404, 'Pedido não está pendente.');
    const note = String(body.note || '').slice(0, 200);
    if (body.decision === 'recusar') { a.status = 'recusado'; a.decidedBy = user.name; a.decidedAt = Date.now(); a.note = note; audit(user, 'aprovacao.recusar', a.targetName, `${a.action} pedido por ${a.actorName}`); store.save(); return { approval: a }; }
    if (body.decision !== 'aprovar') throw new HttpError(400, 'Decisão inválida.');
    if (a.kind === 'resgate') {
      const r = db.redemptions.find((x) => x.id === a.redemptionId); if (!r || r.status !== 'pendente') { a.status = 'expirado'; store.save(); throw new HttpError(409, 'O resgate já foi decidido.'); }
      decideRedemption(r, a.payload.action, user, `pedido por ${a.actorName}`);
    } else {
      const u = userById(a.targetId); if (!u) { a.status = 'expirado'; store.save(); throw new HttpError(404, 'Usuário não existe mais.'); }
      if (isProtected(u)) throw new HttpError(403, 'Contas de dono são protegidas.');
      applyUserAction(u, a.action, a.payload, user, `pedido por ${a.actorName}, aprovado por ${user.name}`);
    }
    a.status = 'aprovado'; a.decidedBy = user.name; a.decidedAt = Date.now(); a.note = note; store.save(); return { approval: a };
  });
  /* ---------- suporte, resgates, recompensas, novidades ---------- */
  add('GET', '/api/admin/tickets', ({ user }) => { perm(user, 'tickets.manage'); return { tickets: db.tickets.filter((t) => t.status !== 'ia' || t.messages.some((m) => m.role === 'admin')).slice(-50).reverse().map((t) => ({ ...tOut(t), user: (userById(t.userId) || {}).name || '?' })) }; });
  add('POST', '/api/admin/tickets/:id', ({ user, params, body }) => {
    perm(user, 'tickets.manage'); const t = db.tickets.find((x) => x.id === params.id); if (!t) throw new HttpError(404, 'Ticket não encontrado.');
    if (body.reply) { t.messages.push({ role: 'admin', text: str(body.reply, 1500, 'Resposta'), ts: Date.now() }); t.status = 'humano'; }
    if (body.status === 'resolvido' || body.status === 'humano') t.status = body.status;
    t.updatedAt = Date.now(); audit(user, 'ticket.' + (body.reply ? 'responder' : 'status'), t.id, t.subject); store.save(); return { ticket: tOut(t) };
  });
  add('GET', '/api/admin/redemptions', ({ user }) => { perm(user, 'redemptions.manage'); return { redemptions: db.redemptions.slice(-50).reverse().map((r) => ({ ...r, user: (userById(r.userId) || {}).name || '?' })) }; });
  function decideRedemption(r, action, actor, extra) {
    const u = userById(r.userId); const tail = extra ? ' · ' + extra : '';
    if (action === 'approve') { r.status = 'aprovado'; if (u && r.reward === 'pro-mes') { u.plan = 'pro'; u.planUntil = Date.now() + 30 * DAY; } audit(actor, 'resgate.aprovar', u ? u.name : '?', r.nome + tail); }
    else { r.status = 'recusado'; if (u) ledger(u, r.custo, 'Estorno: ' + r.nome); audit(actor, 'resgate.recusar', u ? u.name : '?', r.nome + tail); }
    r.decidedAt = Date.now();
  }
  add('POST', '/api/admin/redemptions/:id', ({ user, params, body }) => {
    perm(user, 'redemptions.manage'); const r = db.redemptions.find((x) => x.id === params.id); if (!r || r.status !== 'pendente') throw new HttpError(404, 'Pedido não está pendente.');
    if (body.action !== 'approve' && body.action !== 'reject') throw new HttpError(400, 'Ação inválida.');
    const u = userById(r.userId);
    if (body.action === 'approve' && r.reward === 'pro-mes' && user.role !== 'owner') {
      if (db.approvals.some((a) => a.status === 'pendente' && a.redemptionId === r.id)) throw new HttpError(409, 'Já aguardando o dono.');
      const a = { id: uid(), ts: Date.now(), kind: 'resgate', action: 'plan', payload: { action: 'approve' }, redemptionId: r.id, targetId: r.userId, targetName: u ? u.name : '?', actorId: user.id, actorName: user.name, actorRole: user.role, why: 'Resgate que concede plano pago passa pelo dono.', review: null, status: 'pendente' };
      db.approvals.unshift(a); audit(user, 'aprovacao.pedido', a.targetName, 'resgate ' + r.nome); store.save(); return { status: 'pendente', approval: a };
    }
    decideRedemption(r, body.action, user); store.save(); return { status: 'executado', redemption: r };
  });
  add('POST', '/api/admin/rewards', ({ user, body }) => {
    perm(user, 'rewards.manage'); const r = db.meta.rewards.find((x) => x.id === body.id); if (!r) throw new HttpError(404, 'Recompensa inexistente.');
    const c = Math.trunc(Number(body.custo)); if (!(c >= 1 && c <= 1e6)) throw new HttpError(400, 'Custo inválido.');
    const old = r.custo; r.custo = c; audit(user, 'recompensa.custo', r.nome, `${old} → ${c} GC`); changelog.note(`Custo de resgate "${r.nome}" alterado de ${old} para ${c} GC.`, { title: 'Economia' }); store.save(); return { rewards: db.meta.rewards };
  });
  add('POST', '/api/admin/changelog', ({ user, body }) => {
    perm(user, 'changelog.publish'); const title = str(body.title, 80, 'Título'), text = str(body.text, 600, 'Texto');
    const e = changelog.entry({ auto: false, title, changes: [{ kind: 'nota', text }], by: user.name }); audit(user, 'changelog.nota', e.id, title); return { entry: e };
  });

  /* ---------- planos e pagamentos (PIX manual, confirmado pelo dono) ---------- */
  const planList = () => db.meta.plans.map((p) => ({ ...p }));
  const planById = (id) => db.meta.plans.find((p) => p.id === id);
  const pixReady = () => !!(db.meta.settings.pixKey || '').trim();
  add('GET', '/api/plans', ({ user }) => {
    gate(user);
    const mine = user ? db.payments.filter((p) => p.userId === user.id).slice(0, 10) : [];
    const first = (id) => !db.payments.some((p) => user && p.userId === user.id && p.plan === id && p.status === 'confirmado');
    return { plans: planList().map((p) => ({ ...p, priceCents: user && first(p.id) ? p.primeiroMesCents : p.mensalCents, firstMonth: !!user && first(p.id) })), pix: { available: pixReady(), name: db.meta.settings.pixName || '', key: user && pixReady() ? db.meta.settings.pixKey : undefined }, mine };
  });
  add('POST', '/api/payments', ({ user, body }) => {
    need(user); limit('pay:' + user.id, 6, 3600e3);
    if (!pixReady()) throw new HttpError(503, 'Pagamento ainda não configurado: o dono não cadastrou a chave PIX.');
    const plan = planById(body.plan); if (!plan) throw new HttpError(400, 'Plano inválido.');
    if (user.role === 'owner') throw new HttpError(400, 'Contas de dono já têm o plano owner.');
    if (db.payments.some((p) => p.userId === user.id && p.status === 'pendente')) throw new HttpError(409, 'Você já tem um pagamento aguardando confirmação.');
    const first = !db.payments.some((p) => p.userId === user.id && p.plan === body.plan && p.status === 'confirmado');
    const p = { id: uid(), ts: Date.now(), userId: user.id, userName: user.name, plan: body.plan, cents: first ? plan.primeiroMesCents : plan.mensalCents, firstMonth: first, method: 'pix', note: String(body.note || '').slice(0, 200), status: 'pendente' };
    db.payments.unshift(p); audit(user, 'pagamento.pedido', user.name, `${p.plan} R$ ${(p.cents / 100).toFixed(2)}`); store.save();
    return { payment: p, pix: { name: db.meta.settings.pixName || '', key: db.meta.settings.pixKey } };
  });
  add('POST', '/api/payments/:id/cancel', ({ user, params }) => {
    need(user); const p = db.payments.find((x) => x.id === params.id && x.userId === user.id); if (!p || p.status !== 'pendente') throw new HttpError(404, 'Pagamento não está pendente.');
    p.status = 'cancelado'; p.decidedAt = Date.now(); store.save(); return { payment: p };
  });
  add('GET', '/api/owner/payments', ({ user }) => {
    perm(user, 'payments.view'); const now = Date.now(); const ok = db.payments.filter((p) => p.status === 'confirmado');
    const byPlan = {}; ok.forEach((p) => { byPlan[p.plan] = (byPlan[p.plan] || 0) + p.cents; });
    return {
      payments: db.payments.slice(0, 100),
      summary: { confirmedCents: ok.reduce((a, p) => a + p.cents, 0), last30Cents: ok.filter((p) => now - p.decidedAt < 30 * DAY).reduce((a, p) => a + p.cents, 0), pending: db.payments.filter((p) => p.status === 'pendente').length, byPlan, activeSubs: db.users.filter((u) => u.planUntil && u.planUntil > now && u.role !== 'owner').length },
      plans: planList(), settings: { pixKey: db.meta.settings.pixKey || '', pixName: db.meta.settings.pixName || '' }
    };
  });
  add('POST', '/api/owner/payments/:id', ({ user, params, body }) => {
    perm(user, 'payments.manage'); const p = db.payments.find((x) => x.id === params.id); if (!p || p.status !== 'pendente') throw new HttpError(404, 'Pagamento não está pendente.');
    const u = userById(p.userId);
    if (body.decision === 'confirmar') {
      if (!u) throw new HttpError(404, 'Usuário não existe mais.');
      if (!isProtected(u)) { u.plan = p.plan; u.planUntil = Math.max(u.planUntil || 0, Date.now()) + 30 * DAY; }
      p.status = 'confirmado'; audit(user, 'pagamento.confirmar', p.userName, `${p.plan} R$ ${(p.cents / 100).toFixed(2)}`);
    } else if (body.decision === 'recusar') { p.status = 'recusado'; audit(user, 'pagamento.recusar', p.userName, p.plan); }
    else throw new HttpError(400, 'Decisão inválida.');
    p.decidedAt = Date.now(); p.decidedBy = user.name; store.save(); return { payment: p };
  });
  add('POST', '/api/owner/plans/:id', ({ user, params, body }) => {
    perm(user, 'plans.manage'); const p = planById(params.id); if (!p) throw new HttpError(404, 'Plano inexistente.');
    const a = Math.trunc(Number(body.primeiroMesCents)), m = Math.trunc(Number(body.mensalCents));
    if (!(a >= 0 && a <= 1e6) || !(m >= 100 && m <= 1e6)) throw new HttpError(400, 'Preço inválido.');
    const old = `${p.primeiroMesCents}/${p.mensalCents}`; p.primeiroMesCents = a; p.mensalCents = m;
    audit(user, 'plano.preco', params.id, `${old} → ${a}/${m} centavos`); changelog.note(`Preço do plano ${p.nome || params.id} atualizado.`, { title: 'Planos' }); store.save(); return { plans: planList() };
  });
  add('GET', '/api/owner/settings', ({ user }) => { perm(user, 'settings.manage'); return { settings: { pixKey: db.meta.settings.pixKey || '', pixName: db.meta.settings.pixName || '' } }; });
  add('POST', '/api/owner/settings', ({ user, body }) => {
    perm(user, 'settings.manage');
    db.meta.settings.pixKey = String(body.pixKey || '').trim().slice(0, 120); db.meta.settings.pixName = String(body.pixName || '').trim().slice(0, 80);
    audit(user, 'config.pix', 'pix', db.meta.settings.pixKey ? 'chave PIX atualizada' : 'chave PIX removida'); store.save(); return { settings: { pixKey: db.meta.settings.pixKey, pixName: db.meta.settings.pixName } };
  });
  setInterval(() => { const now = Date.now(); let ch = false; db.users.forEach((u) => { if (u.planUntil && u.planUntil < now && u.role !== 'owner' && u.plan && u.plan !== 'gratis') { u.plan = 'gratis'; u.planUntil = null; ch = true; } }); if (ch) store.save(); }, 60e3).unref();

  const hub = makeHub({ db, store, HttpError, limit, audit, uid, str }); hub.install(add, need);
  const liveHooks = {};
  const live = makeLive({ db, store, HttpError, limit, audit, uid, publicUser, CHARACTERS, can, hooks: liveHooks }); live.install(add, need, perm);
  const social = makeSocial({ db, store, HttpError, limit, audit, uid, userById, live, can, ledger }); liveHooks.onBlock = social.onBlock; social.install(add, need, perm);
  const ai = makeAi({ db, secret, env, port, HttpError, limit, audit, store, saveGens: hub.saveGens }); ai.install(add, need, perm);
  const search = makeSearch({ db, env, HttpError, limit, store, planOf: ai.planOf }); search.install(add, need);

  /* ---------- despacho ---------- */
  async function handle(req, res, url, helpers) {
    if (!url.pathname.startsWith('/api/')) return false;
    const route = routes.find((r) => r.m === req.method && r.re.test(url.pathname)); if (!route) return false;
    try {
      const ip = helpers.clientIp(req);
      if (req.method !== 'GET') {
        if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Use Content-Type: application/json.');
        const o = req.headers.origin; if (o) { try { if (new URL(o).host !== req.headers.host && o !== (env.ALLOWED_ORIGIN || '')) throw 0; } catch { throw new HttpError(403, 'Origem não permitida.'); } }
      }
      let body = {};
      if (req.method === 'POST' || req.method === 'DELETE') { const t = await helpers.readBody(req, 64 * 1024); if (t) { try { body = JSON.parse(t); } catch { throw new HttpError(400, 'JSON inválido.'); } } if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Corpo inválido.'); }
      const params = route.re.exec(url.pathname).groups || {};
      const out = await route.fn({ req, res, url, params, body, ip, user: currentUser(req) });
      // A resposta só confirma a mutação depois que o snapshot foi gravado.
      // Isso evita responder sucesso enquanto o debounce ainda está pendente.
      if (req.method !== 'GET' && typeof store.flush === 'function') await store.flush();
      helpers.json(res, 200, out); return true;
    } catch (e) {
      if (e instanceof HttpError) { helpers.fail(res, e.status, e.message); return true; }
      if (e && e.code === 'TOO_BIG') { helpers.fail(res, 413, 'Requisição grande demais.'); return true; }
      console.error('[api]', e); helpers.fail(res, 500, 'Erro interno do servidor.'); return true;
    }
  }
  return { handle, currentUser, changelog, llm, db, ai, hub };
}
module.exports = { createApi };
