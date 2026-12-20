'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSupabaseStore } = require('../lib/supabase-store');

function fakeFetch(initial = []) {
  const calls = [];
  return {
    calls,
    fetch: async (url, options = {}) => {
      calls.push({ url, options });
      if (options.method === 'POST') return { ok: true, status: 204, json: async () => null, text: async () => '' };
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

test('salva snapshot usando upsert e incrementa revisão', async () => {
  const f = fakeFetch([]);
  const store = await createSupabaseStore({ url: 'https://example.supabase.co', serviceRoleKey: 'server-secret', fetchImpl: f.fetch });
  store.db.users.push({ id: 'u2' });
  await store.flush();
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].options.method, 'POST');
  assert.match(f.calls[1].url, /on_conflict=id/);
  assert.equal(JSON.parse(f.calls[1].options.body).payload.users[0].id, 'u2');
  assert.equal(store.revision(), 2);
});

test('falha sem segredo de servidor', () => {
  assert.throws(() => createSupabaseStore({ url: 'https://example.supabase.co' }), /SERVICE_ROLE_KEY/);
});
