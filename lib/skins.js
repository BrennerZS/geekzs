'use strict';
/* Bonequinho de cada conta e as skins dele. Cada skin ocupa um encaixe (corpo, olhos, cabeça, roupa, aura).
   Itens de preço 0 são de todos. O resto se compra com GCoins, e alguns pedem plano, cargo ou vitória em eleição.
   O desenho fica no navegador (views-skins.js); aqui ficam preço, posse e regras. */
const SLOTS = ['corpo', 'olhos', 'cabeca', 'roupa', 'aura'];
const CATALOG = [
  // corpo
  { id: 'corpo-rosa', slot: 'corpo', nome: 'Chiclete', preco: 0, raridade: 'comum', cor: '#FF5FA2' },
  { id: 'corpo-menta', slot: 'corpo', nome: 'Menta', preco: 0, raridade: 'comum', cor: '#38D6A0' },
  { id: 'corpo-areia', slot: 'corpo', nome: 'Areia', preco: 0, raridade: 'comum', cor: '#E8B96A' },
  { id: 'corpo-ceu', slot: 'corpo', nome: 'Céu de fliperama', preco: 150, raridade: 'comum', cor: '#4BB4FF' },
  { id: 'corpo-uva', slot: 'corpo', nome: 'Uva', preco: 150, raridade: 'comum', cor: '#9B7BFF' },
  { id: 'corpo-lava', slot: 'corpo', nome: 'Lava', preco: 350, raridade: 'rara', cor: '#FF5A1F' },
  { id: 'corpo-noite', slot: 'corpo', nome: 'Meia-noite', preco: 700, raridade: 'epica', cor: '#2B3A67' },
  { id: 'corpo-ouro', slot: 'corpo', nome: 'Ouro Ultra', preco: 0, raridade: 'lendaria', cor: '#FFC83D', req: 'ultra' },
  { id: 'corpo-holo', slot: 'corpo', nome: 'Holográfico', preco: 0, raridade: 'lendaria', cor: '#8EF6FF', req: 'eleito' },
  // olhos
  { id: 'olhos-padrao', slot: 'olhos', nome: 'Atento', preco: 0, raridade: 'comum' },
  { id: 'olhos-feliz', slot: 'olhos', nome: 'Feliz', preco: 0, raridade: 'comum' },
  { id: 'olhos-sono', slot: 'olhos', nome: 'Sonolento', preco: 80, raridade: 'comum' },
  { id: 'olhos-estrela', slot: 'olhos', nome: 'Estrelinhas', preco: 250, raridade: 'rara' },
  { id: 'olhos-visor', slot: 'olhos', nome: 'Visor', preco: 400, raridade: 'epica' },
  // cabeça
  { id: 'cabeca-nada', slot: 'cabeca', nome: 'Nada', preco: 0, raridade: 'comum' },
  { id: 'cabeca-bone', slot: 'cabeca', nome: 'Boné', preco: 120, raridade: 'comum' },
  { id: 'cabeca-gorro', slot: 'cabeca', nome: 'Gorro', preco: 120, raridade: 'comum' },
  { id: 'cabeca-fone', slot: 'cabeca', nome: 'Fone gamer', preco: 300, raridade: 'rara' },
  { id: 'cabeca-chifres', slot: 'cabeca', nome: 'Chifrinhos', preco: 450, raridade: 'epica' },
  { id: 'cabeca-aureola', slot: 'cabeca', nome: 'Auréola', preco: 0, raridade: 'epica', req: 'pro' },
  { id: 'cabeca-coroa', slot: 'cabeca', nome: 'Coroa da equipe', preco: 0, raridade: 'lendaria', req: 'staff' },
  // roupa
  { id: 'roupa-nada', slot: 'roupa', nome: 'Sem roupa extra', preco: 0, raridade: 'comum' },
  { id: 'roupa-camiseta', slot: 'roupa', nome: 'Camiseta GeekZS', preco: 0, raridade: 'comum' },
  { id: 'roupa-moletom', slot: 'roupa', nome: 'Moletom', preco: 200, raridade: 'comum' },
  { id: 'roupa-jaqueta', slot: 'roupa', nome: 'Jaqueta de couro', preco: 380, raridade: 'rara' },
  { id: 'roupa-kimono', slot: 'roupa', nome: 'Kimono', preco: 500, raridade: 'epica' },
  { id: 'roupa-capa', slot: 'roupa', nome: 'Capa de herói', preco: 900, raridade: 'lendaria' },
  // aura
  { id: 'aura-nada', slot: 'aura', nome: 'Sem aura', preco: 0, raridade: 'comum' },
  { id: 'aura-brasa', slot: 'aura', nome: 'Brasa', preco: 300, raridade: 'rara' },
  { id: 'aura-gelo', slot: 'aura', nome: 'Gelo', preco: 300, raridade: 'rara' },
  { id: 'aura-estrelas', slot: 'aura', nome: 'Estrelas', preco: 650, raridade: 'epica' },
  { id: 'aura-objective', slot: 'aura', nome: 'Anel OBJECTIVE', preco: 0, raridade: 'lendaria', req: 'ultra' },
];
const DEFAULT = { corpo: 'corpo-rosa', olhos: 'olhos-padrao', cabeca: 'cabeca-nada', roupa: 'roupa-camiseta', aura: 'aura-nada' };
const REQ_LABEL = { pro: 'Plano Pro ou Ultra', ultra: 'Plano Ultra', staff: 'Equipe do GeekZS', eleito: 'Quem venceu uma eleição' };

function makeSkins({ db, store, HttpError, limit, audit, need, perm, ledger }) {
  db.meta.skins = db.meta.skins || { prices: {}, off: [] };
  const item = (id) => CATALOG.find((x) => x.id === id);
  const price = (it) => (it.id in db.meta.skins.prices ? db.meta.skins.prices[it.id] : it.preco);
  const meets = (u, req) => {
    if (!req) return true;
    const plan = u.role === 'owner' ? 'owner' : u.plan || 'gratis';
    if (req === 'pro') return ['pro', 'ultra', 'owner'].includes(plan);
    if (req === 'ultra') return ['ultra', 'owner'].includes(plan);
    if (req === 'staff') return ['mod', 'admin', 'vice', 'owner'].includes(u.role);
    if (req === 'eleito') return Array.isArray(u.badges) && u.badges.includes('eleito');
    return false;
  };
  /* item é usável se for grátis sem requisito, comprado, ou de requisito cumprido (plano, cargo, eleição) */
  const usable = (u, it) => !!it && meets(u, it.req) && (price(it) === 0 || (u.skins || []).includes(it.id));
  function avatarOf(u) {
    const a = { ...DEFAULT, ...(u.avatar || {}) };
    for (const s of SLOTS) if (!usable(u, item(a[s])) || item(a[s]).slot !== s) a[s] = DEFAULT[s];
    return a;
  }
  const out = (u, it) => ({ ...it, preco: price(it), off: db.meta.skins.off.includes(it.id), owned: (u.skins || []).includes(it.id) || (price(it) === 0 && !it.req), usable: usable(u, it), reqLabel: it.req ? REQ_LABEL[it.req] : '' });

  function install(add) {
    add('GET', '/api/skins', ({ user }) => { need(user); return { slots: SLOTS, items: CATALOG.map((it) => out(user, it)), avatar: avatarOf(user), gcoins: user.gcoins }; });
    add('POST', '/api/skins/:id/buy', ({ user, params }) => {
      need(user); limit('skinbuy:' + user.id, 20, 60e3);
      const it = item(params.id); if (!it) throw new HttpError(404, 'Skin inexistente.');
      if (db.meta.skins.off.includes(it.id)) throw new HttpError(409, 'Esta skin saiu da loja.');
      if (!meets(user, it.req)) throw new HttpError(403, 'Esta skin é para: ' + REQ_LABEL[it.req] + '.');
      const p = price(it); user.skins = user.skins || [];
      if (p === 0 || user.skins.includes(it.id)) throw new HttpError(409, 'Você já tem esta skin.');
      if (user.gcoins < p) throw new HttpError(400, `Saldo insuficiente: faltam ${p - user.gcoins} GC.`);
      ledger(user, -p, 'Skin: ' + it.nome); user.skins.push(it.id); store.save();
      return { item: out(user, it), gcoins: user.gcoins };
    });
    add('POST', '/api/skins/equip', ({ user, body }) => {
      need(user); limit('skinequip:' + user.id, 60, 60e3);
      const next = avatarOf(user);
      for (const s of SLOTS) if (typeof body[s] === 'string') {
        const it = item(body[s]); if (!it || it.slot !== s) throw new HttpError(400, 'Skin inválida para ' + s + '.');
        if (!usable(user, it)) throw new HttpError(403, 'Você ainda não tem ' + it.nome + '.');
        next[s] = it.id;
      }
      user.avatar = next; store.save(); return { avatar: next };
    });
    add('POST', '/api/admin/skins/:id', ({ user, params, body }) => {
      perm(user, 'skins.manage'); const it = item(params.id); if (!it) throw new HttpError(404, 'Skin inexistente.');
      if (body.preco != null) { const p = Math.trunc(Number(body.preco)); if (!(p >= 0 && p <= 100000)) throw new HttpError(400, 'Preço inválido.'); if (p === 0 && !it.req && it.preco > 0) throw new HttpError(400, 'Para liberar de graça, use um preço de 1 GC ou mais; preço 0 é só para os itens básicos.'); db.meta.skins.prices[it.id] = p; }
      if (typeof body.off === 'boolean') { db.meta.skins.off = db.meta.skins.off.filter((x) => x !== it.id); if (body.off) db.meta.skins.off.push(it.id); }
      audit(user, 'skin.editar', it.nome, `preço ${price(it)} GC${db.meta.skins.off.includes(it.id) ? ', fora da loja' : ''}`); store.save();
      return { item: out(user, it) };
    });
  }
  return { install, avatarOf, CATALOG, DEFAULT };
}
module.exports = { makeSkins, CATALOG };
