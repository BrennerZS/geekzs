/* GeekZS: telas ligadas ao servidor (wiki, arena, ranking, comunidade, conta, novidades, suporte, admin). */
(() => {
'use strict';
const GZ = window.GZ; if (!GZ) return;
const { $, $$, toast, clamp } = GZ;

/* ---------- utilidades ---------- */
function h(tag, attrs, ...kids) {
  const el = tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'html') el.innerHTML = v; // só com texto confiável gerado aqui
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
const nf = new Intl.NumberFormat('pt-BR');
const ago = (ts) => { const s = Math.max(1, Math.round((Date.now() - ts) / 1000)); if (s < 60) return 'agora'; const m = Math.round(s / 60); if (m < 60) return m + ' min'; const hh = Math.round(m / 60); if (hh < 24) return hh + ' h'; return Math.round(hh / 24) + ' d'; };
const dt = (ts) => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const mix = (hex, to, t) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const a = p(hex), b = p(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const initials = (n) => (n || '?').slice(0, 1).toUpperCase();

async function api(path, opts = {}) {
  let r;
  try { r = await fetch(path, { method: opts.method || 'GET', credentials: 'same-origin', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined }); }
  catch (e) { throw Object.assign(new Error('Servidor não encontrado.'), { offline: true }); }
  let j = null; try { j = await r.json(); } catch (e) { /* corpo não é JSON */ }
  if (!r.ok) { if (j === null && (r.status === 404 || r.status === 405 || r.status >= 500)) throw Object.assign(new Error('Servidor não encontrado.'), { offline: true }); throw Object.assign(new Error((j && j.error && j.error.message) || 'Erro ' + r.status), { status: r.status }); }
  return j;
}
const offlineCard = () => h('div', { class: 'gcard notice-big', role: 'status' }, h('h3', null, 'Servidor não encontrado'), h('p', { class: 'muted' }, 'Esta tela usa dados reais e precisa do servidor GeekZS. Rode ', h('code', { class: 'mono' }, 'npm start'), ' e abra ', h('code', { class: 'mono' }, 'http://localhost:3000'), '. A pré-visualização publicada não alcança servidores.'), h('button', { class: 'btn btn-secondary btn-sm', onclick: () => route() }, 'Tentar de novo'));
const errBox = (e) => e.offline ? offlineCard() : h('div', { class: 'errline', role: 'alert' }, e.message || 'Algo deu errado.');
const loading = (t = 'Carregando…') => h('div', { class: 'loading', role: 'status' }, h('span', { class: 'dots3' }, h('i'), h('i'), h('i')), t);

/* ---------- estado ---------- */
let me = null, charsCache = null;
async function loadChars() { if (!charsCache) charsCache = (await api('/api/characters')).characters; return charsCache; }
let meVer = 0, serverUp = false, gateOn = true;
let previewMode = false;
const locked = () => gateOn && !me && !previewMode;
async function loadMe() {
  const v = meVer; let u = null;
  try { u = (await api('/api/me')).user; serverUp = true; try { gateOn = (await api('/api/config')).siteLoginRequired !== false; } catch (e) { /* mantém trava ligada */ } }
  catch (e) { serverUp = !e.offline; /* sem servidor: pré-visualização */ }
  if (v === meVer) me = u; renderSession(); return me;
}
const hasPerm = (p) => !!(me && me.perms && me.perms.includes(p));
const isOwner = () => !!(me && me.role === 'owner');
const isAdmin = () => !!(me && me.role !== 'user' && me.perms && me.perms.length);

/* ---------- personagens em SVG (formas próprias, animadas por CSS) ---------- */
const EYES = { prisma: [[88, 108], [112, 108]], bloco: [[84, 104], [116, 104]], orbe: [[88, 122], [112, 122]], chifre: [[84, 114], [116, 114]], flor: [[90, 110], [110, 110]], crescente: [[84, 120]] };
function bodyShape(c, g) {
  const col = c.cor, dark = mix(col, '#000000', .65);
  switch (c.forma) {
    case 'prisma': return `<polygon points="100,34 160,170 100,204 40,170" fill="url(#${g})" stroke="${col}" stroke-width="2"/><polygon points="100,34 100,204 40,170" fill="#000" opacity=".25"/><g class="ch-glitch"><rect x="52" y="132" width="96" height="6" fill="#fff" opacity=".55"/><rect x="60" y="150" width="80" height="4" fill="${col}"/></g>`;
    case 'bloco': return `<rect x="50" y="60" width="100" height="130" rx="14" fill="url(#${g})" stroke="${col}" stroke-width="2"/><rect x="34" y="70" width="26" height="40" rx="8" fill="${dark}" stroke="${col}"/><rect x="140" y="70" width="26" height="40" rx="8" fill="${dark}" stroke="${col}"/><rect x="64" y="90" width="72" height="26" rx="6" fill="#050507" stroke="${col}"/><path d="M100 122v62M70 150h60" stroke="${col}" stroke-opacity=".5" fill="none"/>`;
    case 'orbe': return `<ellipse class="ch-ring r1" cx="100" cy="126" rx="82" ry="20" fill="none" stroke="${col}" stroke-opacity=".8" stroke-width="2" transform="rotate(-18 100 126)"/><circle cx="100" cy="126" r="50" fill="url(#${g})" stroke="${col}" stroke-width="2"/><ellipse class="ch-ring r2" cx="100" cy="126" rx="82" ry="20" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" transform="rotate(22 100 126)"/><circle class="ch-sat" cx="182" cy="126" r="6" fill="#fff"/>`;
    case 'chifre': return `<path d="M44 176C34 116 66 74 100 76C134 74 166 116 156 176Z" fill="url(#${g})" stroke="${col}" stroke-width="2"/><path d="M62 90 50 46 84 78Z M138 90 150 46 116 78Z" fill="${dark}" stroke="${col}" stroke-width="2"/><path d="M72 150l8 14 8-14 8 14 8-14 8 14 8-14 8 14 8-14" fill="#fff" stroke="none" opacity=".9"/>`;
    case 'flor': return `<g class="ch-petals">${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="100" cy="82" rx="20" ry="40" fill="${col}" fill-opacity=".55" stroke="${col}" transform="rotate(${a} 100 120)"/>`).join('')}</g><circle cx="100" cy="120" r="30" fill="url(#${g})" stroke="${col}" stroke-width="2"/><path d="M100 150C96 180 92 196 90 206M92 184C76 178 70 168 70 168" stroke="${mix(col, '#000', .5)}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case 'crescente': return `<path d="M124 40A70 70 0 1 0 124 208A52 52 0 1 1 124 40Z" fill="url(#${g})" stroke="${col}" stroke-width="2"/><circle cx="128" cy="124" r="26" fill="#050507" stroke="${col}"/><path class="ch-hand" d="M128 124V104" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path class="ch-hand2" d="M128 124L142 130" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
    default: return '';
  }
}
/* Retrato-emblema original (placeholder profissional). Não é arte oficial do personagem: moldura de vidro,
   sigilo geométrico do elemento e monograma. Se existir assets/chars/<id>/portrait.webp, o servidor avisa em
   c.art.portrait e a imagem real é carregada por cima, só quando este retrato aparece. */
const GLYPH = {
  chama: 'M0 -50C18 -26 38 -12 34 14C31 36 14 48 0 48C-16 48 -34 36 -34 14C-34 -2 -22 -10 -14 -24C-10 -12 -4 -8 0 -4C6 -20 4 -36 0 -50Z',
  raio: 'M8 -50L-26 6H-2L-10 50L28 -10H4Z',
  onda: 'M-48 10C-32 -16 -16 -16 0 10S32 36 48 10M-48 -14C-32 -40 -16 -40 0 -14S32 12 48 -14',
  vazio: 'M0 -44A44 44 0 1 0 0 44A44 44 0 1 0 0 -44ZM0 -16A16 16 0 1 1 0 16A16 16 0 1 1 0 -16Z',
  escudo: 'M0 -50L42 -32V6C42 30 20 44 0 52C-20 44 -42 30 -42 6V-32Z',
  estrela: 'M0 -50L12 -12L50 0L12 12L0 50L-12 12L-50 0L-12 -12Z',
  alquimia: 'M0 -46L42 28H-42ZM0 -46A46 46 0 1 1 -1 -46',
  mira: 'M0 -34A34 34 0 1 0 0 34A34 34 0 1 0 0 -34ZM0 -50V-20M0 20V50M-50 0H-20M20 0H50'
};
const GLYPH_OF = { Fogo: 'chama', 'Explosão': 'chama', Sangue: 'chama', Raio: 'raio', Ki: 'raio', Aura: 'raio', Vento: 'onda', 'Água': 'onda', Sombra: 'vazio', Vazio: 'vazio', Antimagia: 'vazio', Devorar: 'vazio', 'Força': 'escudo', 'Titã': 'escudo', 'Aço': 'escudo', Borracha: 'escudo', 'Espírito': 'estrela', Alquimia: 'alquimia', Tiro: 'mira' };
function emblemSVG(c, uid) {
  const g = 'e' + c.id.replace(/[^a-z0-9]/g, '') + uid, col = c.cor, w = c.nome.replace(/[^A-Za-zÀ-ú -]/g, '').split(/[\s-]+/).filter(Boolean);
  const ini = ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  const gk = GLYPH_OF[c.elemento] || 'estrela', d = GLYPH[gk], stroke = gk === 'onda' || gk === 'mira', hi = mix(col, '#ffffff', .55), lo = mix(col, '#000000', .72), mid = mix(col, '#000000', .42);
  const art = c.art && c.art.portrait ? `<image href="/assets/chars/${c.id}/portrait.webp" x="14" y="10" width="172" height="154" preserveAspectRatio="xMidYMid slice" clip-path="url(#${g}c)"/>` : '';
  return `<svg class="ch ch-em" viewBox="0 0 200 240" role="img" aria-label="Retrato-emblema de ${c.nome}" focusable="false"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset=".55" stop-color="${lo}"/><stop offset="1" stop-color="#050505"/></linearGradient><radialGradient id="${g}r" cx="50%" cy="38%" r="60%"><stop offset="0" stop-color="${col}" stop-opacity=".55"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient><linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${col}"/></linearGradient><clipPath id="${g}c"><rect x="14" y="10" width="172" height="154" rx="20"/></clipPath></defs>
<g class="ch-body"><rect x="14" y="10" width="172" height="220" rx="22" fill="url(#${g})" stroke="${col}" stroke-opacity=".9" stroke-width="2"/><rect x="14" y="10" width="172" height="154" rx="20" fill="url(#${g}r)"/>
<g clip-path="url(#${g}c)" opacity=".16" stroke="#fff" stroke-width="1">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<path d="M${-20 + i * 30} 170L${50 + i * 30} 10"/>`).join('')}</g>
${art || `<g transform="translate(100 88)"><circle r="62" fill="none" stroke="${col}" stroke-opacity=".35" stroke-width="1.5"/><circle r="52" fill="none" stroke="#fff" stroke-opacity=".08"/><g transform="translate(3 4) scale(1.02)"><path d="${d}" fill="${stroke ? 'none' : '#000'}" stroke="${stroke ? '#000' : 'none'}" stroke-width="9" stroke-linecap="round" opacity=".45" fill-rule="evenodd"/></g><path d="${d}" fill="${stroke ? 'none' : `url(#${g}s)`}" stroke="${stroke ? `url(#${g}s)` : hi}" stroke-width="${stroke ? 8 : 1.5}" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd"/></g>`}
<rect x="14" y="164" width="172" height="66" rx="0" fill="#000" fill-opacity=".55"/><path d="M14 164H186" stroke="${col}" stroke-opacity=".8" stroke-width="2"/><path d="M14 208V210a20 20 0 0 0 20 20H166a20 20 0 0 0 20-20V208Z" fill="#000" fill-opacity=".0"/>
<text x="100" y="186" text-anchor="middle" font-family="Figtree,system-ui,sans-serif" font-weight="700" font-size="11" letter-spacing="3" fill="${hi}">${(c.classe || '').toUpperCase()}</text><text x="100" y="219" text-anchor="middle" font-family="Bricolage Grotesque,Figtree,system-ui,sans-serif" font-weight="800" font-size="34" letter-spacing="1" fill="#fff">${ini}</text>
<path d="M22 22h14M22 22v14M178 22h-14M178 22v14" stroke="${hi}" stroke-opacity=".8" stroke-width="2" fill="none" stroke-linecap="round"/></g></svg>`;
}
function charSVG(c, uid = '') {
  if (c.forma === 'emblema') return emblemSVG(c, uid);
  const g = 'g' + c.id + uid, eyes = (EYES[c.forma] || EYES.orbe).map(([x, y]) => `<g transform="translate(${x} ${y})"><g class="ch-eye"><ellipse rx="7" ry="9" fill="#fff"/><circle cx="1.5" cy="1" r="3.4" fill="${c.cor === '#FFB3D9' ? '#C24300' : '#050507'}"/></g></g>`).join('');
  return `<svg class="ch" viewBox="0 0 200 240" role="img" aria-label="${c.nome}" focusable="false"><defs><radialGradient id="${g}" cx="34%" cy="28%" r="85%"><stop offset="0" stop-color="${mix(c.cor, '#ffffff', .55)}"/><stop offset=".5" stop-color="${c.cor}"/><stop offset="1" stop-color="${mix(c.cor, '#000000', .8)}"/></radialGradient><filter id="${g}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter></defs><circle class="ch-aura" cx="100" cy="124" r="70" fill="${c.cor}" opacity=".35" filter="url(#${g}b)"/><ellipse class="ch-shadow" cx="100" cy="222" rx="54" ry="9" fill="#000" opacity=".55"/><g class="ch-body">${bodyShape(c, g)}${eyes}</g></svg>`;
}
GZ.charSVG = charSVG;

/* ---------- trava de login e aviso de pré-visualização ---------- */
const previewBtn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button', hidden: true, onclick: () => { previewMode = true; applyLock(); route(); } }, 'Ver só o visual');
const gateCv = h('canvas', { class: 'gate-cv', 'aria-hidden': 'true' });
const gate = h('section', { id: 'gate', class: 'gate', hidden: true, 'aria-labelledby': 'gateT' }, gateCv,
  h('div', { class: 'gate-in' },
    h('h1', { id: 'gateT' }, 'Entre no GeekZS.'),
    h('p', { class: 'gate-sub' }, 'Batalhas na arena, wiki, ranking e comunidade. A IA do chat usa a sua conta do OpenRouter.'),
    h('p', { class: 'gate-off muted', hidden: true, role: 'status' }, 'Não achei o servidor. Rode npm start e abra http://localhost:3000 para entrar.'), previewBtn));
const previewNote = h('div', { class: 'preview-note', role: 'note', hidden: true }, h('div', { class: 'wrap' }, 'Modo só visual, sem servidor: login, arena, ranking, comunidade e painel só funcionam com o servidor rodando (npm start). Nada aqui é dado de verdade.'));
$('#main').before(previewNote, gate);
let wasLocked = false;
function applyLock() {
  const l = locked(); document.body.classList.toggle('locked', l); previewNote.hidden = !(previewMode && !serverUp);
  $('.gate-off', gate).hidden = serverUp; previewBtn.hidden = serverUp;
  if (l) {
    $('#main').hidden = true; viewsEl.hidden = true; gate.classList.remove('leave');
    if (gate.hidden) { gate.hidden = false; window.GateFx && GateFx.start(gateCv); }
    gate.classList.toggle('offline', !serverUp);
    if (!serverUp) { if (adlg.open) adlg.close(); } else if (!adlg.open) openAuth('entrar', { why: 'Entre para abrir o site' });
  } else if (!gate.hidden) {
    if (wasLocked && !GZ.isReduced()) { gate.classList.add('leave'); setTimeout(() => { gate.hidden = true; gate.classList.remove('leave'); window.GateFx && GateFx.stop(); }, 700); } else { gate.hidden = true; window.GateFx && GateFx.stop(); }
  }
  wasLocked = l;
}
async function hydrateHome() {
  const bal = $('#bal'), rw = $('#bentoRewards'), ps = $('#bentoPosts'); if (!bal) return;
  if (!serverUp) { bal.textContent = '--'; rw.replaceChildren(h('p', { class: 'muted' }, 'Sem servidor: o saldo e as recompensas reais aparecem aqui quando o servidor estiver rodando.')); ps.replaceChildren(h('p', { class: 'muted' }, 'Sem servidor: o feed real aparece aqui.')); return; }
  if (!me) return;
  try {
    const [w, p] = await Promise.all([api('/api/wallet'), api('/api/posts')]);
    bal.textContent = nf.format(w.gcoins);
    rw.replaceChildren(...w.rewards.map((r) => { const can = w.gcoins >= r.custo; return h('div', { class: 'reward' + (can ? ' ready' : '') }, h('div', null, h('strong', null, r.nome), h('small', null, nf.format(r.custo) + ' GC' + (can ? '' : ' · faltam ' + nf.format(r.custo - w.gcoins))), can ? null : h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: { width: Math.min(100, w.gcoins / r.custo * 100) + '%' } }))), h('a', { class: 'btn ' + (can ? 'btn-primary' : 'btn-secondary') + ' btn-sm', href: '#/conta' }, can ? 'Resgatar' : 'Ver')); }));
    ps.replaceChildren(...(p.posts.length ? p.posts.slice(0, 2).map((x) => h('div', { class: 'post' }, h('div', { class: 'post-h' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(x.author.name)), h('div', { class: 'who' }, h('b', null, x.author.name), h('span', { class: 'muted' }, 'há ' + ago(x.ts)))), h('p', null, x.text), h('div', { class: 'post-a' }, h('span', { class: 'react' }, '♥ ' + x.likes)))) : [h('p', { class: 'muted' }, 'Nenhuma publicação ainda. A primeira pessoa a postar aparece aqui.')]));
    window.GZT && GZT.bind(w, p.posts);
  } catch (e) { /* mantém texto atual */ }
}
GZ.hydrateHome = hydrateHome;

/* ---------- sessão e autenticação ---------- */
function renderSession() {
  const acts = $('.nav-actions'), row = $('#mobilePanel .row'); if (!acts) return;
  const build = (mobile) => {
    if (!me) return [h('button', { class: 'btn btn-secondary', 'data-auth': 'entrar' }, 'Entrar'), h('button', { class: 'btn btn-primary', 'data-auth': 'cadastro' }, 'Criar conta')];
    const out = [h('a', { class: 'btn btn-secondary', href: '#/conta', title: 'Minha conta' }, h('span', { class: 'who-n' }, me.name), h('span', { class: 'gc-pill mono' }, nf.format(me.gcoins) + ' GC'))];
    if (isAdmin()) out.push(h('a', { class: 'btn btn-primary', href: '#/admin' }, isOwner() ? 'Dono' : me.role === 'vice' ? 'Vice' : me.role === 'admin' ? 'Admin' : 'Moderar', isOwner() && me.pendingApprovals ? h('span', { class: 'gc-pill mono', 'aria-label': me.pendingApprovals + ' pedidos aguardando' }, String(me.pendingApprovals)) : null));
    return out;
  };
  acts.replaceChildren(...build(false)); if (row) row.replaceChildren(...build(true));
  document.body.classList.toggle('is-admin', !!isAdmin()); applyLock(); hydrateHome(); window.dispatchEvent(new Event('gz:session'));
  $$('[data-admin-only]').forEach((e) => { e.hidden = !isAdmin(); });
}
const adlg = $('#auth'); let mode = 'cadastro'; let pendingMe = null;
function setMode(m, ctx = {}) {
  if (!pendingMe) { $('#authForm').hidden = false; $('#keyForm').hidden = true; }
  mode = m; const su = m === 'cadastro';
  $('#authTitle').textContent = su ? (ctx.plan && ctx.plan !== 'Grátis' ? 'Assinar ' + ctx.plan : 'Criar conta') : 'Entrar';
  $('#authEyebrow').textContent = ctx.why || 'Conta GeekZS';
  $('#nameField').hidden = !su; $('#fPass').autocomplete = su ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = su ? 'Criar conta' : 'Entrar'; $('#authSwitchTxt').textContent = su ? 'Já tem conta?' : 'Ainda não tem conta?'; $('#authSwitch').textContent = su ? 'Entrar' : 'Criar conta';
  $('#authStatus').hidden = true; $$('.err', adlg).forEach((e) => { e.textContent = ''; }); $$('input', adlg).forEach((i) => i.removeAttribute('aria-invalid'));
}
function openAuth(m, ctx) { setMode(m, ctx); if (!adlg.open) { if (locked()) adlg.show(); else adlg.showModal(); } setTimeout(() => (m === 'cadastro' ? $('#fName') : $('#fEmail')).focus(), 30); }
GZ.openAuth = openAuth;
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-auth]'); if (!t) return; e.preventDefault();
  if (me && t.dataset.why === 'resgate') { location.hash = '#/conta'; return; }
  openAuth(t.dataset.auth, { plan: t.dataset.plan, why: t.dataset.why === 'resgate' ? 'Entre para resgatar' : t.dataset.why });
});
$('#authClose').addEventListener('click', () => adlg.close()); adlg.addEventListener('click', (e) => { if (e.target === adlg && !locked()) adlg.close(); });
$('#authSwitch').addEventListener('click', () => setMode(mode === 'cadastro' ? 'entrar' : 'cadastro'));
const fe = (input, el, msg) => { el.textContent = msg; msg ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'); return !msg; };
$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const n = $('#fName'), em = $('#fEmail'), pw = $('#fPass'); let ok = true;
  if (mode === 'cadastro') ok = fe(n, $('#eName'), /^[a-zA-Z0-9_.]{3,24}$/.test(n.value.trim()) ? '' : 'Use de 3 a 24 letras, números, ponto ou _.') && ok;
  ok = fe(em, $('#eEmail'), /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim()) ? '' : 'Digite um e-mail válido, como voce@email.com.') && ok;
  ok = fe(pw, $('#ePass'), pw.value.length >= 8 ? '' : 'A senha precisa ter pelo menos 8 caracteres.') && ok;
  if (!ok) { adlg.querySelector('[aria-invalid="true"]').focus(); return; }
  const btn = $('#authSubmit'), st = $('#authStatus'); btn.disabled = true; st.hidden = false; st.textContent = 'Enviando…';
  try {
    const r = await api(mode === 'cadastro' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: { name: n.value.trim(), email: em.value.trim(), password: pw.value } });
    meVer++; pw.value = '';
    if (mode === 'cadastro') { pendingMe = r.user; showKeyStep(true); return; }
    me = r.user; adlg.close(); renderSession(); toast('Bem-vindo de volta, ' + me.name + '.'); route();
  } catch (err) { st.textContent = err.offline ? 'Servidor não encontrado. Rode npm start e abra http://localhost:3000.' : err.message; }
  finally { btn.disabled = false; }
});
/* passo 2 do cadastro: conectar a chave do OpenRouter */
function showKeyStep(on) { $('#authForm').hidden = on; $('#keyForm').hidden = !on; if (on) { $('#fKey').value = ''; $('#keyStatus').hidden = true; $('#eKey').textContent = ''; setTimeout(() => $('#fKey').focus(), 30); } }
function finishSignup(msg) { me = pendingMe; pendingMe = null; showKeyStep(false); adlg.close(); renderSession(); toast(msg); route(); }
$('#keyForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const k = $('#fKey'), st = $('#keyStatus'), btn = $('#keySubmit');
  if (!/^sk-or-[\w-]{16,300}$/.test(k.value.trim())) { fe(k, $('#eKey'), 'A chave do OpenRouter começa com sk-or- e é longa. Copie inteira.'); k.focus(); return; }
  fe(k, $('#eKey'), ''); btn.disabled = true; st.hidden = false; st.textContent = 'Conferindo com o OpenRouter…';
  try { const r = await api('/api/ai/key', { method: 'POST', body: { key: k.value.trim() } }); k.value = ''; if (pendingMe) { pendingMe.aiConnected = true; pendingMe.aiLast4 = r.last4; } finishSignup(r.warning ? r.warning : 'Conta criada, IA conectada. Você ganhou 100 GC.'); }
  catch (err) { st.textContent = err.message; }
  finally { btn.disabled = false; }
});
/* conectar com um clique (OAuth do OpenRouter); a volta é tratada em oauthReturn() */
async function connectOpenRouter(setMsg) {
  try {
    setMsg && setMsg('Abrindo o OpenRouter…');
    const r = await api('/api/ai/oauth/start', { method: 'POST', body: { origin: location.origin } });
    try { sessionStorage.setItem('gz-or', '1'); } catch (e) { /* sem sessionStorage: a volta ainda funciona só se o servidor lembrar */ }
    location.assign(r.url);
  } catch (err) { setMsg && setMsg(err.offline ? 'Servidor não encontrado. Rode npm start.' : err.message); }
}
async function oauthReturn() {
  const q = new URLSearchParams(location.search), code = q.get('code'); if (!code) return;
  let flagged = false; try { flagged = sessionStorage.getItem('gz-or') === '1'; sessionStorage.removeItem('gz-or'); } catch (e) { /* ignora */ }
  if (!flagged) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if (!me) { toast('Entre na conta e clique em Conectar OpenRouter de novo.'); return; }
  try { const r = await api('/api/ai/oauth/finish', { method: 'POST', body: { code } }); me.aiConnected = true; me.aiLast4 = r.last4; renderSession(); toast(r.warning || 'OpenRouter conectado.'); }
  catch (err) { toast(err.message); }
}
$('#oauthBtn').addEventListener('click', () => connectOpenRouter((t) => { const st = $('#keyStatus'); st.hidden = false; st.textContent = t; }));
$('#keySkip').addEventListener('click', () => finishSignup('Conta criada. Conecte o OpenRouter em Conta → IA quando quiser usar a IA.'));
async function logout() { try { await api('/api/auth/logout', { method: 'POST', body: {} }); } catch (e) { /* já saiu */ } meVer++; me = null; renderSession(); toast('Você saiu da conta.'); location.hash = '#/'; route(); }
const needLogin = (why) => h('div', { class: 'gcard notice-big' }, h('h3', null, 'Entre para continuar'), h('p', { class: 'muted' }, why), h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-primary', onclick: () => openAuth('entrar') }, 'Entrar'), h('button', { class: 'btn btn-secondary', onclick: () => openAuth('cadastro') }, 'Criar conta')));

/* ---------- roteador ---------- */
const views = {};
const TITLES = { arena: 'Arena', wiki: 'Wiki', ranking: 'Ranking', comunidade: 'Comunidade', conta: 'Minha conta', novidades: 'Novidades', suporte: 'Suporte', criar: 'Criar', chat: 'Chat', 'ao-vivo': 'Ao vivo', mensagens: 'Mensagens', amigos: 'Amigos', servidores: 'Servidores', sugestoes: 'Sugestões', sobre: 'Sobre', apresentacao: 'Apresentação', downloads: 'Downloads', biblioteca: 'Biblioteca', buscar: 'Buscar', admin: 'Painel' };
const viewsEl = h('div', { id: 'views' }); $('#main').after(viewsEl);
let current = null, token = 0;
function showHome(anchor) {
  if (current && current.unmount) current.unmount(); current = null;
  $('#main').hidden = false; viewsEl.hidden = true; viewsEl.replaceChildren(); document.title = 'GeekZS';
  setActive('');
  const cta = $('#main .hero [data-auth="cadastro"]');
  if (cta && GZ.state && GZ.state.me && GZ.state.me()) { cta.removeAttribute('data-auth'); cta.firstChild.textContent = 'Abrir o chat com a IA '; cta.onclick = () => { location.hash = '#/chat'; }; }
  if (anchor) requestAnimationFrame(() => { const t = document.getElementById(anchor); if (t) t.scrollIntoView(); });
  else window.scrollTo(0, 0);
}
async function route() {
  const hash = location.hash; const my = ++token; GZ.wipe && GZ.wipe();
  if (locked()) { if (current && current.unmount) current.unmount(); current = null; viewsEl.replaceChildren(); return applyLock(); }
  if (!hash.startsWith('#/') || hash === '#/') return showHome(hash.length > 2 ? hash.slice(1) : '');
  const [name, ...rest] = hash.slice(2).split('?')[0].split('/'); const view = views[name];
  if (!view) return showHome('');
  if (current && current.unmount) current.unmount(); current = null;
  $('#main').hidden = true; viewsEl.hidden = false;
  const el = h('main', { class: 'view', id: 'view-' + name, tabindex: '-1' }, h('div', { class: 'wrap' }, loading())); viewsEl.replaceChildren(el);
  document.title = (TITLES[name] || 'GeekZS') + ' · GeekZS'; setActive(name); window.scrollTo(0, 0);
  $('.skip-link').setAttribute('href', '#view-' + name);
  try { const inst = await view(el, rest, () => my === token); if (my !== token) { inst && inst.unmount && inst.unmount(); return; } current = inst || null; }
  catch (e) { if (my === token) el.replaceChildren(h('div', { class: 'wrap' }, h('div', { class: 'vgap' }, errBox(e)))); }
  if (my === token && !GZ.isReduced()) el.animate([{ opacity: 0, transform: 'translateY(18px) scale(.985)', filter: 'blur(5px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' });
  if (my === token) el.focus({ preventScroll: true });
}
function setActive(name) { $$('[data-route]').forEach((a) => { const on = a.dataset.route === name; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }); }
GZ.route = route; window.addEventListener('hashchange', route);
GZ.api = api; GZ.h = h; GZ.views = views; GZ.state = { me: () => me, setMe: (u) => { me = u; renderSession(); }, loadChars, isAdmin, isOwner, hasPerm };
GZ.ui = { h, api, nf, ago, dt, mix, sleep, initials, offlineCard, errBox, loading, needLogin, logout, route, charSVG, openAuth, loadMe, connectOpenRouter };

/* ---------- jornada: rolagem controla a cena (seção fixada) ---------- */
(() => {
  const sec = $('#jornada'); if (!sec) return;
  // visual apenas: a ficha completa vem da wiki (/api/characters)
  const C = (id, nome, cor, forma) => ({ id, nome, cor, forma });
  const STEPS = [
    { ch: C('naruto-uzumaki', 'Naruto Uzumaki', '#FF8A1F', 'emblema'), ey: '01 · Entrada', t: 'Ligue e entre', p: 'A abertura confere fontes, servidor e sessão de verdade antes de liberar a página.', href: '#topo', a: 'Voltar ao início' },
    { ch: C('monkey-d-luffy', 'Monkey D. Luffy', '#FF9A3C', 'emblema'), ey: '02 · IA', t: 'Converse com a IA', p: 'Cada visita abre uma conversa nova, o histórico fica salvo na sua conta e você pode anexar foto, áudio, vídeo, documento e zip.', href: '#/chat', a: 'Abrir o chat' },
    { ch: C('goku', 'Goku', '#FFB000', 'emblema'), ey: '03 · Arena', t: 'Batalhas decididas pelo servidor', p: 'Escolha um lutador, enfrente um robô e ganhe ELO, XP e GCoins. Ninguém altera o resultado no navegador.', href: '#/arena', a: 'Ir para a arena' },
    { ch: C('tanjiro-kamado', 'Tanjiro Kamado', '#2BB673', 'emblema'), ey: '04 · Wiki', t: 'Cada lutador tem uma ficha', p: 'Atributos, golpes, história, falas e relações, lidos do mesmo dado que a arena usa.', href: '#/wiki', a: 'Abrir a wiki' },
    { ch: C('satoru-gojo', 'Satoru Gojo', '#3DFF8F', 'emblema'), ey: '05 · Ranking', t: 'Posições reais', p: 'O ranking sai das batalhas gravadas no servidor. Quem não lutou não aparece.', href: '#/ranking', a: 'Ver o ranking' },
    { ch: C('levi-ackerman', 'Levi Ackerman', '#DDE3E1', 'emblema'), ey: '06 · Eventos', t: 'Todo 3º domingo, 17h30', p: 'Evento ao vivo das 17h30 às 19h (horário de Brasília), com a comunidade.', href: '#eventos', a: 'Ver eventos' }
  ];
  const N = STEPS.length, can = $('#jCan'), ctx = can.getContext('2d'), art = $('#jArt'), copy = $('#jCopy'), bar = $('#jBar');
  bar.innerHTML = STEPS.map(() => '<i><b></b></i>').join(''); const fills = $$('b', bar);
  const ICON = ['gz-logo', 'ni-chat', 'ni-arena', 'ni-wiki', 'ni-ranking', 'ni-novidades'];
  const arts = STEPS.map((s, i) => { const d = document.createElement('div'); d.className = 'jp'; d.style.gridArea = '1/1'; d.style.setProperty('--c', s.ch.cor); d.innerHTML = '<span class="jp-r a"></span><span class="jp-r b"></span><div class="jp-core"><svg viewBox="' + (i ? '0 0 24 24' : '0 0 32 32') + '" aria-hidden="true"><use href="#' + ICON[i] + '"/></svg></div><b class="jp-n">' + String(i + 1).padStart(2, '0') + '</b>'; return d; });
  art.style.display = 'grid'; arts.forEach((a) => art.append(a));
  let cur = -1;
  function setText(i) { if (i === cur) return; cur = i; const s = STEPS[i]; $('#jEy').textContent = s.ey; $('#jT').textContent = s.t; $('#jP').textContent = s.p; const a = $('#jA'); a.textContent = s.a; a.setAttribute('href', s.href); if (!GZ.isReduced()) copy.animate([{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' }); }
  function staticList() {
    sec.querySelector('.journey-pin').replaceChildren(Object.assign(document.createElement('div'), { className: 'wrap vgap', innerHTML: STEPS.map((s) => '<article class="gcard"><span class="eyebrow">' + s.ey + '</span><h2 style="font:700 28px var(--f-display)">' + s.t + '</h2><p class="muted">' + s.p + '</p><div><a class="btn btn-secondary" href="' + s.href + '">' + s.a + '</a></div></article>').join('') }));
  }
  let W = 0, H = 0, dpr = 1, p = 0, on = false, raf = 0;
  function size() { dpr = Math.min(devicePixelRatio || 1, 1.5); W = can.clientWidth; H = can.clientHeight; can.width = W * dpr; can.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const pts = Array.from({ length: 90 }, (_, i) => ({ a: (i / 90) * 6.283, r: .18 + ((i * 37) % 100) / 100 * .5, s: .6 + ((i * 53) % 100) / 100 }));
  function frame() {
    raf = 0; const r = sec.getBoundingClientRect(); const span = Math.max(1, r.height - innerHeight); p = clamp(-r.top / span);
    const x = p * N, i = Math.min(N - 1, Math.floor(x)), f = x - i; setText(i);
    arts.forEach((a, k) => { const d = k - x + .5; const v = clamp(1 - Math.abs(d) * 1.8); a.style.opacity = v.toFixed(3); a.style.transform = 'translate3d(' + (d * 90).toFixed(1) + 'px,' + (Math.abs(d) * 30).toFixed(1) + 'px,0) scale(' + (.8 + v * .25).toFixed(3) + ') rotateY(' + (d * -50).toFixed(1) + 'deg)'; });
    fills.forEach((b, k) => { b.style.transform = 'scaleX(' + clamp(x - k).toFixed(3) + ')'; });
    const col = STEPS[i].ch.cor; ctx.clearRect(0, 0, W, H); const cx = W * (W > 760 ? .72 : .5), cy = H * (W > 760 ? .5 : .62), R = Math.min(W, H) * .5;
    ctx.globalCompositeOperation = 'lighter';
    for (const q of pts) { const ang = q.a + p * 6.283 * q.s * 1.5, rr = R * (q.r + f * .05 + Math.sin(p * 12 + q.a) * .03); ctx.fillStyle = col; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * .55, 1.6 + q.s, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = .35; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, R * .62, R * .34, p * 3, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  const tick = () => { if (!raf && on) raf = requestAnimationFrame(frame); };
  function enable() { if (!GZ.isReduced()) { sec.hidden = false; size(); on = true; tick(); } else { on = false; staticList(); } }
  new IntersectionObserver(([e]) => { on = e.isIntersecting && !GZ.isReduced(); if (on) tick(); }, { rootMargin: '200px' }).observe(sec);
  addEventListener('scroll', tick, { passive: true }); addEventListener('resize', () => { size(); tick(); });
  if (GZ.isReduced()) staticList(); else { size(); setText(0); }
  GZ.onMotion((red) => { if (red) { on = false; staticList(); } else { location.reload(); } });
})();

/* ---------- movimento: palavras, ímã nos botões, faixa, cortina ---------- */
(() => {
  const reduced = () => GZ.isReduced();
  // faixa em loop antes da jornada
  const jr = $('#jornada');
  if (jr) { const items = ['IA real', 'Arena', 'Wiki', 'Ranking', 'Comunidade', 'GCoins', 'Eventos', 'Novidades']; const row = () => items.map((t) => '<span>' + t + '</span>').join(''); const t = document.createElement('div'); t.className = 'ticker'; t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<div class="ticker-in">' + row() + row() + '</div>'; jr.before(t); }
  // títulos: palavras sobem em sequência
  let n = 0;
  function split(node) {
    for (const c of Array.from(node.childNodes)) {
      if (c.nodeType === 3) { const frag = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { frag.append(w); return; } const s = document.createElement('span'); s.className = 'sw'; const i = document.createElement('i'); i.style.setProperty('--i', n++); i.textContent = w; s.append(i); frag.append(s); }); c.replaceWith(frag); }
      else if (c.nodeType === 1) split(c);
    }
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); } }), { threshold: .35 });
  $$('.section-head h2, .uni-head h2, #hero-title').forEach((h2) => { n = 0; h2.setAttribute('aria-label', h2.textContent.trim()); split(h2); Array.from(h2.querySelectorAll('.sw')).forEach((s) => s.setAttribute('aria-hidden', 'true')); io.observe(h2); });
  // botões primários puxam levemente para o ponteiro
  if (matchMedia('(hover:hover)').matches) document.addEventListener('pointermove', (e) => {
    if (reduced()) return; const b = e.target.closest && e.target.closest('.btn-primary'); const cur = document.querySelector('.mag-on');
    if (cur && cur !== b) { cur.style.transform = ''; cur.classList.remove('mag-on'); }
    if (!b) return; const r = b.getBoundingClientRect(); b.classList.add('mag', 'mag-on'); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .12).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .22).toFixed(1) + 'px)';
  }, { passive: true });
  // cortina entre telas
  const wipe = document.createElement('div'); wipe.id = 'wipe'; wipe.setAttribute('aria-hidden', 'true'); document.body.append(wipe);
  let first = true;
  GZ.wipe = () => { if (first) { first = false; return; } if (reduced() || locked()) return; wipe.animate([{ transform: 'translateX(-101%)' }, { transform: 'translateX(0)', offset: .45 }, { transform: 'translateX(0)', offset: .55 }, { transform: 'translateX(101%)' }], { duration: 760, easing: 'cubic-bezier(.77,0,.18,1)' }); };
})();

GZ.start = async () => { await loadMe(); await oauthReturn(); if (GZ.booted) await GZ.booted; route(); applyLock(); };
})();
