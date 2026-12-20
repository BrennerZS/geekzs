'use strict';

/*
 * Persistência remota do GeekZS usando a REST API do Supabase.
 * A service-role key é exclusivamente de servidor. Nunca use no navegador.
 */
const DEFAULT_DB = {
  users: [], battles: [], ledger: [], posts: [], tickets: [], audit: [],
  changelog: [], redemptions: [], meta: {}, approvals: [], payments: [],
};

function createSupabaseStore({ url, serviceRoleKey, fetchImpl = fetch, debounceMs = 250 }) {
  if (!url || !serviceRoleKey) throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.');
  const base = url.replace(/\/+$/, '');
  const endpoint = base + '/rest/v1/geekzs_state';
  const headers = {
    apikey: serviceRoleKey,
    Authorization: 'Bearer ' + serviceRoleKey,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  let db = { ...DEFAULT_DB };
  let timer = null;
  let pending = Promise.resolve();
  let closed = false;
  let revision = 0;

  async function request(path, options = {}) {
    const response = await fetchImpl(endpoint + path, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 500);
      throw new Error('Supabase HTTP ' + response.status + (detail ? ': ' + detail : ''));
    }
    return response.status === 204 ? null : response.json();
  }

  async function load() {
    const rows = await request('?id=eq.primary&select=payload,revision&limit=1');
    if (rows && rows.length) {
      if (!rows[0].payload || typeof rows[0].payload !== 'object' || Array.isArray(rows[0].payload)) {
        throw new Error('O estado salvo do GeekZS no Supabase está inválido; inicialização cancelada.');
      }
      db = { ...DEFAULT_DB, ...rows[0].payload };
      revision = Number(rows[0].revision) || 1;
    }
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (closed) return pending;
    const snapshot = JSON.stringify(db);
    pending = pending.then(async () => {
      await request('?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ id: 'primary', payload: JSON.parse(snapshot), revision: revision + 1, updated_at: new Date().toISOString() }),
      });
      revision += 1;
    });
    return pending;
  }

  function save() {
    if (closed) throw new Error('O armazenamento GeekZS já foi encerrado.');
    if (!timer) timer = setTimeout(() => { flush().catch((e) => console.error('[GeekZS Supabase store]', e)); }, debounceMs);
    if (timer.unref) timer.unref();
  }

  async function close() {
    await flush();
    closed = true;
  }

  return load().then(() => ({ db, save, flush, close, revision: () => revision }));
}

module.exports = { createSupabaseStore, DEFAULT_DB };
