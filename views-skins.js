/* GeekZS: o bonequinho de cada conta (desenho original em SVG) e a loja de skins. GZ.doll() é usado no site todo. */
(() => {
'use strict';
const BODY = { 'corpo-rosa': '#FF5FA2', 'corpo-menta': '#38D6A0', 'corpo-areia': '#E8B96A', 'corpo-ceu': '#4BB4FF', 'corpo-uva': '#9B7BFF', 'corpo-lava': '#FF5A1F', 'corpo-noite': '#2B3A67', 'corpo-ouro': '#FFC83D', 'corpo-holo': '#8EF6FF' };
const DEF = { corpo: 'corpo-rosa', olhos: 'olhos-padrao', cabeca: 'cabeca-nada', roupa: 'roupa-camiseta', aura: 'aura-nada' };
const shade = (hex, t) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
let seq = 0;

/* desenho: cabeça grande, corpo curto. Ordem das camadas: aura, capa/capuz, pernas, corpo, roupa, braços, cabeça, olhos, acessório */
function dollSVG(av, opt = {}) {
  const a = { ...DEF, ...(av || {}) }, c = BODY[a.corpo] || BODY['corpo-rosa'], d = shade(c, -0.28), l = shade(c, 0.35), id = 'dl' + (++seq);
  const holo = a.corpo === 'corpo-holo';
  const fill = holo ? `url(#${id}h)` : c;
  const P = [];
  const defs = `<defs><radialGradient id="${id}g" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="${l}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></radialGradient>` +
    `<linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8EF6FF"/><stop offset=".35" stop-color="#FFB3F1"/><stop offset=".7" stop-color="#FFF6A8"/><stop offset="1" stop-color="#8EF6FF"/></linearGradient>` +
    `<radialGradient id="${id}a" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".6" stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>`;
  const head = holo ? fill : `url(#${id}g)`;
  // aura
  if (a.aura === 'aura-brasa') P.push(`<g color="#FF6A2B"><circle cx="60" cy="72" r="60" fill="url(#${id}a)"/><path d="M22 118c-6-16 4-22 2-34 9 8 8 18 6 24M98 118c6-16-4-22-2-34-9 8-8 18-6 24" fill="#FF8A3D" opacity=".75"/></g>`);
  if (a.aura === 'aura-gelo') P.push(`<g color="#7FE3FF"><circle cx="60" cy="72" r="60" fill="url(#${id}a)"/><path d="M16 70l8-4 2 9zM104 70l-8-4-2 9zM24 34l7 2-4 7zM96 34l-7 2 4 7z" fill="#BFF3FF" opacity=".9"/></g>`);
  if (a.aura === 'aura-estrelas') P.push(`<g fill="#FFE27A">${[[14, 40, 5], [104, 30, 4], [100, 96, 5], [18, 100, 4], [60, 6, 3.5]].map(([x, y, r]) => `<path d="M${x} ${y - r}l${r * .3} ${r * .7} ${r * .7} ${r * .3}-${r * .7} ${r * .3}-${r * .3} ${r * .7}-${r * .3}-${r * .7}-${r * .7}-${r * .3} ${r * .7}-${r * .3}z"/>`).join('')}</g>`);
  if (a.aura === 'aura-objective') P.push(`<path d="M60 70c-14-18-40-18-40 0s26 18 40 0 40-18 40 0-26 18-40 0z" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/><path d="M60 70c-14-18-40-18-40 0s26 18 40 0 40-18 40 0-26 18-40 0z" fill="none" stroke="#FFC83D" stroke-width="1.2" stroke-dasharray="4 6"/>`);
  // atrás do corpo
  if (a.roupa === 'roupa-capa') P.push(`<path d="M40 80 26 128h68L80 80z" fill="#C81D3A"/><path d="M40 80 26 128h10L46 82z" fill="#8E0F26"/>`);
  if (a.roupa === 'roupa-moletom') P.push(`<path d="M34 62c-2 14 6 20 26 20s28-6 26-20" fill="#3A3D4A"/>`);
  // pernas
  P.push(`<rect x="44" y="104" width="12" height="20" rx="6" fill="${d}"/><rect x="64" y="104" width="12" height="20" rx="6" fill="${d}"/><ellipse cx="50" cy="125" rx="9" ry="4.5" fill="#15121c"/><ellipse cx="70" cy="125" rx="9" ry="4.5" fill="#15121c"/>`);
  // corpo
  P.push(`<rect x="38" y="72" width="44" height="40" rx="16" fill="${holo ? fill : c}"/>`);
  // roupa por cima
  if (a.roupa === 'roupa-camiseta') P.push(`<path d="M38 88a16 16 0 0 1 16-16h12a16 16 0 0 1 16 16v8H38z" fill="#F3F1F7"/><circle cx="60" cy="86" r="5" fill="none" stroke="#FF5FA2" stroke-width="2"/>`);
  if (a.roupa === 'roupa-moletom') P.push(`<rect x="38" y="72" width="44" height="38" rx="16" fill="#4A4E5E"/><rect x="48" y="94" width="24" height="10" rx="4" fill="#3A3D4A"/><path d="M56 74v10M64 74v10" stroke="#E7E7EE" stroke-width="1.6" stroke-linecap="round"/>`);
  if (a.roupa === 'roupa-jaqueta') P.push(`<rect x="38" y="72" width="44" height="38" rx="16" fill="#1B1B22"/><path d="M60 74 50 88 60 98 70 88z" fill="${c}"/><path d="M50 74l10 24M70 74 60 98" stroke="#3A3A46" stroke-width="2"/><circle cx="74" cy="100" r="1.6" fill="#C9C9D6"/>`);
  if (a.roupa === 'roupa-kimono') P.push(`<rect x="38" y="72" width="44" height="38" rx="16" fill="#F2EEE6"/><path d="M46 74 66 100M74 74 58 92" stroke="#2B2B33" stroke-width="3"/><rect x="38" y="96" width="44" height="6" fill="#2B2B33"/>`);
  if (a.roupa === 'roupa-capa') P.push(`<circle cx="60" cy="78" r="4" fill="#FFC83D"/>`);
  // braços
  const arm = a.roupa === 'roupa-jaqueta' ? '#1B1B22' : a.roupa === 'roupa-moletom' ? '#4A4E5E' : a.roupa === 'roupa-kimono' ? '#F2EEE6' : holo ? fill : c;
  P.push(`<rect x="27" y="78" width="13" height="26" rx="6.5" fill="${arm}" transform="rotate(14 33 80)"/><rect x="80" y="78" width="13" height="26" rx="6.5" fill="${arm}" transform="rotate(-14 87 80)"/><circle cx="31" cy="104" r="5.5" fill="${holo ? fill : c}"/><circle cx="89" cy="104" r="5.5" fill="${holo ? fill : c}"/>`);
  // cabeça
  P.push(`<circle cx="60" cy="46" r="31" fill="${head}"/><ellipse cx="49" cy="30" rx="9" ry="5" fill="#fff" opacity=".22" transform="rotate(-24 49 30)"/>`);
  P.push(`<ellipse cx="42" cy="56" rx="5" ry="3" fill="#FF4F8B" opacity=".35"/><ellipse cx="78" cy="56" rx="5" ry="3" fill="#FF4F8B" opacity=".35"/>`);
  // olhos
  const ink = '#15121c';
  if (a.olhos === 'olhos-padrao') P.push(`<ellipse cx="49" cy="47" rx="4.6" ry="6" fill="${ink}"/><ellipse cx="71" cy="47" rx="4.6" ry="6" fill="${ink}"/><circle cx="50.6" cy="44.5" r="1.7" fill="#fff"/><circle cx="72.6" cy="44.5" r="1.7" fill="#fff"/><path d="M56 58q4 3 8 0" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  if (a.olhos === 'olhos-feliz') P.push(`<path d="M44 49q5-7 10 0M66 49q5-7 10 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M54 56q6 7 12 0z" fill="${ink}"/>`);
  if (a.olhos === 'olhos-sono') P.push(`<path d="M44 48h10M66 48h10" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M44 46q5-3 10 0M66 46q5-3 10 0" stroke="${ink}" stroke-width="1.6" fill="none" opacity=".6"/><ellipse cx="60" cy="58" rx="3" ry="2.2" fill="${ink}"/><text x="84" y="30" font-size="10" font-weight="800" fill="#fff" opacity=".8" font-family="system-ui">z</text>`);
  if (a.olhos === 'olhos-estrela') P.push(`${[49, 71].map((x) => `<path d="M${x} 40l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#FFE27A" stroke="${ink}" stroke-width="1.2" stroke-linejoin="round"/>`).join('')}<path d="M56 58q4 3 8 0" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  if (a.olhos === 'olhos-visor') P.push(`<rect x="38" y="40" width="44" height="14" rx="7" fill="#101018"/><rect x="41" y="43" width="38" height="8" rx="4" fill="#38F0FF" opacity=".9"/><rect x="44" y="44.5" width="12" height="2" rx="1" fill="#fff" opacity=".9"/><path d="M56 60q4 2 8 0" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  // cabeça: acessório
  if (a.cabeca === 'cabeca-bone') P.push(`<path d="M30 38a30 30 0 0 1 60 0z" fill="#22222C"/><path d="M60 14v4" stroke="#FF5FA2" stroke-width="4" stroke-linecap="round"/><path d="M30 38h58q10 0 14 6H30z" fill="#16161E"/>`);
  if (a.cabeca === 'cabeca-gorro') P.push(`<path d="M30 36a30 30 0 0 1 60 0z" fill="#2FB57E"/><rect x="28" y="32" width="64" height="9" rx="4.5" fill="#24946A"/><circle cx="60" cy="10" r="6" fill="#F3F1F7"/>`);
  if (a.cabeca === 'cabeca-fone') P.push(`<path d="M28 48a32 32 0 0 1 64 0" stroke="#22222C" stroke-width="5" fill="none"/><rect x="21" y="40" width="12" height="20" rx="6" fill="#22222C"/><rect x="87" y="40" width="12" height="20" rx="6" fill="#22222C"/><rect x="24" y="45" width="3" height="10" rx="1.5" fill="#38F0FF"/><rect x="93" y="45" width="3" height="10" rx="1.5" fill="#38F0FF"/>`);
  if (a.cabeca === 'cabeca-chifres') P.push(`<path d="M40 22 34 4 50 18zM80 22l6-18-16 14z" fill="#2A2233" stroke="#15121c" stroke-width="1.5" stroke-linejoin="round"/>`);
  if (a.cabeca === 'cabeca-aureola') P.push(`<ellipse cx="60" cy="10" rx="18" ry="5" fill="none" stroke="#FFE27A" stroke-width="3.5"/>`);
  if (a.cabeca === 'cabeca-coroa') P.push(`<path d="M42 22 40 6l10 8 10-12 10 12 10-8-2 16z" fill="#FFC83D" stroke="#B9871A" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="14" r="2.4" fill="#FF5FA2"/>`);
  const label = opt.label || 'Bonequinho';
  return `<svg class="doll${opt.cls ? ' ' + opt.cls : ''}" viewBox="0 0 120 132" role="img" aria-label="${label.replace(/"/g, '')}" focusable="false">${defs}<g class="doll-in">${P.join('')}</g></svg>`;
}
/* avatar pequeno em círculo (listas, mensagens). Com o bonequinho só da cintura para cima. */
function dollEl(av, size = 40, label, extra) {
  const s = document.createElement('span'); s.className = 'doll-av' + (extra ? ' ' + extra : ''); s.style.setProperty('--ds', size + 'px');
  s.innerHTML = dollSVG(av, { label: label || 'Bonequinho' }); if (!label) s.setAttribute('aria-hidden', 'true'); return s;
}
GZ.doll = dollSVG; GZ.dollEl = dollEl;

const RAR = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
const SLOT = { corpo: 'Cor', olhos: 'Olhos', cabeca: 'Cabeça', roupa: 'Roupa', aura: 'Aura' };

const wait = (f) => { if (window.GZ && GZ.ui) f(); else addEventListener('load', f); };
wait(() => {
const { h, api, nf, errBox, needLogin } = GZ.ui; const { toast } = GZ;

GZ.views.skins = async (el, rest, alive) => {
  const wrap = el.firstChild;
  const head = h('div', { class: 'vhead' }, h('h1', null, 'Seu bonequinho'), h('p', null, 'Ele aparece ao lado do seu nome em amigos, servidores, eleições e no painel. Itens básicos são de graça; o resto custa GCoins ou vem de plano, cargo ou eleição.'));
  if (!GZ.state.me()) { wrap.replaceChildren(head, needLogin('Entre para montar o seu bonequinho.')); return; }
  let d; try { d = await api('/api/skins'); } catch (e) { wrap.replaceChildren(head, errBox(e)); return; } if (!alive()) return;
  let slot = 'corpo', trying = { ...d.avatar };
  const stage = h('div', { class: 'sk-stage' }), bal = h('b', { class: 'mono' }), grid = h('div', { class: 'sk-grid', role: 'list' }), save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Usar este visual'), reset = h('button', { class: 'btn btn-secondary', type: 'button' }, 'Desfazer');
  const tabs = h('div', { class: 'tabs sk-tabs', role: 'tablist', 'aria-label': 'Partes do bonequinho' }, d.slots.map((s) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(s === slot), onclick: () => { slot = s; paintTabs(); paintGrid(); } }, SLOT[s])));
  const dirty = () => d.slots.some((s) => trying[s] !== d.avatar[s]);
  function paintTabs() { [...tabs.children].forEach((b, i) => b.setAttribute('aria-selected', String(d.slots[i] === slot))); }
  function paintStage() {
    stage.innerHTML = dollSVG(trying, { cls: 'big', label: 'Prévia do seu bonequinho' });
    const locked = d.slots.map((s) => d.items.find((i) => i.id === trying[s])).filter((i) => i && !i.usable);
    save.disabled = !dirty() || locked.length > 0; reset.hidden = !dirty();
    save.textContent = locked.length ? 'Compre ' + locked.map((i) => i.nome).join(' e ') + ' para usar' : dirty() ? 'Usar este visual' : 'Visual em uso';
    bal.textContent = nf.format(d.gcoins) + ' GC';
  }
  function paintGrid() {
    grid.replaceChildren(...d.items.filter((i) => i.slot === slot && (!i.off || i.owned)).map((i) => {
      const on = trying[slot] === i.id, preview = { ...trying, [slot]: i.id };
      const price = i.usable ? (on && d.avatar[slot] === i.id ? 'Em uso' : i.preco && !i.req ? 'Sua' : 'Liberada') : i.req ? i.reqLabel : nf.format(i.preco) + ' GC';
      const card = h('div', { class: 'sk-item r-' + i.raridade + (on ? ' on' : '') + (i.usable ? '' : ' locked'), role: 'listitem' },
        h('button', { class: 'sk-pick', type: 'button', 'aria-pressed': String(on), 'aria-label': 'Provar ' + i.nome, onclick: () => { trying[slot] = i.id; paintStage(); paintGrid(); } }, h('span', { class: 'sk-mini', html: dollSVG(preview, { label: i.nome }) })),
        h('div', { class: 'sk-meta' }, h('b', null, i.nome), h('small', null, RAR[i.raridade] + ' · ' + price)),
        !i.usable && !i.req ? h('button', { class: 'btn btn-secondary btn-sm', type: 'button', disabled: d.gcoins < i.preco, onclick: async (e) => {
          const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = 'Confirmar ' + nf.format(i.preco) + ' GC'; setTimeout(() => { if (b.isConnected) { b.dataset.c = ''; b.textContent = 'Comprar'; } }, 4000); return; }
          b.disabled = true; try { const r = await api('/api/skins/' + i.id + '/buy', { method: 'POST' }); Object.assign(i, r.item); d.gcoins = r.gcoins; GZ.state.setMe({ ...GZ.state.me(), gcoins: r.gcoins }); toast(i.nome + ' é sua.'); paintStage(); paintGrid(); } catch (er) { toast(er.message); b.disabled = false; }
        } }, d.gcoins < i.preco ? 'Faltam ' + nf.format(i.preco - d.gcoins) + ' GC' : 'Comprar') : null);
      return card;
    }));
  }
  save.addEventListener('click', async () => { save.disabled = true; try { const r = await api('/api/skins/equip', { method: 'POST', body: trying }); d.avatar = r.avatar; trying = { ...r.avatar }; GZ.state.setMe({ ...GZ.state.me(), avatar: r.avatar }); toast('Visual salvo. Já aparece para todo mundo.'); paintStage(); } catch (e) { toast(e.message); paintStage(); } });
  reset.addEventListener('click', () => { trying = { ...d.avatar }; paintStage(); paintGrid(); });
  wrap.replaceChildren(head, h('div', { class: 'sk-layout' },
    h('div', { class: 'sk-left' }, stage, h('div', { class: 'sk-bal' }, h('span', null, 'Seu saldo'), bal), h('div', { class: 'row-gap' }, save, reset), h('p', { class: 'muted sk-tip' }, 'Toque num item para provar antes de comprar. Ganhe GCoins com o bônus diário em Minha conta.')),
    h('div', { class: 'sk-right' }, tabs, grid)));
  paintStage(); paintGrid();
};
});
})();
