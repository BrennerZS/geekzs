'use strict';
/* Chamada não-streaming ao mesmo provedor do chat (OpenRouter ou API personalizada). Usada no suporte e no resumo do changelog. */
module.exports = function makeLlm(providers, env, port) {
  function pick() {
    const want = env.SUPPORT_PROVIDER;
    const order = want && providers[want] ? [want] : Object.keys(providers);
    for (const id of order) { const p = providers[id]; if (p.key || !p.requiresKey) { const model = env.SUPPORT_MODEL || p.models[0]; if (model) return { providerId: id, model }; } }
    return null;
  }
  async function complete({ system, messages, maxTokens = 500, temperature = 0.3, timeoutMs = 30000 }) {
    const sel = pick(); if (!sel) throw Object.assign(new Error('Nenhum provedor de IA com chave.'), { code: 'NO_KEY' });
    const prov = providers[sel.providerId];
    const headers = { 'Content-Type': 'application/json' };
    if (prov.key) headers.Authorization = 'Bearer ' + prov.key;
    if (prov.id === 'openrouter') { headers['HTTP-Referer'] = env.APP_URL || 'http://localhost:' + port; headers['X-Title'] = 'GeekZS Suporte'; }
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetch(prov.base + '/chat/completions', { method: 'POST', headers, signal: ac.signal, body: JSON.stringify({ model: sel.model, stream: false, max_tokens: maxTokens, temperature, messages: [{ role: 'system', content: system }, ...messages] }) });
      if (!r.ok) throw Object.assign(new Error('Provedor respondeu HTTP ' + r.status), { code: 'UPSTREAM' });
      const j = await r.json(); const text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (typeof text !== 'string' || !text.trim()) throw Object.assign(new Error('Resposta vazia do provedor.'), { code: 'EMPTY' });
      return text.trim();
    } catch (e) { if (e.name === 'AbortError') throw Object.assign(new Error('Tempo esgotado.'), { code: 'TIMEOUT' }); throw e; }
    finally { clearTimeout(t); }
  }
  return { complete, pick };
};
