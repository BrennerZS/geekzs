'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function hashPassword(pw) { const salt = crypto.randomBytes(16); return 's1$' + salt.toString('hex') + '$' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function verifyPassword(pw, stored) {
  try { const [v, s, h] = String(stored).split('$'); if (v !== 's1') return false; const a = crypto.scryptSync(pw, Buffer.from(s, 'hex'), 64), b = Buffer.from(h, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); } catch { return false; }
}
function loadSecret(dir, env) {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 32) return env.SESSION_SECRET;
  if (env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET estável (mínimo 32 caracteres) é obrigatório em produção.');
  }
  const f = path.join(dir, 'secret.key');
  try { return fs.readFileSync(f, 'utf8').trim(); } catch { /* cria abaixo */ }
  const s = crypto.randomBytes(48).toString('hex'); fs.writeFileSync(f, s, { mode: 0o600 }); return s;
}
const b64 = (b) => Buffer.from(b).toString('base64url');
function makeSession(secret) {
  const sig = (p) => crypto.createHmac('sha256', secret).update(p).digest('base64url');
  return {
    sign(uid, tv, days = 14) { const p = b64(JSON.stringify({ u: uid, t: tv, e: Date.now() + days * 864e5 })); return p + '.' + sig(p); },
    verify(token) {
      if (typeof token !== 'string' || token.length > 400) return null;
      const [p, s] = token.split('.'); if (!p || !s) return null;
      const want = sig(p); if (s.length !== want.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want))) return null;
      try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.e > Date.now() ? o : null; } catch { return null; }
    }
  };
}
function parseCookies(h) { const o = {}; for (const part of String(h || '').split(';')) { const i = part.indexOf('='); if (i > 0) o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } return o; }

module.exports = { hashPassword, verifyPassword, loadSecret, makeSession, parseCookies };
