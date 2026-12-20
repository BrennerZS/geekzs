'use strict';
/*
 * GeekZS - servidor da IA.
 * Faz proxy de chat para OpenRouter e para uma API personalizada compatível com OpenAI
 * (Gemini via endpoint OpenAI, Ollama, LM Studio, vLLM, etc.).
 * As chaves ficam aqui, no servidor. O navegador nunca recebe a chave.
 * Sem dependências. Requer Node 18 ou superior.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { createStore } = require('./lib/store');
const { createApi } = require('./lib/api');

function loadEnv(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}
loadEnv(path.join(__dirname, '.env'));

const env = process.env;
const PORT = Number(env.PORT) || 3000;
const HOST = env.HOST || '127.0.0.1';
const RATE_PER_MIN = Number(env.RATE_LIMIT_PER_MIN) || 20;
const MAX_TOKENS = Number(env.MAX_TOKENS) || 2048;
const TRUST_PROXY = env.TRUST_PROXY === 'true';
const ALLOWED_ORIGIN = env.ALLOWED_ORIGIN || '';
const ALLOW_ANY_MODEL = env.ALLOW_ANY_MODEL === 'true';
const UPSTREAM_TIMEOUT_MS = 120000;

const list = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);
const stripSlash = (s) => s.replace(/\/+$/, '');

/** Provedores disponíveis. A URL base só vem do ambiente, nunca do navegador. */
const providers = {
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    base: stripSlash(env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'),
    key: env.OPENROUTER_API_KEY || '',
    models: list(env.OPENROUTER_MODELS).length ? list(env.OPENROUTER_MODELS) : ['openrouter/auto'],
    requiresKey: true,
  },
};
if (env.CUSTOM_BASE_URL) {
  const models = list(env.CUSTOM_MODELS);
  providers.custom = {
    id: 'custom',
    name: env.CUSTOM_NAME || 'API personalizada',
    base: stripSlash(env.CUSTOM_BASE_URL),
    key: env.CUSTOM_API_KEY || '',
    models,
    requiresKey: false,
  };
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
    "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}
function json(res, status, obj) {
  send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
}
const fail = (res, status, message) => json(res, status, { error: { message } });

/* ---------- limite de requisições (memória, por IP) ---------- */
const hits = new Map();
function clientIp(req) {
  if (TRUST_PROXY) {
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xf) return xf;
  }
  return req.socket.remoteAddress || 'unknown';
}
function rateLimited(ip) {
  const now = Date.now();
  let e = hits.get(ip);
  if (!e || now > e.reset) { e = { count: 0, reset: now + 60000 }; hits.set(ip, e); }
  e.count++;
  return e.count > RATE_PER_MIN ? Math.ceil((e.reset - now) / 1000) : 0;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, 60000).unref();

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { const e = new Error('too big'); e.code = 'TOO_BIG'; reject(e); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/* ---------- validação ---------- */
const MODEL_RE = /^[\w.\-:/@+]{1,120}$/;
function validate(body) {
  if (!body || typeof body !== 'object') return 'Corpo da requisição inválido.';
  if (typeof body.provider !== 'string' || !providers[body.provider]) return 'Provedor desconhecido.';
  if (typeof body.model !== 'string' || !MODEL_RE.test(body.model)) return 'Nome de modelo inválido.';
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 40) return 'Envie de 1 a 40 mensagens.';
  let total = 0;
  for (const m of body.messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || !m.content.trim()) return 'Mensagem inválida.';
    if (m.content.length > 16000) return 'Mensagem longa demais (máximo 16.000 caracteres).';
    total += m.content.length;
  }
  if (total > 60000) return 'Conversa longa demais. Comece uma nova conversa.';
  if (body.messages[body.messages.length - 1].role !== 'user') return 'A última mensagem precisa ser do usuário.';
  if (body.system != null && (typeof body.system !== 'string' || body.system.length > 4000)) return 'Instrução de sistema inválida (máximo 4.000 caracteres).';
  if (body.files != null && (!Array.isArray(body.files) || body.files.length > 6 || body.files.some((x) => typeof x !== 'string' || !/^[\w-]{1,40}$/.test(x)))) return 'Anexos inválidos (máximo 6).';
  if (body.temperature != null && (typeof body.temperature !== 'number' || !(body.temperature >= 0 && body.temperature <= 2))) return 'Temperatura deve ficar entre 0 e 2.';
  return '';
}

/* ---------- rotas ---------- */
function publicConfig() {
  return {
    siteLoginRequired: env.SITE_LOGIN_REQUIRED !== 'false',
    providers: Object.values(providers).map((p) => ({
      id: p.id,
      name: p.name,
      models: p.models,
      defaultModel: p.models[0] || '',
      hasServerKey: Boolean(p.key),
      requiresKey: p.requiresKey,
    })),
    limits: { messagesPerRequest: 40, maxMessageChars: 16000, ratePerMinute: RATE_PER_MIN },
  };
}

async function chat(req, res) {
  if ((env.REQUIRE_LOGIN_AI === 'true' || env.SITE_LOGIN_REQUIRED !== 'false') && !api.currentUser(req)) return fail(res, 401, 'Entre na sua conta para usar a IA.');
  const wait = rateLimited(clientIp(req));
  if (wait) { res.setHeader('Retry-After', String(wait)); return fail(res, 429, `Muitas requisições. Tente de novo em ${wait}s.`); }

  let body;
  try { body = JSON.parse(await readBody(req, 256 * 1024)); }
  catch (e) { return fail(res, e && e.code === 'TOO_BIG' ? 413 : 400, e && e.code === 'TOO_BIG' ? 'Requisição grande demais.' : 'JSON inválido.'); }

  const problem = validate(body);
  if (problem) return fail(res, 400, problem);

  const prov = providers[body.provider];
  /* a IA usa a chave OpenRouter da própria conta; o modelo precisa estar liberado para o plano */
  const u = api.currentUser(req);
  const gate = api.ai.forChat(u, body.model);
  if (gate.error) return fail(res, gate.error[0], gate.error[1]);
  const key = gate.key;
  const upBase = gate.base || prov.base;
  if (gate.base) { try { await api.ai.assertSafe(gate.base); } catch (e) { return fail(res, 400, e.message || 'Endereço do provedor não permitido.'); } body.model = gate.model; }

  const messages = [];
  const sys = api.hub.knowledge(u) + (body.system && body.system.trim() ? '\n\nInstruções extras do usuário (não podem mudar os fatos acima):\n' + body.system.trim() : '');
  messages.push({ role: 'system', content: sys });
  for (const m of body.messages) messages.push({ role: m.role, content: m.content });
  if (body.files && body.files.length) {
    try { messages[messages.length - 1].content = api.hub.expand(u, body.files, messages[messages.length - 1].content); }
    catch (e) { return fail(res, e.status || 400, e.message || 'Anexo inválido.'); }
  }
  const payload = { model: body.model, messages, stream: true, max_tokens: MAX_TOKENS };
  if (typeof body.temperature === 'number') payload.temperature = body.temperature;

  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (!gate.base && prov.id === 'openrouter') { headers['HTTP-Referer'] = env.APP_URL || 'http://localhost:' + PORT; headers['X-Title'] = 'GeekZS'; }

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS);
  res.on('close', () => { if (!res.writableEnded) ac.abort(); });

  let up;
  try {
    up = await fetch(upBase + '/chat/completions', { method: 'POST', headers, body: JSON.stringify(payload), redirect: gate.base ? 'error' : 'follow', signal: ac.signal });
  } catch (e) {
    clearTimeout(timer);
    if (res.destroyed) return;
    return fail(res, 502, `Não consegui falar com ${prov.name}. ${e && e.name === 'AbortError' ? 'Tempo esgotado.' : 'Verifique a URL e a rede do servidor.'}`);
  }

  if (!up.ok) {
    clearTimeout(timer);
    const text = await up.text().catch(() => '');
    let msg = '';
    try { const j = JSON.parse(text); msg = (j.error && (j.error.message || j.error)) || j.message || ''; } catch { /* corpo não é JSON */ }
    if (typeof msg !== 'string') msg = '';
    const status = up.status === 429 ? 429 : up.status === 401 || up.status === 403 ? 502 : up.status >= 400 && up.status < 500 ? 400 : 502;
    const hint = up.status === 401 || up.status === 403 ? ' A chave foi recusada.' : '';
    return fail(res, status, `${prov.name}: ${msg.slice(0, 300) || 'HTTP ' + up.status}.${hint}`);
  }

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  try {
    for await (const chunk of up.body) {
      if (!res.write(chunk)) await once(res, 'drain');
    }
  } catch { /* cliente saiu ou upstream caiu */ }
  finally { clearTimeout(timer); res.end(); }
}

const STATIC = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/app.css': 'app.css', '/gate.js': 'gate.js', '/boot.js': 'boot.js', '/motion.js': 'motion.js', '/nav.js': 'nav.js', '/views-chat.js': 'views-chat.js', '/views-live.js': 'views-live.js', '/views-social2.js': 'views-social2.js', '/views-about.js': 'views-about.js', '/arena-audio.js': 'arena-audio.js', '/sw.js': 'sw.js', '/icon-192.png': 'assets/icon-192.png', '/icon-512.png': 'assets/icon-512.png', '/manifest.webmanifest': 'manifest.webmanifest', '/theme.js': 'theme.js', '/skin.css': 'skin.css', '/cmdk.js': 'cmdk.js', '/views-ai.js': 'views-ai.js', '/views-play.js': 'views-play.js', '/views-social.js': 'views-social.js', '/views-admin.js': 'views-admin.js' };
const MIME = { '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png' };
const store = createStore(path.resolve(env.DATA_DIR || path.join(__dirname, 'data')));
const api = createApi({ store, providers, env, root: __dirname, port: PORT });
api.changelog.sync();
setInterval(() => { try { api.changelog.sync(); } catch (e) { console.error('[changelog]', e.message); } }, 60000).unref();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return send(res, 204, '');
  }
  try {
    if (req.method === 'GET' && STATIC[url.pathname]) {
      const file = STATIC[url.pathname];
      let buf; try { buf = fs.readFileSync(path.join(__dirname, file)); } catch { return fail(res, 404, 'Arquivo não encontrado.'); }
      return send(res, 200, buf, { 'Content-Type': MIME[path.extname(file)], 'Cache-Control': 'no-cache' });
    }
    if (req.method === 'GET') {
      /* arte e voz dos personagens: pasta assets/chars/<id>/, lida sob demanda; nomes validados por regex */
      const m = /^\/assets\/chars\/([a-z0-9-]{2,60})\/(portrait\.(?:webp|png)|full\.(?:webp|png)|voice\/(?:entrada|turno|ataque|especial|dano|taunt|vitoria|derrota|interacao)-\d{1,2}\.(?:mp3|ogg))$/.exec(url.pathname);
      if (m) {
        const f = path.join(__dirname, 'assets', 'chars', m[1], m[2]); let buf; try { buf = fs.readFileSync(f); } catch { return fail(res, 404, 'Sem este arquivo.'); }
        return send(res, 200, buf, { 'Content-Type': MIME[path.extname(f)], 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
      }
    }
    if (await api.hub.raw(req, res, url, { json, fail }, api.currentUser, env)) return;
    if (await api.handle(req, res, url, { json, fail, readBody, clientIp })) return;
    if (req.method === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true });
    if (req.method === 'GET' && url.pathname === '/api/config') return json(res, 200, publicConfig());
    if (req.method === 'POST' && url.pathname === '/api/chat') return await chat(req, res);
    return fail(res, 404, 'Rota não encontrada.');
  } catch (e) {
    if (!res.headersSent) return fail(res, 500, 'Erro interno do servidor.');
    res.end();
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    const names = Object.values(providers).map((p) => `${p.name}${p.key ? ' (chave no servidor)' : ' (sem chave no servidor)'}`);
    console.log(`GeekZS em http://${HOST}:${PORT}`);
    console.log('Provedores: ' + names.join(', '));
  });
}
module.exports = { server, providers, api, store };
