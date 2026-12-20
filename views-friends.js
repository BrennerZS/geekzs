/* GeekZS: amizades. Lista com quem está online, pedidos recebidos e enviados, adicionar por nome. */
(() => {
'use strict';
const wait = (f) => { if (window.GZ && GZ.ui && GZ.dollEl) f(); else addEventListener('load', f); };
wait(() => {
const { h, api, ago, errBox, needLogin } = GZ.ui; const { toast } = GZ;
const ha = (ts) => { const a = GZ.ui.ago(ts); return a === 'agora' ? 'agora' : 'há ' + a; };

const ROLE = { owner: 'Dono', vice: 'Vice', admin: 'Admin', mod: 'Mod' };
GZ.roleTag = (r) => (ROLE[r] ? h('span', { class: 'rtag r-' + r }, ROLE[r]) : null);

GZ.views.amigos = async (el, rest, alive) => {
  const wrap = el.firstChild;
  const head = h('div', { class: 'vhead' }, h('h1', null, 'Amigos'), h('p', null, 'Quem você adiciona aparece aqui, com quem está online primeiro. Amigos podem te mandar mensagem mesmo se você fechar o privado para o resto.'));
  if (!GZ.state.me()) { wrap.replaceChildren(head, needLogin('Entre para ver e adicionar amigos.')); return; }
  let st; try { st = await api('/api/friends'); } catch (e) { wrap.replaceChildren(head, errBox(e)); return; } if (!alive()) return;
  const listEl = h('div', { class: 'fr-list', role: 'list' }), reqEl = h('div', { class: 'vgap' }), q = h('input', { class: 'inp', id: 'frq', autocomplete: 'off', placeholder: 'Nome da conta', maxlength: '24' }), note = h('p', { class: 'muted', role: 'status' });
  const sugg = h('div', { class: 'fr-sugg' });
  const filter = h('input', { class: 'inp', type: 'search', placeholder: 'Filtrar amigos', 'aria-label': 'Filtrar amigos' });
  const act = (id, a, msg) => async () => { try { st = await api('/api/friends/' + id + '/' + a, { method: 'POST' }); if (msg) toast(msg); draw(); } catch (e) { toast(e.message); } };
  const dm = (u) => async () => { try { const r = await api('/api/dm/start', { method: 'POST', body: { userId: u.id } }); location.hash = '#/mensagens/' + r.chat.id; } catch (e) { toast(e.message); } };
  const person = (u, sub, ...btns) => h('div', { class: 'fr-row', role: 'listitem' }, h('span', { class: 'fr-av' + (u.online ? ' on' : '') }, GZ.dollEl(u.avatar, 48)), h('div', { class: 'fr-who' }, h('b', null, u.name, ' ', GZ.roleTag(u.role)), h('small', null, sub)), h('div', { class: 'fr-btns' }, ...btns));
  function draw() {
    const f = filter.value.trim().toLowerCase(); const fr = st.friends.filter((x) => !f || x.user.name.toLowerCase().includes(f));
    const on = st.friends.filter((x) => x.user.online).length;
    listEl.replaceChildren(
      h('div', { class: 'row-between' }, h('h2', { class: 'fr-h' }, st.friends.length ? `${st.friends.length} amigo${st.friends.length > 1 ? 's' : ''}` : 'Nenhum amigo ainda', on ? h('span', { class: 'fr-on' }, on + ' online') : null), st.friends.length > 6 ? filter : null),
      ...(fr.length ? fr.map((x) => person(x.user, x.user.online ? 'Online agora' : (ago(x.since) === 'agora' ? 'Amigos desde agora' : 'Amigos ' + ha(x.since)), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: dm(x.user) }, 'Mensagem'), confirmBtn('Desfazer', 'Confirmar', act(x.id, 'desfazer', 'Amizade desfeita.'))))
        : [h('div', { class: 'empty' }, st.friends.length ? 'Ninguém com esse nome.' : 'Adicione alguém pelo nome da conta, ao lado. Também dá para chamar pela sala ao vivo ou por um servidor.')]));
    reqEl.replaceChildren(
      st.incoming.length ? h('div', { class: 'gcard' }, h('h3', null, 'Pedidos para você'), ...st.incoming.map((x) => person(x.user, ha(x.ts), h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: act(x.id, 'aceitar', 'Agora vocês são amigos.') }, 'Aceitar'), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(x.id, 'recusar') }, 'Recusar')))) : null,
      st.outgoing.length ? h('div', { class: 'gcard' }, h('h3', null, 'Esperando resposta'), ...st.outgoing.map((x) => person(x.user, 'enviado ' + ha(x.ts), h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: act(x.id, 'cancelar') }, 'Cancelar')))) : null);
    GZ.setBadge && GZ.setBadge('amigos', st.incoming.length);
  }
  const confirmBtn = (label, c, fn) => h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = c; setTimeout(() => { if (b.isConnected) { b.dataset.c = ''; b.textContent = label; } }, 4000); return; } fn(); } }, label);
  let tm; q.addEventListener('input', () => { clearTimeout(tm); const v = q.value.trim(); if (v.length < 2) { sugg.replaceChildren(); return; } tm = setTimeout(async () => { try { const r = await api('/api/users/search?q=' + encodeURIComponent(v)); sugg.replaceChildren(...r.users.slice(0, 5).map((u) => h('button', { type: 'button', class: 'chip', onclick: () => { q.value = u.name; sugg.replaceChildren(); } }, u.name))); } catch (e) { /* sem sugestão */ } }, 250); });
  const form = h('form', { class: 'gcard', novalidate: true, onsubmit: async (e) => { e.preventDefault(); const v = q.value.trim(); if (v.length < 3) { note.textContent = 'Digite o nome da conta (3 letras ou mais).'; q.focus(); return; } try { const r = await api('/api/friends/request', { method: 'POST', body: { name: v } }); st = r; note.textContent = r.note || ''; q.value = ''; sugg.replaceChildren(); draw(); } catch (er) { note.textContent = er.message; } } },
    h('h3', null, 'Adicionar amigo'), h('div', { class: 'field' }, h('label', { for: 'frq' }, 'Nome da conta'), q), sugg, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar pedido'), note);
  const me = GZ.state.me();
  const priv = h('label', { class: 'fr-priv' }, h('input', { type: 'checkbox', checked: !!me.dmFriendsOnly, onchange: async (e) => { try { const r = await api('/api/me/settings', { method: 'POST', body: { dmFriendsOnly: e.target.checked } }); GZ.state.setMe(r.user); toast(e.target.checked ? 'Só amigos podem começar conversa privada com você.' : 'Qualquer conta pode te mandar mensagem.'); } catch (er) { toast(er.message); e.target.checked = !e.target.checked; } } }), h('span', null, 'Só amigos podem me mandar mensagem privada'));
  wrap.replaceChildren(head, h('div', { class: 'fr-layout' }, listEl, h('aside', { class: 'vgap' }, form, reqEl, h('div', { class: 'gcard' }, priv))));
  draw();
};
});
})();
