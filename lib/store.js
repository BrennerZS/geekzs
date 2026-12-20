'use strict';
/* Armazenamento em arquivo JSON, em memória com gravação atômica. Para escala maior, troque por um banco. */
const fs = require('node:fs');
const path = require('node:path');

function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'db.json');
  let db = { users: [], battles: [], ledger: [], posts: [], tickets: [], audit: [], changelog: [], redemptions: [], meta: {} };
  try { db = { ...db, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  let timer = null;
  function flush() { if (timer) { clearTimeout(timer); timer = null; } const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, file); }
  function save() { if (!timer) { timer = setTimeout(flush, 250); timer.unref(); } }
  process.on('exit', () => { if (timer) { try { flush(); } catch { /* sem como gravar na saída */ } } });
  return { db, save, flush, dir };
}
module.exports = { createStore };
