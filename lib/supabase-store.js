'use strict';

/*
 * Persistência remota do GeekZS usando compare-and-swap por revisão.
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
  let db = structuredClone(DEFAULT_DB);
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
      db = { ...structuredClone(DEFAULT_DB), ...rows[0].payload };
      revision = Number(rows[0].revision) || 1;
    }
  }

  async function writeSnapshot(snapshot, expectedRevision) {
    if (expectedRevision === 0) {
      const inserted = await request('?on_conflict=id&select=revision', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ id: 'primary', payload: JSON.parse(snapshot), revision: 1, updated_at: new Date().toISOString() }),
      });
      if (!inserted || !inserted.length) {
        throw new Error('Conflito de gravação: outro processo inicializou o estado do GeekZS. Recarregue os dados antes de tentar novamente.');
      }
      revision = 1;
      return;
    }

    const updated = await request('?id=eq.primary&revision=eq.' + expectedRevision + '&select=revision', {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ payload: JSON.parse(snapshot), revision: expectedRevision + 1, updated_at: new Date().toISOString() }),
    });
    if (!updated || !updated.length) {
      throw new Error('Conflito de gravação: o GeekZS foi atualizado por outra instância. A gravação foi bloqueada para evitar perda de dados.');
    }
    revision = expectedRevision + 1;
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (closed) return pending;
    // Snapshot e revisão são lidos dentro da fila: flushes simultâneos nunca
    // reutilizam a mesma revisão e capturam mutações feitas durante uma gravação.
    const run = async () => {
      const snapshot = JSON.stringify(db);
      const expectedRevision = revision;
      await writeSnapshot(snapshot, expectedRevision);
    };
    pending = pending.then(run, run);
    return pending;
  }

  function save() {
    if (closed) throw new Error('O armazenamento GeekZS já foi encerrado.');
    if (!timer) {
      timer = setTimeout(() => {
        flush().catch((e) => console.error('[GeekZS Supabase store]', e.message));
      }, debounceMs);
      if (timer.unref) timer.unref();
    }
  }

  async function close() {
    await flush();
    closed = true;
  }

  return load().then(() => ({ db, save, flush, close, revision: () => revision }));
}

module.exports = { createSupabaseStore, DEFAULT_DB };
