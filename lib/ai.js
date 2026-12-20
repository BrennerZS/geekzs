'use strict';
/* IA por conta: cada usuário conecta a própria chave do OpenRouter (guardada cifrada no servidor, AES-256-GCM).
   Os modelos liberados dependem do plano. Imagens usam o mesmo OpenRouter. Vídeo não tem API estável no OpenRouter: fica indisponível, sem fingir. */
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const RANK = { gratis: 0, pro: 1, ultra: 2, owner: 3 };
const FAMILY = { claude: 'Claude', gpt: 'GPT', gemini: 'Gemini' };
/* IDs são do OpenRouter. O dono pode corrigir em Owner → Modelos. O campo "listed" mostra se o OpenRouter confirmou o ID. */
const DEFAULT_MODELS = [
  { id: 'google/gemini-2.5-flash', label: 'Gemini Flash', family: 'gemini', tier: 'gratis', kind: 'chat' },
  { id: 'openai/gpt-5-mini', label: 'GPT mini', family: 'gpt', tier: 'gratis', kind: 'chat' },
  { id: 'anthropic/claude-haiku-5.5', label: 'Claude Haiku', family: 'claude', tier: 'pro', kind: 'chat' },
  { id: 'anthropic/claude-opus-5.5', label: 'Claude Opus', family: 'claude', tier: 'pro', kind: 'chat' },
  { id: 'openai/gpt-5', label: 'GPT-5', family: 'gpt', tier: 'pro', kind: 'chat' },
  { id: 'google/gemini-2.5-pro', label: 'Gemini Pro', family: 'gemini', tier: 'pro', kind: 'chat' },
  { id: 'anthropic/claude-fable-5.2', label: 'Claude Fable', family: 'claude', tier: 'ultra', kind: 'chat' },
  { id: 'openai/gpt-5.5', label: 'GPT-5.5', family: 'gpt', tier: 'ultra', kind: 'chat' },
  { id: 'google/gemini-3-pro-preview', label: 'Gemini 3 Pro', family: 'gemini', tier: 'ultra', kind: 'chat' },
  { id: 'google/gemini-2.5-flash-image', label: 'Gemini Flash Image', family: 'gemini', tier: 'gratis', kind: 'image' },
  { id: 'openai/gpt-5-image', label: 'GPT Image', family: 'gpt', tier: 'pro', kind: 'image' },
  { id: 'google/gemini-3-pro-image-preview', label: 'Gemini 3 Pro Image', family: 'gemini', tier: 'ultra', kind: 'image' }
];
const IMG_DAILY = { gratis: 5, pro: 40, ultra: 150, owner: 1000 };
const MODEL_RE = /^[\w.\-:/@+]{1,120}$/;
/* Roteadores compatíveis com a API da OpenAI. O usuário informa a URL e, se houver, a chave.
   9router: proxy local de código aberto (padrão http://localhost:20128/v1). ModelRouter: URL do serviço que o usuário usa. */
const ROUTERS = {
  '9router': { name: '9router', defaultBase: 'http://localhost:20128/v1', keyOptional: true, modelHint: 'ex.: cc/claude-opus-4-7 ou o nome de um combo' },
  modelrouter: { name: 'ModelRouter', defaultBase: '', keyOptional: false, modelHint: 'nome do modelo como o ModelRouter lista' },
};
function isPrivateIp(ip) {
  if (net.isIPv6(ip)) { const l = ip.toLowerCase(); if (l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l)) return true; const m = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); return m ? isPrivateIp(m[1]) : false; }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

function makeAi({ db, secret, env, port, HttpError, limit, audit, store, saveGens }) {
  const k = crypto.createHash('sha256').update('orkey|' + secret).digest();
  const base = (env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  const enc = (s) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(s, 'utf8'), c.final()]); return [iv, c.getAuthTag(), b].map((x) => x.toString('base64url')).join('.'); };
  const dec = (t) => { try { const [iv, tag, b] = t.split('.').map((x) => Buffer.from(x, 'base64url')); const d = crypto.createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag); return Buffer.concat([d.update(b), d.final()]).toString('utf8'); } catch { return ''; } };
  if (!db.meta.models) db.meta.models = DEFAULT_MODELS.map((m) => ({ ...m }));
  const planOf = (u) => (u.role === 'owner' ? 'owner' : u.plan === 'pro' || u.plan === 'ultra' ? u.plan : 'gratis');
  const allowed = (u, m) => RANK[planOf(u)] >= RANK[m.tier];
  const headers = (key) => ({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + key, 'HTTP-Referer': env.APP_URL || 'http://localhost:' + port, 'X-Title': 'GeekZS' });
  const keyOf = (u) => (u.orKey ? dec(u.orKey) : '');

  /* lista de IDs que o OpenRouter conhece (cache de 1h; só com chave do usuário) */
  let listed = { at: 0, ids: null };
  async function listedIds(key) {
    if (listed.ids && Date.now() - listed.at < 3600e3) return listed.ids;
    try { const r = await fetch(base + '/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(6000) }); if (!r.ok) return null; const j = await r.json(); const ids = new Set((j.data || []).map((m) => m.id)); if (ids.size) listed = { at: Date.now(), ids }; return ids.size ? ids : null; } catch { return null; }
  }
  const routerOf = (u, id) => (u.routers && u.routers[id]) || null;
  const activeId = (u) => (u.aiProvider && u.aiProvider !== 'openrouter' && routerOf(u, u.aiProvider) ? u.aiProvider : 'openrouter');
  function routerList(u) { return Object.entries(ROUTERS).map(([id, R]) => { const r = routerOf(u, id); return { id, name: R.name, connected: !!r, host: r ? (() => { try { return new URL(r.base).host; } catch { return ''; } })() : '', last4: r ? r.last4 || '' : '', model: r ? r.model : '', defaultBase: R.defaultBase, keyOptional: R.keyOptional, modelHint: R.modelHint }; }); }
  async function status(u) {
    const act = activeId(u); const key = keyOf(u);
    const providers = [{ id: 'openrouter', name: 'OpenRouter', connected: !!key, host: 'openrouter.ai', last4: u.orKeyLast4 || '' }, ...routerList(u)];
    const base0 = { provider: act, providers, plan: planOf(u), families: { ...FAMILY, router: 'Roteador' }, imageDaily: IMG_DAILY[planOf(u)], imageUsedToday: usedToday(u), imageProvider: 'openrouter', video: { available: false, reason: 'O OpenRouter ainda não oferece uma API de vídeo estável. Quando existir um modelo de vídeo confirmado, o dono liga aqui.' } };
    if (act !== 'openrouter') {
      const r = routerOf(u, act);
      return { ...base0, connected: true, last4: r.last4 || '', validated: r.checked !== false, models: [{ id: r.model, label: r.model, family: 'router', tier: 'gratis', kind: 'chat', allowed: allowedRouter(u), listed: null }], imageModels: db.meta.models.filter((m) => m.kind === 'image').map((m) => ({ ...m, allowed: allowed(u, m), listed: null })) };
    }
    const ids = key ? await listedIds(key) : null;
    const tag = (m) => ({ ...m, allowed: allowed(u, m), listed: ids ? ids.has(m.id) : null });
    return { ...base0, connected: !!key, last4: u.orKeyLast4 || '', validated: u.orKeyChecked !== false, models: db.meta.models.filter((m) => m.kind === 'chat').map(tag), imageModels: db.meta.models.filter((m) => m.kind === 'image').map(tag) };
  }
  const allowedRouter = (u) => RANK[planOf(u)] >= RANK[(db.meta.settings && db.meta.settings.routerMinPlan) || 'gratis'];
  /* Só endereços https públicos (ou http/privados se o dono liberar ALLOW_PRIVATE_PROVIDERS=true, para quem roda tudo na mesma máquina). */
  async function assertSafe(raw) {
    let u; try { u = new URL(String(raw || '').trim()); } catch { throw new HttpError(400, 'Endereço inválido. Use algo como https://meu-roteador.exemplo.com/v1'); }
    if (u.username || u.password || u.search || u.hash) throw new HttpError(400, 'Tire usuário, senha e parâmetros do endereço.');
    const priv = env.ALLOW_PRIVATE_PROVIDERS === 'true';
    if (u.protocol !== 'https:' && !(priv && u.protocol === 'http:')) throw new HttpError(400, 'O servidor só fala com endereços https. Para um roteador na mesma máquina do servidor, o dono precisa ligar ALLOW_PRIVATE_PROVIDERS=true.');
    if (!priv) {
      let addrs; try { addrs = net.isIP(u.hostname.replace(/^\[|\]$/g, '')) ? [{ address: u.hostname.replace(/^\[|\]$/g, '') }] : await dns.lookup(u.hostname, { all: true }); } catch { throw new HttpError(400, 'Não consegui resolver esse endereço.'); }
      if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new HttpError(400, 'Esse endereço aponta para uma rede privada. O servidor não acessa redes privadas.');
    }
    return u.origin + u.pathname.replace(/\/+$/, '');
  }
  const dayKey = () => new Date().toISOString().slice(0, 10);
  const usedToday = (u) => (u.imgDay === dayKey() ? u.imgN || 0 : 0);

  function install(add, need, perm) {
    add('GET', '/api/ai/status', async ({ user }) => { need(user); return await status(user); });
    async function saveKey(user, key, how) {
      if (!/^sk-or-[\w-]{16,300}$/.test(key)) throw new HttpError(400, 'Chave inválida. A chave do OpenRouter começa com sk-or- (crie em openrouter.ai/keys).');
      let checked = true;
      try {
        const r = await fetch(base + '/key', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000) });
        if (r.status === 401 || r.status === 403) throw new HttpError(400, 'O OpenRouter recusou esta chave. Confira se copiou inteira e se ela está ativa.');
        if (!r.ok) checked = false;
      } catch (e) { if (e instanceof HttpError) throw e; checked = false; }
      user.orKey = enc(key); user.orKeyLast4 = key.slice(-4); user.orKeyChecked = checked; audit(user, 'ia.chave', user.name, 'chave OpenRouter conectada' + (how ? ' (' + how + ')' : '')); store.save();
      return { ...(await status(user)), warning: checked ? '' : 'Não consegui falar com o OpenRouter agora, então a chave foi salva sem validação. Se a IA falhar, confira a chave.' };
    }
    add('POST', '/api/ai/key', async ({ user, body }) => {
      need(user); limit('aikey:' + user.id, 8, 600e3);
      return await saveKey(user, String(body.key || '').trim(), 'colada');
    });
    // Conectar com um clique: OAuth PKCE do OpenRouter. O OpenRouter não devolve 'state': o verificador fica só no servidor, preso ao usuário (um por vez).
    const pending = new Map();
    const b64u = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const authUrl = (env.OPENROUTER_AUTH_URL || 'https://openrouter.ai/auth').replace(/\/+$/, '');
    add('POST', '/api/ai/oauth/start', ({ user, body }) => {
      need(user); limit('aioauth:' + user.id, 10, 600e3);
      for (const [k, v] of pending) if (v.exp < Date.now()) pending.delete(k);
      let origin = String(env.APP_URL || body.origin || '').trim().replace(/\/+$/, '');
      let u; try { u = new URL(origin); } catch { throw new HttpError(400, 'Endereço do site inválido para o retorno do OpenRouter.'); }
      const local = ['localhost', '127.0.0.1'].includes(u.hostname);
      if (u.protocol !== 'https:' && !local) throw new HttpError(400, 'O OpenRouter só volta para endereços https (ou localhost). Defina APP_URL com o endereço https do site, ou cole a chave à mão.');
      const verifier = b64u(crypto.randomBytes(48));
      pending.set(user.id, { verifier, exp: Date.now() + 10 * 60e3 });
      const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
      const cb = u.origin + '/';
      return { url: authUrl + '?' + new URLSearchParams({ callback_url: cb, code_challenge: challenge, code_challenge_method: 'S256' }).toString(), callback: cb };
    });
    add('POST', '/api/ai/oauth/finish', async ({ user, body }) => {
      need(user); limit('aioauthf:' + user.id, 10, 600e3);
      const p = pending.get(user.id); pending.delete(user.id);
      const code = String(body.code || '');
      if (!p || p.exp < Date.now()) throw new HttpError(400, 'Este retorno do OpenRouter expirou ou não é desta conta. Clique em Conectar de novo.');
      if (!/^[\w.~-]{8,512}$/.test(code)) throw new HttpError(400, 'Código do OpenRouter inválido.');
      let j;
      try {
        const r = await fetch(base + '/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000), body: JSON.stringify({ code, code_verifier: p.verifier, code_challenge_method: 'S256' }) });
        j = await r.json().catch(() => ({}));
        if (!r.ok || !j.key) throw new HttpError(502, 'O OpenRouter não liberou a chave (' + r.status + '). Tente de novo ou cole a chave à mão.');
      } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(502, 'Não consegui falar com o OpenRouter agora. Tente de novo ou cole a chave à mão.'); }
      return await saveKey(user, String(j.key), 'um clique');
    });
    add('POST', '/api/ai/router', async ({ user, body }) => {
      need(user); limit('airouter:' + user.id, 10, 600e3);
      const id = String(body.provider || ''); const R = ROUTERS[id]; if (!R) throw new HttpError(400, 'Provedor desconhecido.');
      const url = await assertSafe(body.base || R.defaultBase);
      const key = String(body.key || '').trim(); if (key && !/^[\w.\-~+/=]{8,400}$/.test(key)) throw new HttpError(400, 'Chave com caracteres inválidos.');
      if (!key && !R.keyOptional) throw new HttpError(400, R.name + ' pede uma chave.');
      const model = String(body.model || '').trim(); if (!MODEL_RE.test(model)) throw new HttpError(400, 'Informe o nome do modelo (' + R.modelHint + ').');
      let checked = true;
      try {
        const r = await fetch(url + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {}, redirect: 'error', signal: AbortSignal.timeout(8000) });
        if (r.status === 401 || r.status === 403) throw new HttpError(400, R.name + ' recusou a chave.');
        if (!r.ok) checked = false;
      } catch (e) { if (e instanceof HttpError) throw e; checked = false; }
      user.routers = user.routers || {}; user.routers[id] = { base: url, enc: key ? enc(key) : '', last4: key ? key.slice(-4) : '', model, checked };
      user.aiProvider = id; audit(user, 'ia.roteador', user.name, R.name + ' conectado (' + new URL(url).host + ')'); store.save();
      return { ...(await status(user)), warning: checked ? '' : 'Não consegui falar com ' + R.name + ' agora, então salvei sem validar. Se a IA falhar, confira o endereço e a chave.' };
    });
    add('DELETE', '/api/ai/router/:provider', async ({ user, params }) => {
      need(user); const id = params && params.provider; if (!ROUTERS[id] || !routerOf(user, id)) throw new HttpError(404, 'Esse provedor não está conectado.');
      delete user.routers[id]; if (user.aiProvider === id) user.aiProvider = 'openrouter'; audit(user, 'ia.roteador', user.name, ROUTERS[id].name + ' removido'); store.save(); return await status(user);
    });
    add('POST', '/api/ai/provider', async ({ user, body }) => {
      need(user); const id = String(body.provider || '');
      if (id !== 'openrouter' && !routerOf(user, id)) throw new HttpError(400, 'Conecte esse provedor primeiro.');
      user.aiProvider = id; store.save(); return await status(user);
    });
    add('DELETE', '/api/ai/key', ({ user }) => { need(user); delete user.orKey; delete user.orKeyLast4; delete user.orKeyChecked; audit(user, 'ia.chave', user.name, 'chave OpenRouter removida'); store.save(); return { connected: false }; });
    add('POST', '/api/ai/image', async ({ user, body }) => {
      need(user); limit('aiimg:' + user.id, 6, 60e3);
      const key = keyOf(user); if (!key) throw new HttpError(400, 'Conecte sua chave do OpenRouter em Conta para gerar imagens.');
      const m = db.meta.models.find((x) => x.kind === 'image' && x.id === body.model); if (!m) throw new HttpError(400, 'Modelo de imagem inválido.');
      if (!allowed(user, m)) throw new HttpError(403, `Este modelo é do plano ${m.tier === 'ultra' ? 'Ultra' : 'Pro'}.`);
      const prompt = String(body.prompt || '').trim(); if (prompt.length < 3 || prompt.length > 1000) throw new HttpError(400, 'Descreva a imagem com 3 a 1000 caracteres.');
      const cap = IMG_DAILY[planOf(user)]; if (usedToday(user) >= cap) throw new HttpError(429, `Limite diário de imagens do seu plano (${cap}) atingido.`);
      let r; try { r = await fetch(base + '/chat/completions', { method: 'POST', headers: headers(key), signal: AbortSignal.timeout(90000), body: JSON.stringify({ model: m.id, modalities: ['image', 'text'], messages: [{ role: 'user', content: prompt }] }) }); }
      catch (e) { throw new HttpError(502, 'Não consegui falar com o OpenRouter: ' + (e.name === 'TimeoutError' ? 'tempo esgotado.' : 'verifique a rede do servidor.')); }
      if (!r.ok) { let msg = ''; try { const j = await r.json(); msg = (j.error && j.error.message) || ''; } catch {} throw new HttpError(r.status === 401 || r.status === 403 ? 502 : r.status === 402 ? 402 : 502, 'OpenRouter: ' + (String(msg).slice(0, 240) || 'HTTP ' + r.status) + (r.status === 402 ? ' (saldo insuficiente na sua conta OpenRouter)' : '')); }
      const j = await r.json(); const msg = j.choices && j.choices[0] && j.choices[0].message || {};
      const imgs = (msg.images || []).map((x) => x && x.image_url && x.image_url.url).filter((u) => typeof u === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(u) && u.length < 12e6).slice(0, 2);
      if (!imgs.length) throw new HttpError(502, 'O modelo não devolveu imagem. ' + (typeof msg.content === 'string' ? msg.content.slice(0, 200) : 'Tente outro modelo ou outro texto.'));
      user.imgDay = dayKey(); user.imgN = usedToday(user) + 1; store.save();
      const genIds = saveGens ? saveGens(user, prompt, m.id, imgs) : [];
      return { images: imgs, genIds, text: typeof msg.content === 'string' ? msg.content.slice(0, 300) : '', usedToday: user.imgN, daily: cap };
    });
    add('GET', '/api/owner/models', ({ user }) => { perm(user, 'models.manage'); return { models: db.meta.models }; });
    add('POST', '/api/owner/models', ({ user, body }) => {
      perm(user, 'models.manage'); const a = body.models; if (!Array.isArray(a) || a.length < 1 || a.length > 60) throw new HttpError(400, 'Envie de 1 a 60 modelos.');
      const seen = new Set(); const out = a.map((m) => { if (!m || !MODEL_RE.test(String(m.id)) || !FAMILY[m.family] || !(m.tier in RANK) || m.tier === 'owner' || !['chat', 'image'].includes(m.kind)) throw new HttpError(400, 'Modelo inválido: ' + JSON.stringify(m && m.id)); const key = m.kind + m.id; if (seen.has(key)) throw new HttpError(400, 'ID repetido: ' + m.id); seen.add(key); return { id: m.id, label: String(m.label || m.id).slice(0, 40), family: m.family, tier: m.tier, kind: m.kind }; });
      db.meta.models = out; audit(user, 'ia.modelos', 'catálogo', out.length + ' modelos'); store.save(); return { models: out };
    });
  }
  /* usado por server.js no chat: devolve a chave do usuário e confere o modelo contra o plano */
  function forChat(u, model) {
    if (!u) return { error: [401, 'Entre na sua conta para usar a IA.'] };
    const act = activeId(u);
    if (act !== 'openrouter') {
      const r = routerOf(u, act); const R = ROUTERS[act];
      if (!allowedRouter(u)) return { error: [403, 'Usar roteador próprio é do plano ' + ((db.meta.settings && db.meta.settings.routerMinPlan) === 'ultra' ? 'Ultra' : 'Pro') + '.'] };
      return { key: r.enc ? dec(r.enc) : '', base: r.base, model: r.model, provider: act, providerName: R.name };
    }
    const key = keyOf(u);
    if (!key) return { error: [400, 'Conecte o OpenRouter (ou outro provedor) em Conta → IA para conversar.'] };
    const m = db.meta.models.find((x) => x.kind === 'chat' && x.id === model);
    if (!m) return { error: [400, 'Modelo fora do catálogo do GeekZS.'] };
    if (!allowed(u, m)) return { error: [403, `O modelo ${m.label} é do plano ${m.tier === 'ultra' ? 'Ultra' : 'Pro'}.`] };
    return { key, provider: 'openrouter', providerName: 'OpenRouter' };
  }
  return { install, forChat, status, planOf, assertSafe };
}
module.exports = { makeAi, DEFAULT_MODELS };
