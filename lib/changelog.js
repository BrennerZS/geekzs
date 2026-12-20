'use strict';
/* Changelog automático: compara o estado atual (arquivos e dados dos personagens) com o último registrado
   e escreve o que mudou. Se houver IA configurada, ela só redige um resumo em cima da lista real de mudanças. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { CHARACTERS } = require('./characters');

const TRACKED = ['index.html', 'app.js', 'app.css', 'gate.js', 'theme.js', 'skin.css', 'cmdk.js', 'views-ai.js', 'views-play.js', 'views-social.js', 'views-admin.js', 'server.js', 'lib/characters.js', 'lib/game.js', 'lib/api.js', 'lib/rbac.js', 'lib/security.js'];
const uid = () => crypto.randomBytes(6).toString('hex');

function manifest(root) {
  const files = {};
  for (const f of TRACKED) {
    try { const buf = fs.readFileSync(path.join(root, f)); files[f] = { hash: crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12), size: buf.length, lines: buf.toString('utf8').split('\n').length }; } catch { /* arquivo opcional */ }
  }
  const chars = {};
  for (const c of CHARACTERS) chars[c.id] = { nome: c.nome, stats: c.stats, moves: c.moves.map((m) => ({ id: m.id, nome: m.nome, poder: m.poder, custo: m.custo, tipo: m.tipo })) };
  return { files, chars };
}
const STAT = { hp: 'vida', atk: 'ataque', def: 'defesa', spd: 'velocidade', nrg: 'energia' };
const kb = (n) => (n / 1024).toFixed(1) + ' KB';

function diff(prev, cur) {
  const out = [];
  for (const f of Object.keys(cur.files)) {
    const a = prev.files[f], b = cur.files[f];
    if (!a) out.push({ kind: 'arquivo', text: `Novo arquivo ${f} (${kb(b.size)}, ${b.lines} linhas).` });
    else if (a.hash !== b.hash) { const dl = b.lines - a.lines; out.push({ kind: 'arquivo', text: `${f} alterado: ${kb(a.size)} → ${kb(b.size)} (${dl >= 0 ? '+' : ''}${dl} linhas).` }); }
  }
  for (const f of Object.keys(prev.files)) if (!cur.files[f]) out.push({ kind: 'arquivo', text: `Arquivo ${f} removido.` });
  for (const id of Object.keys(cur.chars)) {
    const a = prev.chars[id], b = cur.chars[id];
    if (!a) { out.push({ kind: 'personagem', text: `Novo personagem na wiki e na arena: ${b.nome}.` }); continue; }
    for (const k of Object.keys(b.stats)) if (a.stats[k] !== b.stats[k]) out.push({ kind: 'personagem', text: `${b.nome}: ${STAT[k]} ${a.stats[k]} → ${b.stats[k]}.` });
    for (const m of b.moves) { const o = a.moves.find((x) => x.id === m.id); if (!o) out.push({ kind: 'personagem', text: `${b.nome} ganhou o golpe ${m.nome}.` }); else if (o.poder !== m.poder || o.custo !== m.custo) out.push({ kind: 'personagem', text: `${b.nome}: ${m.nome} ajustado (poder ${o.poder} → ${m.poder}, custo ${o.custo} → ${m.custo}).` }); }
    for (const m of a.moves) if (!b.moves.find((x) => x.id === m.id)) out.push({ kind: 'personagem', text: `${b.nome} perdeu o golpe ${m.nome}.` });
  }
  for (const id of Object.keys(prev.chars)) if (!cur.chars[id]) out.push({ kind: 'personagem', text: `${prev.chars[id].nome} saiu do elenco.` });
  return out;
}

function createChangelog({ store, llm, root }) {
  const db = store.db;
  function entry(e) { const x = { id: uid(), ts: Date.now(), auto: true, summary: null, ...e }; db.changelog.unshift(x); db.changelog.length = Math.min(db.changelog.length, 300); store.save(); return x; }
  async function summarize(x) {
    if (!llm.pick()) return;
    try {
      const text = await llm.complete({ maxTokens: 220, temperature: 0.2, system: 'Você escreve notas de atualização para jogadores de uma plataforma geek chamada GeekZS. Em português do Brasil, em 2 ou 3 frases, resuma SOMENTE as mudanças da lista recebida. Não invente recursos nem números que não estejam na lista. Sem emojis.', messages: [{ role: 'user', content: x.changes.map((c) => '- ' + c.text).join('\n').slice(0, 3000) }] });
      x.summary = text.slice(0, 600); x.summaryBy = 'ia'; store.save();
    } catch { /* sem resumo: a lista de mudanças já basta */ }
  }
  /** Compara e registra. Retorna a entrada criada, ou null se nada mudou. */
  function sync() {
    const cur = manifest(root), prev = db.meta.manifest;
    db.meta.manifest = cur; store.save();
    if (!prev) return entry({ title: 'Registro inicial', version: 1, changes: [{ kind: 'sistema', text: `Acompanhamento automático iniciado: ${Object.keys(cur.files).length} arquivos e ${Object.keys(cur.chars).length} personagens monitorados.` }] });
    const changes = diff(prev, cur);
    if (!changes.length) return null;
    const version = (db.changelog.find((c) => c.version) || { version: 1 }).version + 1;
    const x = entry({ title: 'Atualização ' + version, version, changes });
    summarize(x);
    return x;
  }
  function note(text, extra = {}) { return entry({ auto: true, title: extra.title || 'Configuração', changes: [{ kind: 'config', text }], ...extra }); }
  return { sync, note, entry };
}
module.exports = { createChangelog, manifest, diff };
