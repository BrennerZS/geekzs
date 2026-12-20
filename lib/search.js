'use strict';
/* Busca na web e em negócios locais pela API do Brave Search. A chave fica só no servidor (BRAVE_API_KEY).
   Respeita o limite: contador mensal (BRAVE_MONTHLY_LIMIT, padrão 1800), 1 requisição por segundo e teto diário por plano.
   Sem chave ou sem cota, a rota responde com o motivo real: nada de resultados inventados. */
const DAILY = { gratis: 10, pro: 60, ultra: 200, owner: 1000 };
const clean = (s, n) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const httpUrl = (u) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

function makeSearch({ db, env, HttpError, limit, store, planOf }) {
  const key = (env.BRAVE_API_KEY || '').trim();
  const base = (env.BRAVE_BASE_URL || 'https://api.search.brave.com/res/v1').replace(/\/+$/, '');
  const monthly = Math.max(1, Number(env.BRAVE_MONTHLY_LIMIT) || 1800);
  if (!db.meta.search) db.meta.search = { month: '', n: 0 };
  const month = () => new Date().toISOString().slice(0, 7);
  const used = () => (db.meta.search.month === month() ? db.meta.search.n : 0);
  const spend = (k) => { if (db.meta.search.month !== month()) db.meta.search = { month: month(), n: 0 }; db.meta.search.n += k; store.save(); };
  let last = 0, chain = Promise.resolve();
  const paced = (fn) => { const run = chain.then(async () => { const wait = last + 1100 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); last = Date.now(); return fn(); }); chain = run.catch(() => {}); return run; };
  async function brave(path, params, hdr) {
    return paced(async () => {
      const u = new URL(base + path); for (const [k, v] of params) u.searchParams.append(k, v);
      let r; try { r = await fetch(u, { headers: { Accept: 'application/json', 'X-Subscription-Token': key, ...hdr }, signal: AbortSignal.timeout(12000) }); }
      catch (e) { throw new HttpError(502, 'Não consegui falar com o Brave Search: ' + (e.name === 'TimeoutError' ? 'tempo esgotado.' : 'verifique a rede do servidor.')); }
      if (r.status === 401 || r.status === 403) throw new HttpError(502, 'O Brave Search recusou a chave do servidor (BRAVE_API_KEY).');
      if (r.status === 429) throw new HttpError(429, 'O limite do Brave Search foi atingido agora. Tente de novo em instantes.');
      if (r.status === 422 || r.status === 400) {
        let d = ''; try { const e = await r.json(); d = clean(JSON.stringify((e && (e.error || e.detail || e.message)) || e), 300); } catch { /* corpo ilegível */ }
        console.error('[search] Brave recusou a requisição (HTTP ' + r.status + ') ' + path + ': ' + d);
        throw new HttpError(502, 'O Brave Search recusou os parâmetros desta busca (HTTP ' + r.status + '). O erro foi registrado no servidor; tente outra consulta.');
      }
      if (r.status >= 500) throw new HttpError(502, 'O Brave Search está instável agora (HTTP ' + r.status + '). Tente de novo em instantes.');
      if (!r.ok) throw new HttpError(502, 'Brave Search respondeu HTTP ' + r.status + '.');
      spend(1);
      return r.json();
    });
  }
  const dayKey = () => new Date().toISOString().slice(0, 10);
  const userUsed = (u) => (u.srchDay === dayKey() ? u.srchN || 0 : 0);
  function status(u) { return { available: !!key && used() < monthly, configured: !!key, reason: !key ? 'A busca na web está desligada: o dono precisa definir BRAVE_API_KEY no servidor.' : used() >= monthly ? 'O limite mensal da busca já foi usado. Volta no mês que vem.' : '', dailyLimit: DAILY[planOf(u)], usedToday: userUsed(u), monthly: u.role === 'owner' ? { used: used(), limit: monthly } : undefined }; }
  function parseLoc(l) {
    const a = l.postal_address || {}, c = l.contact || {}, rt = l.rating || {}, co = Array.isArray(l.coordinates) ? l.coordinates : [];
    const today = l.opening_hours && Array.isArray(l.opening_hours.current_day) ? l.opening_hours.current_day[0] : null;
    return { id: clean(l.id, 80), name: clean(l.title, 120), address: clean(a.displayAddress || [a.streetAddress, a.addressLocality, a.addressRegion].filter(Boolean).join(', '), 200), phone: clean(c.telephone || l.phone, 40), site: httpUrl(l.provider_url || l.url), rating: Number(rt.ratingValue) || null, reviews: Number(rt.reviewCount || rt.ratingCount) || null, price: clean(l.price_range, 10), today: today ? clean(`${today.full_name || ''} ${today.opens || ''}–${today.closes || ''}`, 40) : '', lat: Number.isFinite(Number(co[0])) ? Number(co[0]) : null, lon: Number.isFinite(Number(co[1])) ? Number(co[1]) : null };
  }
  async function run(u, q, opts) {
    const st = status(u); if (!st.available) throw new HttpError(503, st.reason);
    if (userUsed(u) >= DAILY[planOf(u)]) throw new HttpError(429, `Limite diário de buscas do seu plano (${DAILY[planOf(u)]}) atingido.`);
    const need = opts.local ? 2 : 1; if (used() + need > monthly) throw new HttpError(503, 'O limite mensal da busca está acabando; não vou gastar o resto numa busca com negócios locais.');
    const hdr = { 'X-Loc-Country': 'BR' }; if (opts.city) hdr['X-Loc-City'] = opts.city;
    if (Number.isFinite(opts.lat) && Number.isFinite(opts.lon)) { hdr['X-Loc-Lat'] = String(opts.lat); hdr['X-Loc-Long'] = String(opts.lon); }
    const params = [['q', q], ['count', '8'], ['country', 'BR'], ['search_lang', 'pt-br'], ['ui_lang', 'pt-BR'], ['safesearch', 'moderate'], ['text_decorations', 'false']]; if (opts.local) params.push(['result_filter', 'web,locations']);
    const j = await brave('/web/search', params, hdr);
    const web = ((j.web && j.web.results) || []).slice(0, 8).map((x) => ({ title: clean(x.title, 140), url: httpUrl(x.url), description: clean(x.description, 300), host: (() => { try { return new URL(x.url).hostname.replace(/^www\./, ''); } catch { return ''; } })() })).filter((x) => x.url);
    let places = [];
    if (opts.local) {
      const ids = ((j.locations && j.locations.results) || []).map((x) => x && x.id).filter(Boolean).slice(0, 5);
      if (ids.length) { const p = await brave('/local/pois', ids.map((i) => ['ids', i]), hdr); places = ((p && p.results) || []).map(parseLoc).filter((x) => x.name); }
    }
    u.srchDay = dayKey(); u.srchN = userUsed(u) + 1; store.save();
    return { query: q, web, places, source: 'Brave Search', usedToday: u.srchN, dailyLimit: DAILY[planOf(u)] };
  }
  function install(add, need) {
    add('GET', '/api/search/status', ({ user }) => { need(user); return status(user); });
    add('GET', '/api/search', async ({ user, url }) => {
      need(user); limit('srch:' + user.id, 10, 60e3);
      const q = clean(url.searchParams.get('q'), 200); if (q.length < 2) throw new HttpError(400, 'Digite pelo menos 2 caracteres.');
      return run(user, q, { local: url.searchParams.get('local') === '1', city: clean(url.searchParams.get('city'), 60), lat: parseFloat(url.searchParams.get('lat')), lon: parseFloat(url.searchParams.get('lon')) });
    });
  }
  return { install, status };
}
module.exports = { makeSearch };
