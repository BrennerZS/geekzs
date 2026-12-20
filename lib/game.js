'use strict';
/* Motor de batalha. Roda só no servidor: o navegador envia a jogada escolhida e recebe o resultado.
   Aleatoriedade com semente (mulberry32) para testar e para reproduzir uma partida. */
const { CHARACTERS, GOLPE } = require('./characters');

const byId = (id) => CHARACTERS.find((c) => c.id === id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function rng(state) { // mulberry32 com estado guardado na batalha
  return () => { state.seed = (state.seed + 0x6D2B79F5) >>> 0; let t = state.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const movesOf = (c) => [GOLPE, ...c.moves, { id: 'defender', nome: 'Defender', tipo: 'defesa', poder: 0, custo: 0, desc: 'Reduz o próximo dano pela metade e recupera 20 de energia.' }];

function fighter(c) {
  return { id: c.id, nome: c.nome, cor: c.cor, forma: c.forma, stats: { ...c.stats }, hp: c.stats.hp, maxHp: c.stats.hp, en: Math.min(60, c.stats.nrg), maxEn: c.stats.nrg, shield: 0, defending: false, stunned: false, dots: [] };
}

function newBattle({ userId, charId, botId, difficulty, seed }) {
  const pc = byId(charId); if (!pc) throw Object.assign(new Error('Personagem inexistente.'), { status: 400 });
  const d = clamp(Number(difficulty) || 1, 1, 3);
  const pool = CHARACTERS.filter((c) => c.id !== charId);
  const s = { id: '', userId, difficulty: d, seed: (seed >>> 0) || 1, turn: 0, over: false, winner: null, log: [], createdAt: Date.now() };
  const r = rng(s);
  const bc = byId(botId) && botId !== charId ? byId(botId) : pool[Math.floor(r() * pool.length)];
  s.p = fighter(pc); s.b = fighter(bc);
  s.log.push({ t: 0, side: 'b', kind: 'entrada', text: `${bc.nome} entra na arena.` });
  return s;
}

function dmgFormula(move, atk, def, r) {
  let d = move.poder * (atk / 60) * (60 / (60 + def));
  d *= 0.9 + r() * 0.2;
  const crit = r() < 0.08; if (crit) d *= 1.5;
  return { value: Math.max(1, Math.round(d)), crit };
}
function applyDamage(target, amount) {
  let rest = amount;
  if (target.defending) rest = Math.ceil(rest / 2);
  const absorbed = Math.min(target.shield, rest); target.shield -= absorbed; rest -= absorbed;
  target.hp = Math.max(0, target.hp - rest);
  return { taken: rest, absorbed };
}

function perform(b, side, move, r) {
  const me = b[side], foe = b[side === 'p' ? 'b' : 'p'], log = (o) => b.log.push({ t: b.turn, side, move: move.id, ...o });
  me.en = clamp(me.en - move.custo, 0, me.maxEn);
  const hit = (m) => { const { value, crit } = dmgFormula(m, me.stats.atk, foe.stats.def, r); const res = applyDamage(foe, value); return { ...res, crit, raw: value }; };
  switch (move.tipo) {
    case 'defesa': me.defending = true; me.en = clamp(me.en + 20, 0, me.maxEn); log({ kind: 'defesa', text: `${me.nome} se protege.` }); break;
    case 'dano': { const h = hit(move); log({ kind: 'dano', amount: h.taken, crit: h.crit, absorbed: h.absorbed, text: `${me.nome} usou ${move.nome}: ${h.taken} de dano${h.crit ? ' (crítico!)' : ''}${h.absorbed ? ` (${h.absorbed} absorvido)` : ''}.` }); break; }
    case 'dreno': { const h = hit(move); const heal = Math.round(h.taken / 2); me.hp = Math.min(me.maxHp, me.hp + heal); log({ kind: 'dreno', amount: h.taken, heal, crit: h.crit, text: `${me.nome} usou ${move.nome}: ${h.taken} de dano e recuperou ${heal}.` }); break; }
    case 'queima': { const h = hit(move); foe.dots.push({ dmg: Math.max(2, Math.round(move.poder * 0.25)), turns: 3 }); log({ kind: 'queima', amount: h.taken, crit: h.crit, text: `${me.nome} usou ${move.nome}: ${h.taken} de dano e ${foe.nome} sofre efeito contínuo.` }); break; }
    case 'atordoa': { const h = hit(move); const ok = r() < (move.chance || 0.5); if (ok && foe.hp > 0) foe.stunned = true; log({ kind: 'atordoa', amount: h.taken, stun: ok, crit: h.crit, text: `${me.nome} usou ${move.nome}: ${h.taken} de dano${ok ? ` e ${foe.nome} perde o próximo turno` : ', mas o alvo resistiu ao atordoamento'}.` }); break; }
    case 'cura': { const before = me.hp; me.hp = Math.min(me.maxHp, me.hp + move.poder); log({ kind: 'cura', amount: me.hp - before, text: `${me.nome} usou ${move.nome} e recuperou ${me.hp - before} de vida.` }); break; }
    case 'escudo': me.shield = Math.min(60, me.shield + move.poder); log({ kind: 'escudo', amount: move.poder, text: `${me.nome} usou ${move.nome}: escudo de ${move.poder}.` }); break;
    default: throw new Error('tipo de golpe desconhecido');
  }
}

function botChoose(b, r) {
  const me = b.b, foe = b.p, c = byId(me.id), list = movesOf(c).filter((m) => m.custo <= me.en);
  const attacks = list.filter((m) => ['dano', 'dreno', 'queima', 'atordoa'].includes(m.tipo));
  const heals = list.filter((m) => m.tipo === 'cura' || m.tipo === 'escudo');
  if (b.difficulty === 1) return list[Math.floor(r() * list.length)];
  if (me.hp < me.maxHp * 0.35 && heals.length && r() < 0.8) return heals[Math.floor(r() * heals.length)];
  if (foe.en >= 40 && me.hp < me.maxHp * 0.6 && b.difficulty === 3 && r() < 0.35) return list.find((m) => m.id === 'defender');
  if (!attacks.length) return list.find((m) => m.id === 'defender') || GOLPE;
  if (b.difficulty === 3) return attacks.reduce((a, m) => (m.poder * (m.tipo === 'atordoa' ? 1.2 : 1) > a.poder * (a.tipo === 'atordoa' ? 1.2 : 1) ? m : a));
  return attacks[Math.floor(r() * attacks.length)];
}

function playTurn(b, moveId) {
  if (b.over) throw Object.assign(new Error('A batalha já terminou.'), { status: 409 });
  const c = byId(b.p.id), move = movesOf(c).find((m) => m.id === moveId);
  if (!move) throw Object.assign(new Error('Golpe inexistente para este personagem.'), { status: 400 });
  if (move.custo > b.p.en) throw Object.assign(new Error('Energia insuficiente.'), { status: 400 });
  const r = rng(b);
  const bm = botChoose(b, r);
  b.turn++; b.log.push({ t: b.turn, kind: 'turno', text: `Turno ${b.turn}` });
  const order = b.p.stats.spd >= b.b.stats.spd ? ['p', 'b'] : ['b', 'p'];
  const acts = { p: move, b: bm };
  for (const side of order) {
    if (b.over) break;
    const me = b[side];
    if (me.stunned) { me.stunned = false; b.log.push({ t: b.turn, side, kind: 'atordoado', text: `${me.nome} está atordoado e perde o turno.` }); continue; }
    perform(b, side, acts[side], r);
    if (b.p.hp <= 0 || b.b.hp <= 0) b.over = true;
  }
  if (!b.over) {
    for (const side of ['p', 'b']) {
      const f = b[side];
      f.dots = f.dots.filter((d) => { f.hp = Math.max(0, f.hp - d.dmg); b.log.push({ t: b.turn, side, kind: 'contínuo', amount: d.dmg, text: `${f.nome} sofre ${d.dmg} de dano contínuo.` }); d.turns--; return d.turns > 0; });
      f.defending = false; f.en = clamp(f.en + 10, 0, f.maxEn);
    }
    if (b.p.hp <= 0 || b.b.hp <= 0) b.over = true;
  }
  if (!b.over && b.turn >= 40) b.over = true;
  if (b.over) {
    if (b.p.hp > 0 && b.b.hp <= 0) b.winner = 'p';
    else if (b.b.hp > 0 && b.p.hp <= 0) b.winner = 'b';
    else if (b.p.hp <= 0 && b.b.hp <= 0) b.winner = 'empate';
    else b.winner = b.p.hp / b.p.maxHp === b.b.hp / b.b.maxHp ? 'empate' : (b.p.hp / b.p.maxHp > b.b.hp / b.b.maxHp ? 'p' : 'b');
  }
  return b;
}

const elo = { start: 1000, K: 28, botRating: (d) => 850 + d * 150 };
function eloDelta(rating, difficulty, result) {
  const exp = 1 / (1 + Math.pow(10, (elo.botRating(difficulty) - rating) / 400));
  const score = result === 'p' ? 1 : result === 'empate' ? 0.5 : 0;
  return Math.round(elo.K * (score - exp));
}
const levelOf = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;

function publicState(b) {
  const c = byId(b.p.id);
  return { id: b.id, turn: b.turn, over: b.over, winner: b.winner, difficulty: b.difficulty, p: b.p, b: b.b, moves: movesOf(c).map((m) => ({ id: m.id, nome: m.nome, tipo: m.tipo, poder: m.poder, custo: m.custo, desc: m.desc })), log: b.log.slice(-60) };
}

module.exports = { newBattle, playTurn, publicState, eloDelta, levelOf, movesOf, byId, elo };
