/* GeekZS: wiki, arena, ranking, comunidade, conta, novidades, suporte. */
(() => {
'use strict';
const wait = (f) => { if (window.GZ && GZ.ui) f(); else addEventListener('load', f); };
wait(() => {
const { h, api, nf, ago, dt, sleep, initials, errBox, loading, needLogin, charSVG, openAuth } = GZ.ui;
const { $, $$, toast, clamp } = GZ;
const me = () => GZ.state.me();
const reduced = () => GZ.isReduced();
const STAT = { hp: 'Vida', atk: 'Ataque', def: 'Defesa', spd: 'Veloc.', nrg: 'Energia' };
const MAXS = { hp: 140, atk: 100, def: 100, spd: 100, nrg: 120 };
const timers = new Set();
const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
const uniBar = (chars, cur, on) => { const us = ['Todos', ...new Set(chars.map((c) => c.universo || 'GeekZS'))]; return h('div', { class: 'uni-bar', role: 'group', 'aria-label': 'Filtrar por universo' }, us.map((u) => h('button', { type: 'button', class: 'uni-chip', 'aria-pressed': String(cur() === u), onclick: (e) => { on(u); $$('.uni-chip', e.currentTarget.parentNode).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, u))); };
const inUni = (c, u) => u === 'Todos' || (c.universo || 'GeekZS') === u;
const chWrap = (c, uid) => { const d = h('div', { class: 'ch-wrap' }); d.innerHTML = charSVG(c, uid); return d; };
const head = (t, p) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, 'GeekZS'), h('h1', null, t), p && h('p', null, p));

/* ---------- fundo WebGL da wiki: campo de partículas que reage ao personagem ---------- */
function glField(canvas, color) {
  const THREE = window.THREE; if (!THREE || reduced()) return null;
  let r; try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false }); } catch (e) { return null; }
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .1, 50); cam.position.z = 6;
  const N = 260, pos = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, rr = 1.2 + Math.random() * 3.6; pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = (Math.random() - .5) * 5; pos[i * 3 + 2] = Math.sin(a) * rr; seed.push(Math.random() * 6.283); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: new THREE.Color(color), size: .06, transparent: true, opacity: .85, depthWrite: false });
  const pts = new THREE.Points(g, m); sc.add(pts);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .012, 8, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: .5 })); ring.rotation.x = 1.2; sc.add(ring);
  let on = true, raf = 0, t0 = performance.now(), mx = 0, my = 0;
  const size = () => { const w = canvas.clientWidth || 300, hh = canvas.clientHeight || 300; r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); };
  size(); const ro = new ResizeObserver(size); ro.observe(canvas);
  const mv = (e) => { const b = canvas.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width - .5) * 2; my = ((e.clientY - b.top) / b.height - .5) * 2; }; canvas.parentElement.addEventListener('pointermove', mv);
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) loop(); }); io.observe(canvas);
  function loop() { raf = 0; if (!on || document.hidden) { return; } const t = (performance.now() - t0) / 1000; pts.rotation.y = t * .25 + mx * .4; pts.rotation.x = my * .2; ring.rotation.z = t * .6; ring.scale.setScalar(1 + Math.sin(t * 2) * .04); r.render(sc, cam); raf = requestAnimationFrame(loop); }
  const vis = () => { if (!document.hidden && on && !raf) loop(); }; document.addEventListener('visibilitychange', vis); loop();
  return () => { cancelAnimationFrame(raf); raf = 0; on = false; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); g.dispose(); m.dispose(); r.dispose(); };
}
function radarSVG(c) {
  const keys = Object.keys(STAT), n = keys.length, cx = 120, cy = 120, R = 90;
  const pt = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
  const poly = (f) => keys.map((k, i) => pt(i, typeof f === 'function' ? f(k) : f).join(',')).join(' ');
  const s = `<svg class="radar" viewBox="0 0 240 240" role="img" aria-label="Gráfico de atributos de ${c.nome}">${[.25, .5, .75, 1].map((f) => `<polygon points="${poly(f)}" fill="none" stroke="#2B1A26"/>`).join('')}${keys.map((k, i) => { const [x, y] = pt(i, 1); const [lx, ly] = pt(i, 1.22); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#2B1A26"/><text x="${lx}" y="${ly}" fill="#C4B3BE" font-size="11" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace">${STAT[k]}</text>`; }).join('')}<polygon points="${poly((k) => clamp(c.stats[k] / MAXS[k]))}" fill="${c.cor}" fill-opacity=".35" stroke="${c.cor}" stroke-width="2"/></svg>`;
  const d = h('div'); d.innerHTML = s; return d.firstChild;
}
function typeWriter(el, text, speed = 28) {
  if (el._tw) el._tw();
  if (reduced()) { el.textContent = text; return () => {}; }
  let i = 0, stop = false; el.textContent = ''; const cur = h('span', { class: 'cur', 'aria-hidden': 'true' }); el.append(cur);
  (function step() { if (stop) return; if (i < text.length) { cur.before(text[i++]); later(step, speed); } else cur.remove(); })();
  return (el._tw = () => { stop = true; });
}

/* ---------- Wiki ---------- */

/* botão "amar" personagem: o painel do dono mostra os 12 mais amados com esses votos reais */
function loveBtn(c) {
  const b = h('button', { class: 'btn btn-secondary love-btn', type: 'button', 'aria-pressed': 'false' }, '♡ Amar'); let n = 0;
  const paint = (on) => { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.textContent = (on ? '♥ Amado' : '♡ Amar') + (n ? ' · ' + n : ''); };
  if (GZ.state.me()) api('/api/characters/loves').then((r) => { n = r.counts[c.id] || 0; paint(r.mine.includes(c.id)); }).catch(() => {});
  b.addEventListener('click', async () => { if (!GZ.state.me()) return GZ.ui.openAuth('entrar'); try { const r = await api('/api/characters/' + c.id + '/love', { method: 'POST', body: {} }); n = r.counts[c.id] || 0; paint(r.loved); GZ.toast(r.loved ? c.nome + ' entrou nos seus favoritos.' : 'Removido dos favoritos.'); } catch (e) { GZ.toast(e.message); } });
  return b;
}
GZ.views.wiki = async (el, rest, alive) => {
  const chars = await GZ.state.loadChars(); if (!alive()) return;
  const wrap = el.firstChild; let cleanup = [];
  const cleanAll = () => { cleanup.forEach((f) => f && f()); cleanup = []; clearTimers(); };
  function index() {
    cleanAll(); document.title = 'Wiki · GeekZS';
    let uni = 'Todos';
    const grid = h('div', { class: 'cards-chars' });
    const paint = () => { grid.replaceChildren(...chars.filter((c) => inUni(c, uni)).map((c, i) => { const a = h('a', { class: 'cc', href: '#/wiki/' + c.id, style: { '--cc': c.cor } }, chWrap(c, 'i' + i), h('b', null, c.nome), h('span', null, (c.universo || 'GeekZS') + ' · ' + c.classe)); a.querySelector('.ch-wrap').classList.add('art'); return a; })); };
    wrap.replaceChildren(head('Wiki de personagens', 'Ficha de cada lutador da arena: atributos, golpes, história e relações. Seis são originais do GeekZS. O resto vem de outros universos, citado como homenagem de fã, sem afiliação com os criadores; atributos e golpes são regras do jogo e os emblemas são desenhos originais.'),
      uniBar(chars, () => uni, (u) => { uni = u; paint(); }), grid); paint();
  }
  function page(c) {
    cleanAll(); document.title = c.nome + ' · Wiki · GeekZS';
    const canvas = h('canvas', { 'aria-hidden': 'true' }); const art = h('div', { class: 'info-art' }, canvas, chWrap(c, 'w'));
    const speech = h('p', { class: 'speech', 'aria-live': 'polite' });
    const lines = [c.frases.entrada, ...c.frases.ataque, ...c.frases.idle]; let li = 0, stopTw = null;
    const say = (t) => { stopTw && stopTw(); stopTw = typeWriter(speech, t); };
    const speak = h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { say(lines[li++ % lines.length]); } }, 'Ouvir outra fala');
    cleanup.push(() => stopTw && stopTw());
    const bars = h('div', { class: 'bars' }, Object.keys(STAT).map((k) => h('div', { class: 'bar' }, h('span', null, STAT[k]), h('i', null, h('b', { 'data-w': (clamp(c.stats[k] / MAXS[k]) * 100).toFixed(0) })), h('span', null, c.stats[k]))));
    const info = h('aside', { class: 'info', style: { '--cc': c.cor }, 'aria-label': 'Ficha de ' + c.nome }, h('div', { class: 'info-t' }, c.nome), art, speech, h('div', { style: { padding: '0 12px 12px' } }, speak),
      h('dl', null, [['Título', c.titulo], ['Classe', c.classe], ['Elemento', c.elemento], ['Origem', c.origem], ['Estreia', c.estreia], ['Afiliação', c.afiliacao], ['Altura', c.altura], ['Peso', c.peso]].flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
    const sec = (id, t, ...k) => h('section', { id }, h('h2', null, t), ...k);
    const moves = c.moves.slice(1, -1);
    const main = h('div', { class: 'wiki-main', style: { '--cc': c.cor } },
      h('div', null, h('h1', null, h('span', { class: 'glitch-t', 'data-t': c.nome }, c.nome)), h('p', { class: 'hat' }, 'Este artigo é sobre ' + c.nome + ', da arena. Para a lista completa, veja a ', h('a', { href: '#/wiki', style: { color: 'var(--glitter)' } }, 'Wiki de personagens'), '.')),
      h('p', null, h('b', null, c.nome), ', "', c.titulo, '", é uma lutadora/lutador da classe ', h('b', null, c.classe), ' e elemento ', h('b', null, c.elemento), '. ', c.lore[0].split('. ')[0].replace(/\.$/, '') + '.'),
      h('nav', { class: 'toc', 'aria-label': 'Índice' }, h('strong', null, 'Conteúdo'), h('ol', null, [['historia', 'História'], ['atributos', 'Atributos'], ['golpes', 'Golpes'], ['falas', 'Falas'], ['relacoes', 'Relações'], ['curiosidades', 'Curiosidades']].map(([id, t]) => h('li', null, h('a', { href: '#/wiki/' + c.id, onclick: (e) => { e.preventDefault(); document.getElementById('s-' + id).scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); } }, t))))),
      sec('s-historia', 'História', c.lore.map((p) => h('p', null, p))),
      sec('s-atributos', 'Atributos', h('div', { class: 'grid2' }, bars, radarSVG(c))),
      sec('s-golpes', 'Golpes', h('div', { class: 'moves' }, [c.moves[0], ...moves, c.moves[c.moves.length - 1]].map((m) => h('div', { class: 'move' }, h('b', null, m.nome), h('span', { class: 'mono muted' }, `${m.tipo} · poder ${m.poder} · custo ${m.custo}${m.chance ? ' · chance ' + Math.round(m.chance * 100) + '%' : ''}`), h('span', { class: 'muted' }, m.desc))))),
      sec('s-falas', 'Falas', h('blockquote', { class: 'quote' }, c.frases.entrada, h('small', null, 'Ao entrar na arena')), c.frases.ataque.map((t) => h('blockquote', { class: 'quote' }, t, h('small', null, 'Ao atacar'))), h('blockquote', { class: 'quote' }, c.frases.vitoria, h('small', null, 'Ao vencer')), h('blockquote', { class: 'quote' }, c.frases.derrota, h('small', null, 'Ao perder'))),
      sec('s-relacoes', 'Relações', h('div', { class: 'moves' }, c.relacoes.map((r) => { const o = chars.find((x) => x.id === r.com); return h('div', { class: 'move' }, h('b', null, h('a', { href: '#/wiki/' + r.com, style: { color: 'var(--glitter)' } }, o ? o.nome : r.com), ' · ', r.tipo), h('span', { class: 'muted' }, r.texto)); }))),
      sec('s-curiosidades', 'Curiosidades', h('ul', { class: 'muted', style: { paddingLeft: '20px', display: 'grid', gap: '6px' } }, c.curiosidades.map((t) => h('li', null, t)))),
      h('div', { class: 'row-gap' }, h('a', { class: 'btn btn-primary', href: '#/arena?c=' + c.id }, 'Lutar com ' + c.nome.split(' ')[0]), loveBtn(c), h('a', { class: 'btn btn-secondary', href: '#/wiki' }, 'Voltar à lista')));
    wrap.replaceChildren(h('div', { class: 'wiki' }, main, info));
    requestAnimationFrame(() => $$('.bar b', wrap).forEach((b) => { b.style.width = b.dataset.w + '%'; }));
    later(() => say(c.frases.entrada), 500);
    const th = window.THREE ? glField(canvas, c.cor) : null; if (th) cleanup.push(th); else if (!window.THREE) { const poll = setInterval(() => { if (window.THREE) { clearInterval(poll); const f = glField(canvas, c.cor); f && cleanup.push(f); } }, 800); cleanup.push(() => clearInterval(poll)); setTimeout(() => clearInterval(poll), 6000); }
    el.focus({ preventScroll: true });
  }
  function show() { const id = (location.hash.slice(2).split('/')[1] || '').split('?')[0]; const c = chars.find((x) => x.id === id); c ? page(c) : index(); }
  show();
  return { unmount: cleanAll };
};

/* ---------- Arena ---------- */
GZ.views.arena = async (el, rest, alive) => {
  const chars = await GZ.state.loadChars(); if (!alive()) return;
  const wrap = el.firstChild; const u = me();
  const pre = (location.hash.split('?c=')[1] || '').split('&')[0];
  let sel = chars.find((c) => c.id === pre) || chars[0], diff = 1, battle = null, busy = false;
  const stageDone = () => clearTimers();
  function lobby() {
    wrap.replaceChildren(head('Arena', 'Escolha um lutador e enfrente um robô. O servidor decide cada rodada, então o resultado não pode ser alterado no navegador. Vitória rende ELO, XP e GCoins (até 150 GC por dia). Começar outra batalha com a atual em andamento conta como derrota.'));
    if (!me()) { wrap.append(needLogin('A arena guarda seu ELO, nível e histórico na sua conta.')); return; }
    const grid = h('div', { class: 'cards-chars', role: 'group', 'aria-label': 'Escolha seu lutador' });
    let uniA = 'Todos'; const paint = () => { grid.replaceChildren(...chars.filter((c) => inUni(c, uniA)).map((c, i) => { const b = h('button', { class: 'cc', type: 'button', 'aria-pressed': String(c.id === sel.id), style: { '--cc': c.cor }, onclick: () => { sel = c; paint(); info(); } }, chWrap(c, 'a' + i), h('b', null, c.nome), h('span', null, c.classe + ' · ' + c.elemento)); b.querySelector('.ch-wrap').classList.add('art'); return b; })); };
    const infoBox = h('div', { class: 'gcard' }); const info = () => infoBox.replaceChildren(h('h3', null, sel.nome), h('p', { class: 'muted' }, sel.titulo), h('div', { class: 'row-gap mono muted', style: { fontSize: '13px' } }, Object.keys(STAT).map((k) => h('span', null, STAT[k] + ' ' + sel.stats[k]))), h('a', { href: '#/wiki/' + sel.id, style: { color: 'var(--glitter)' } }, 'Ver ficha na wiki'));
    const dBox = h('div', { class: 'diff', role: 'group', 'aria-label': 'Dificuldade' }, [['Fácil', 1], ['Normal', 2], ['Difícil', 3]].map(([t, v]) => h('button', { type: 'button', 'aria-pressed': String(diff === v), onclick: (e) => { diff = v; $$('button', dBox).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t)));
    const go = h('button', { class: 'btn btn-primary', onclick: start }, 'Entrar na arena');
    const stats = h('div', { class: 'gcard' }, h('h3', null, 'Seu histórico'), h('div', { class: 'grid3' }, [['ELO', me().elo], ['Vitórias', me().wins], ['Derrotas', me().losses], ['Sequência', me().streak], ['Nível', me().level], ['GCoins', me().gcoins]].map(([k, v]) => h('div', { class: 'stat' }, h('b', null, nf.format(v)), h('span', null, k)))));
    wrap.append(uniBar(chars, () => uniA, (u) => { uniA = u; paint(); }), grid, h('div', { class: 'grid2' }, infoBox, h('div', { class: 'gcard' }, h('h3', null, 'Dificuldade'), dBox, h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Fácil joga ao acaso. Normal prefere golpes fortes. Difícil calcula o melhor dano e se defende.'), go)), stats);
    paint(); info();
    api('/api/battle/current').then((r) => { if (r.battle && alive() && !r.battle.over) { go.textContent = 'Continuar batalha em andamento'; go.onclick = () => { GZ.aud.unlock(); battle = r.battle; fight(); }; } }).catch(() => {});
  }
  async function start() {
    try { GZ.aud.unlock(); battle = (await api('/api/battle/start', { method: 'POST', body: { char: sel.id, difficulty: diff } })).battle; fight(); }
    catch (e) { toast(e.message); }
  }
  function fight() {
    stageDone(); const A = GZ.aud, pc = chars.find((c) => c.id === battle.p.id), bc = chars.find((c) => c.id === battle.b.id);
    const bar01 = (v, m) => clamp(m ? v / m : 0);
    function side(f, c, k) {
      const fig = chWrap(c, k), hp = h('b'), en = h('b'), hpn = h('span', { class: 'num' }), enn = h('span', { class: 'num' }), st = h('div', { class: 'a-st', 'aria-live': 'polite' });
      const plate = h('div', { class: 'a-plate' }, h('div', { class: 'a-name' }, h('b', null, f.nome), h('small', null, c.classe + ' · ' + c.elemento)),
        h('div', { class: 'a-bar' }, h('span', { class: 'lab' }, 'PV'), h('div', { class: 'meter hp', role: 'progressbar', 'aria-label': 'Vida de ' + f.nome, 'aria-valuemin': '0' }, hp), hpn),
        h('div', { class: 'a-bar' }, h('span', { class: 'lab' }, 'EN'), h('div', { class: 'meter en', role: 'progressbar', 'aria-label': 'Energia de ' + f.nome, 'aria-valuemin': '0' }, en), enn), st);
      const node = h('div', { class: 'a-side ' + k, style: { '--cc': c.cor } }, plate, h('div', { class: 'a-fig' }, fig, h('span', { class: 'a-shadow', 'aria-hidden': 'true' })));
      return { c, fig, hp, en, hpn, enn, st, node, k };
    }
    const P = side(battle.p, pc, 'p'), B = side(battle.b, bc, 'b'), X = { p: P, b: B };
    const disp = { p: { hp: battle.p.hp, en: battle.p.en }, b: { hp: battle.b.hp, en: battle.b.en } };
    function bars(k, F) {
      const x = X[k], d = disp[k]; x.hp.style.transform = `scaleX(${bar01(d.hp, F.maxHp)})`; x.en.style.transform = `scaleX(${bar01(d.en, F.maxEn)})`;
      x.hpn.textContent = d.hp + '/' + F.maxHp; x.enn.textContent = d.en + '/' + F.maxEn;
      x.hp.parentElement.setAttribute('aria-valuenow', d.hp); x.hp.parentElement.setAttribute('aria-valuemax', F.maxHp); x.en.parentElement.setAttribute('aria-valuenow', d.en); x.en.parentElement.setAttribute('aria-valuemax', F.maxEn);
    }
    function status(k, F) { x_st(X[k], [F.stunned ? 'atordoado' : '', F.defending ? 'defendendo' : '', F.shield ? 'escudo ' + F.shield : '', F.dots && F.dots.length ? 'queimando' : ''].filter(Boolean)); }
    const x_st = (x, list) => x.st.replaceChildren(...list.map((t) => h('span', { class: 'chip' }, t)));
    const turnTxt = h('b', null, 'Turno ' + (battle.turn + 1)), turnSub = h('small', null, 'Sua vez');
    const turnBox = h('div', { class: 'a-turn', role: 'status' }, h('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS'), turnTxt, turnSub);
    const subName = h('b'), subTxt = h('span'), subBox = h('div', { class: 'a-sub', 'aria-hidden': 'true' }, subName, subTxt), live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
    const srcTag = h('small', { class: 'a-src' });
    const stage = h('div', { class: 'a-stage', style: { '--pcc': pc.cor } }, P.node, turnBox, B.node, subBox);
    const log = h('div', { class: 'log', 'aria-label': 'Registro da batalha' }), bar = h('div', { class: 'moves-bar' }), resBox = h('div');
    /* controles de áudio: tudo funciona de verdade; voz de arquivo só existe se o projeto tiver o arquivo */
    const tg = (key, label) => { const b = h('button', { type: 'button', class: 'a-tg', 'aria-pressed': String(!!A.S[key]), onclick: () => { A.unlock(); A.S[key] = !A.S[key]; b.setAttribute('aria-pressed', String(A.S[key])); A.save(); if (key === 'voice' && !A.S.voice) A.stopVoice(); if (key === 'subs') subBox.classList.toggle('off', !A.S.subs); A.sfx('select'); } }, label); return b; };
    const vol = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(A.S.vol * 100)), 'aria-label': 'Volume das vozes', oninput: (e) => { A.S.vol = e.target.value / 100; A.save(); } });
    const unl = h('button', { type: 'button', class: 'btn btn-green btn-sm', onclick: () => { A.unlock(); A.sfx('select'); unl.remove(); } }, 'Ativar áudio');
    const audio = h('div', { class: 'a-audio glass', role: 'group', 'aria-label': 'Áudio da arena' }, A.unlocked() ? null : unl, tg('voice', 'Vozes'), tg('sfx', 'Efeitos'), tg('subs', 'Legendas'), h('label', { class: 'a-vol' }, h('span', null, 'Volume'), vol), h('button', { type: 'button', class: 'a-tg', onclick: () => { A.unlock(); srcTag.textContent = srcLabel(A.replay()); } }, 'Repetir fala'), srcTag);
    subBox.classList.toggle('off', !A.S.subs);
    const srcLabel = (m) => !A.S.voice ? 'vozes desligadas' : !A.unlocked() ? 'áudio aguardando clique' : m === 'arquivo' ? 'voz: arquivo do personagem' : m === 'sintetizada' ? 'voz sintetizada do navegador' : A.canTts ? 'só legenda' : 'sem voz neste navegador (só legenda)';
    wrap.replaceChildren(h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-secondary btn-sm', onclick: leave }, 'Voltar ao lobby (a batalha fica salva)')), stage, audio, bar, h('details', { class: 'a-logbox', open: true }, h('summary', null, 'Registro da batalha'), log), live, resBox);
    /* fala: texto (legenda) e áudio saem do mesmo ponto, na mesma hora, para a mesma ação */
    function say(k, cat, v) {
      const x = X[k], o = X[k === 'p' ? 'b' : 'p'], { text, n } = A.line(x.c, cat, { opp: o.c.nome, ...v });
      subName.textContent = x.c.nome; subName.style.color = x.c.cor; subTxt.textContent = '“' + text + '”'; live.textContent = x.c.nome + ': ' + text;
      subBox.classList.remove('in'); void subBox.offsetWidth; if (!reduced()) subBox.classList.add('in');
      P.node.classList.toggle('talk', k === 'p'); B.node.classList.toggle('talk', k === 'b'); later(() => x.node.classList.remove('talk'), 2200);
      srcTag.textContent = srcLabel(A.speak(x.c, cat, text, n)); return text;
    }
    const anim = (node, cls) => { if (reduced()) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
    const fx = (k, text, color) => { const f = h('span', { class: 'fx', 'aria-hidden': 'true', style: { color: color || '#fff' } }, text); X[k].node.querySelector('.a-fig').append(f); later(() => f.remove(), 1000); };
    const impact = (k, crit) => { if (reduced()) return; const f = h('span', { class: 'a-impact' + (crit ? ' crit' : ''), 'aria-hidden': 'true' }); X[k].node.querySelector('.a-fig').append(f); later(() => f.remove(), 650); };
    const mvOf = (k, id) => (k === 'p' ? pc : bc).moves.find((m) => m.id === id) || { nome: 'Golpe', custo: 0 };
    const active = (k) => { P.node.classList.toggle('active', k === 'p'); B.node.classList.toggle('active', k === 'b'); };
    /* uma ação do servidor vira: animação do atacante, impacto no alvo, fala e som, em ordem. Devolve o tempo gasto. */
    const voiceOn = () => A.S.voice && A.unlocked() && A.hasAny();
    function doEvent(e, state) {
      const k = e.side, o = k === 'p' ? 'b' : 'p', gap = (talk) => voiceOn() && talk ? 2000 : 950;
      log.prepend(h('p', { class: e.kind === 'turno' ? 'sys' : k === 'p' ? 'you' : '' }, e.text));
      if (e.kind === 'turno') { turnTxt.textContent = 'Turno ' + e.t; turnSub.textContent = 'Executando…'; if (e.t > 1 && e.t % 3 === 0) { say('p', 'turno'); return gap(true); } return 0; }
      if (['dano', 'queima', 'dreno', 'atordoa'].includes(e.kind)) {
        const mv = mvOf(k, e.move), special = mv.custo > 0, F = state[o], D = disp[o];
        active(k); anim(X[k].fig, 'atk'); A.sfx(e.crit ? 'crit' : special ? 'special' : 'hit');
        later(() => { anim(X[o].fig, 'hit'); impact(o, e.crit); fx(o, '-' + e.amount + (e.crit ? '!' : ''), e.crit ? '#FFC857' : '#fff'); D.hp = Math.max(0, D.hp - e.amount); bars(o, F); if (e.kind === 'dreno') { disp[k].hp = Math.min(state[k].maxHp, disp[k].hp + (e.heal | 0)); bars(k, state[k]); } if (e.kind === 'atordoa' && e.stun) { A.sfx('stun'); x_st(X[o], ['atordoado']); } }, 240);
        const cat = e.t % 4 === 0 && !special ? 'taunt' : special ? 'especial' : 'ataque';
        later(() => say(k, cat, { move: mv.nome, n: e.t + (e.amount | 0) }), 120);
        const heavy = e.crit || e.amount >= 0.18 * F.maxHp; if (heavy && F.hp > 0) { later(() => { if (D.hp > 0) say(o, 'dano', { n: e.t }); }, 1050); return gap(true) + 700; }
        return gap(true);
      }
      if (e.kind === 'cura') { active(k); A.sfx('heal'); fx(k, '+' + e.amount, '#3DFF8F'); disp[k].hp = Math.min(state[k].maxHp, disp[k].hp + e.amount); bars(k, state[k]); later(() => say(k, 'especial', { move: mvOf(k, e.move).nome, n: e.t }), 100); return gap(true); }
      if (e.kind === 'escudo' || e.kind === 'defesa') { active(k); A.sfx('guard'); anim(X[k].fig, 'guard'); return 700; }
      if (e.kind === 'atordoado') { active(k); A.sfx('stun'); return 700; }
      if (e.kind === 'contínuo') { fx(k, '-' + e.amount, '#FF8A1F'); disp[k].hp = Math.max(0, disp[k].hp - e.amount); bars(k, state[k]); return 600; }
      return 0;
    }
    function snap(b) { for (const k of ['p', 'b']) { disp[k].hp = b[k].hp; disp[k].en = b[k].en; bars(k, b[k]); status(k, b[k]); } }
    function playback(b, evts, then) {
      let t = 0; const st = { p: b.p, b: b.b };
      for (const e of evts) { const at = t; later(() => { const used = doEvent(e, st); t0 = used; }, at); t += (e.kind === 'turno' && !(e.t > 1 && e.t % 3 === 0) ? 0 : estimate(e, b)); }
      later(() => { snap(b); active(null); then(); }, t + 250);
    }
    let t0 = 0;
    const estimate = (e, b) => { const o = e.side === 'p' ? 'b' : 'p', F = b[o], talk = voiceOn(); if (['dano', 'queima', 'dreno', 'atordoa'].includes(e.kind)) { const heavy = e.crit || e.amount >= 0.18 * F.maxHp; return (talk ? 2000 : 950) + (heavy && talk ? 700 : 0); } if (e.kind === 'cura') return talk ? 2000 : 950; if (e.kind === 'escudo' || e.kind === 'defesa' || e.kind === 'atordoado') return 700; if (e.kind === 'contínuo') return 600; if (e.kind === 'turno') return talk ? 2000 : 950; return 0; };
    let seen = 0;
    function moves(b) {
      bar.replaceChildren(...b.moves.map((m) => { const dis = busy || b.over || m.custo > b.p.en; return h('button', { class: 'mv', type: 'button', disabled: dis, title: m.desc, 'aria-label': `${m.nome}, ${m.tipo}, poder ${m.poder}, custo ${m.custo} de energia. ${m.desc}`, onclick: () => { A.unlock(); A.sfx('select'); play(m.id); } }, h('span', null, m.nome), h('small', null, `${m.tipo} · poder ${m.poder} · custo ${m.custo}`)); }));
    }
    async function play(id) {
      if (busy) return; busy = true; moves(battle); const prev = battle;
      try {
        const r = await api('/api/battle/move', { method: 'POST', body: { id: battle.id, move: id } }); battle = r.battle;
        const fresh = battle.log.slice(seen); seen = battle.log.length; turnSub.textContent = 'Executando…';
        playback(battle, fresh, () => { busy = false; turnTxt.textContent = 'Turno ' + (battle.over ? battle.turn : battle.turn + 1); turnSub.textContent = battle.over ? 'Fim' : 'Sua vez'; active(battle.over ? null : 'p'); moves(battle); if (r.result) end(r.result); });
      } catch (e) { busy = false; moves(battle); toast(e.message); if (e.status === 404) later(lobby, 1200); }
    }
    function end(res) {
      bar.replaceChildren(); const win = res.winner === 'p', draw = res.winner === 'empate';
      if (!draw) { const lk = win ? 'b' : 'p'; X[lk].fig.classList.add('ko'); anim(X[lk].node, 'aOut'); A.sfx(win ? 'win' : 'lose'); say(win ? 'p' : 'b', 'vitoria'); later(() => say(win ? 'b' : 'p', 'derrota'), voiceOn() ? 2200 : 1200); }
      turnTxt.textContent = win ? 'Vitória' : draw ? 'Empate' : 'Derrota'; turnSub.textContent = 'Fim';
      GZ.api('/api/me').then((r) => GZ.state.setMe(r.user)).catch(() => {});
      resBox.replaceChildren(h('div', { class: 'result glass', role: 'status' }, h('h3', null, win ? 'Vitória' : draw ? 'Empate' : res.forfeit ? 'Desistência' : 'Derrota'),
        h('p', null, `ELO ${res.eloDelta >= 0 ? '+' : ''}${res.eloDelta} (agora ${res.elo}) · XP +${res.xp} · nível ${res.level} · GCoins +${res.gcoins}`), res.gcoins === 0 && win ? h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Limite diário de GCoins por vitórias atingido.') : null,
        h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-primary', onclick: () => { A.unlock(); start(); } }, 'Revanche'), h('button', { class: 'btn btn-secondary', onclick: lobby }, 'Escolher outro lutador'), h('a', { class: 'btn btn-secondary', href: '#/ranking' }, 'Ver ranking'))));
    }
    function leave() { clearTimers(); A.stopVoice(); battle = null; lobby(); }
    /* abertura: renderiza o estado, os lutadores entram, falas de entrada e de interação com o adversário */
    for (const k of ['p', 'b']) { bars(k, battle[k]); status(k, battle[k]); }
    for (const e of battle.log) log.prepend(h('p', { class: e.kind === 'turno' ? 'sys' : e.side === 'p' ? 'you' : '' }, e.text)); seen = battle.log.length;
    turnTxt.textContent = 'Turno ' + (battle.over ? battle.turn : battle.turn + 1); turnSub.textContent = battle.over ? 'Fim' : 'Sua vez'; active('p'); moves(battle);
    if (!battle.over) { A.sfx('select'); say('b', 'entrada'); later(() => say('p', 'entrada'), voiceOn() ? 2300 : 1400); later(() => say('p', 'interacao', { n: battle.id ? String(battle.id).length : 0 }), voiceOn() ? 4600 : 2800); }
  }
  lobby(); return { unmount: clearTimers };
};

/* ---------- Ranking ---------- */
GZ.views.ranking = async (el, rest, alive) => {
  const wrap = el.firstChild; let by = 'elo';
  const LAB = { elo: 'ELO', wins: 'Vitórias', streak: 'Sequência', level: 'Nível' };
  const body = h('div', { class: 'vgap' });
  async function load() {
    body.replaceChildren(loading());
    try {
      const r = await api('/api/ranking?by=' + by); if (!alive()) return;
      if (!r.rows.length) { body.replaceChildren(h('div', { class: 'rk-empty glass' }, (() => { const d = h('span', { class: 'rk-ico', 'aria-hidden': 'true' }); d.innerHTML = '<svg viewBox="0 0 24 24"><use href="#ni-ranking"/></svg>'; return d; })(), h('div', null, h('h3', null, 'O ranking começa na primeira batalha'), h('p', { class: 'muted' }, 'Ele é calculado pelo servidor a partir de lutas que terminaram. Quem não lutou não aparece, e nenhum jogador é inventado.')), h('a', { class: 'btn btn-primary', href: '#/arena' }, 'Ir para a arena'))); return; }
      const val = (x) => by === 'level' ? x.level : x[by];
      const top = r.rows.slice(0, 3);
      const pod = h('div', { class: 'podium' }, top.map((x, i) => h('div', { class: 'pod p' + (i + 1) }, h('span', { class: 'av' }, initials(x.name)), h('b', null, x.name), h('span', { class: 'n' }, nf.format(val(x))), h('span', { class: 'mono muted', style: { fontSize: '12px' } }, (i + 1) + 'º lugar'))));
      const tbl = h('div', { class: 'tscroll' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Ranking por ' + LAB[by]), h('thead', null, h('tr', null, ['#', 'Jogador', 'ELO', 'V', 'D', 'Sequência', 'Nível'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, r.rows.map((x) => h('tr', null, h('td', { class: 'rank-n' }, x.pos), h('td', null, x.name, x.role !== 'user' ? h('span', { class: 'badge pk', style: { marginLeft: '8px' } }, x.role) : null, x.plan && x.plan !== 'gratis' ? h('span', { class: 'badge', style: { marginLeft: '6px' } }, x.plan) : null), h('td', { class: 'mono' }, x.elo), h('td', null, x.wins), h('td', null, x.losses), h('td', null, x.streak), h('td', null, x.level))))));
      body.replaceChildren(pod, tbl, h('p', { class: 'muted mono', style: { fontSize: '12px' } }, `${r.total} jogadores cadastrados · só aparece quem já lutou · atualizado ${ago(r.updatedAt)} atrás`));
    } catch (e) { body.replaceChildren(errBox(e)); }
  }
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Ordenar por' }, Object.entries(LAB).map(([k, t]) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(k === by), onclick: (e) => { by = k; $$('.tab', tabs).forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); load(); } }, t)));
  wrap.replaceChildren(head('Ranking', 'Posições calculadas pelo servidor a partir das batalhas reais. Sem jogadores de enfeite.'), tabs, body); await load();
};
});
})();
