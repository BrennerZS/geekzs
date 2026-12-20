'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSupabaseStore } = require('../lib/supabase-store');

function fakeFetch(initial = [], patchResult = [{ revision: 2 }]) {
  const calls = [];
  return {
    calls,
    fetch: async (url, options = {}) => {
      calls.push({ url, options });
      if (options.method === 'POST') {
        const inserted = initial.length ? [] : [{ revision: 1 }];
        if (inserted.length) initial = inserted;
        return { ok: true, status: 200, json: async () => inserted, text: async () => '' };
      }
      if (options.method === 'PATCH') {
        return { ok: true, status: 200, json: async () => patchResult, text: async () => '' };
      }
      return { ok: true, status: 200, json: async () => initial, text: async () => '' };
    },
  };
}

test('carrega o estado existente do Supabase', async () => {
  const f = fakeFetch([{ payload: { users: [{ id: 'u1' }], meta: { ready: true } }, revision: 4 }]);
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  assert.equal(store.db.users[0].id, 'u1');
  assert.equal(store.db.meta.ready, true);
  assert.equal(store.revision(), 4);
  assert.equal(f.calls.length, 1);
});

test('cria o primeiro snapshot sem sobrescrever uma inicialização concorrente', async () => {
  const f = fakeFetch([]);
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.users.push({ id: 'u2' });
  await store.flush();
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].options.method, 'POST');
  assert.match(f.calls[1].url, /on_conflict=id/);
  assert.equal(store.revision(), 1);
});

test('usa revisão como compare-and-swap em atualizações', async () => {
  const f = fakeFetch([{ payload: { users: [] }, revision: 7 }], [{ revision: 8 }]);
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.users.push({ id: 'u3' });
  await store.flush();
  assert.equal(f.calls[1].options.method, 'PATCH');
  assert.match(f.calls[1].url, /revision=eq.7/);
  assert.equal(store.revision(), 8);
});

test('bloqueia atualização quando a revisão já mudou', async () => {
  const f = fakeFetch([{ payload: { users: [] }, revision: 7 }], []);
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.users.push({ id: 'u4' });
  await assert.rejects(store.flush(), /Conflito de gravação/);
  assert.equal(store.revision(), 7);
});

test('falha sem segredo de servidor', () => {
  assert.throws(() => createSupabaseStore({ url: 'https://example.supabase.co' }), /SERVICE_ROLE_KEY/);
});

test('serializa flushes concorrentes com revisões consecutivas', async () => {
  let storedRevision = 3;
  const calls = [];
  const f = {
    fetch: async (url, options = {}) => {
      calls.push({ url, options });
      if (options.method === 'PATCH') {
        const match = /revision=eq\\.(\\d+)/.exec(url);
        const expected = Number(match[1]);
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (expected !== storedRevision) return { ok: true, status: 200, json: async () => [], text: async () => '' };
        storedRevision++;
        return { ok: true, status: 200, json: async () => [{ revision: storedRevision }], text: async () => '' };
      }
      return { ok: true, status: 200, json: async () => [{ payload: { users: [] }, revision: storedRevision }], text: async () => '' };
    },
  };
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.users.push({ id: 'first' });
  const first = store.flush();
  store.db.users.push({ id: 'second' });
  const second = store.flush();
  await Promise.all([first, second]);
  assert.equal(store.revision(), 5);
  assert.equal(calls.filter((call) => call.options.method === 'PATCH').length, 2);
  assert.match(calls[2].url, /revision=eq.4/);
});

test('permite retry depois de falha temporária sem avançar revisão', async () => {
  let failOnce = true;
  const f = {
    fetch: async (url, options = {}) => {
      if (!options.method) return { ok: true, status: 200, json: async () => [{ payload: {}, revision: 2 }], text: async () => '' };
      if (failOnce) { failOnce = false; return { ok: false, status: 503, json: async () => [], text: async () => 'temporário' }; }
      return { ok: true, status: 200, json: async () => [{ revision: 3 }], text: async () => '' };
    },
  };
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.meta.retry = true;
  await assert.rejects(store.flush(), /503/);
  assert.equal(store.revision(), 2);
  await store.flush();
  assert.equal(store.revision(), 3);
});
