/* GeekZS: paleta de comandos (Ctrl/Cmd+K). Navega pelas páginas e muda a cor do site. Só lista o que existe para a conta atual. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const me = () => (window.GZ && GZ.state ? GZ.state.me() : null);
const dlg = document.createElement('dialog'); dlg.id = 'cmdk'; dlg.setAttribute('aria-label', 'Paleta de comandos');
dlg.innerHTML = '<input type="text" id="cmdq" role="combobox" aria-expanded="true" aria-controls="cmdl" aria-autocomplete="list" placeholder="Digite um comando ou página" autocomplete="off" spellcheck="false"><ul id="cmdl" role="listbox"></ul><div class="hint"><span>↑ ↓ escolhem · Enter abre · Esc fecha</span><span id="cmdn"></span></div>';
document.body.appendChild(dlg);
const q = $('#cmdq', dlg), ul = $('#cmdl', dlg); let items = [], sel = 0;
const go = (h) => () => { location.hash = h; };
function commands() {
  const m = me(); const c = [];
  const pages = [['Arena', '#/arena'], ['Wiki', '#/wiki'], ['Ranking', '#/ranking'], ['Chat com a IA', '#/chat'], ['Biblioteca', '#/biblioteca'], ['Sala ao vivo', '#/ao-vivo'], ['Mensagens privadas', '#/mensagens'], ['Amigos', '#/amigos'], ['Servidores', '#/servidores'], ['Sugestões', '#/sugestoes'], ['Sobre a OBJECTIVE', '#/sobre'], ['Modo apresentação', '#/apresentacao'], ['Downloads', '#/downloads'], ['Buscar na web', '#/buscar'], ['Criar imagens', '#/criar'], ['Comunidade', '#/comunidade'], ['Novidades', '#/novidades'], ['Suporte', '#/suporte'], ['Início', '#/']];
  pages.forEach(([t, h]) => c.push({ t, k: 'Ir para', run: go(h) }));
  if (m) c.push({ t: 'Minha conta, carteira e planos', k: 'Ir para', run: go('#/conta') });
  if (m && GZ.state.isAdmin()) c.push({ t: GZ.state.isOwner() ? 'Painel do dono' : 'Painel', k: 'Ir para', run: go('#/admin') });
  if (window.GZTheme) GZTheme.PRESETS.forEach(([v, n]) => c.push({ t: 'Cor: ' + n, k: GZTheme.mode() === v ? 'Ativa' : 'Aparência', run: () => { GZTheme.setMode(v); GZ.toast('Cor: ' + n + '.'); } }));
  if (m) c.push({ t: 'Sair da conta', k: 'Conta', run: () => GZ.ui.logout() });
  return c;
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function draw() {
  const f = norm(q.value.trim()); const words = f.split(/\s+/).filter(Boolean); items = commands().filter((x) => { const hay = norm(x.t + ' ' + x.k); return words.every((w) => hay.includes(w)); }); sel = Math.min(sel, Math.max(0, items.length - 1));
  ul.replaceChildren(...items.map((x, i) => { const li = document.createElement('li'); li.id = 'cmd' + i; li.role = 'option'; li.setAttribute('aria-selected', String(i === sel)); const a = document.createElement('span'); a.textContent = x.t; const b = document.createElement('small'); b.textContent = x.k; li.append(a, b); li.addEventListener('click', () => pick(i)); return li; }));
  if (!items.length) { const li = document.createElement('li'); li.textContent = 'Nenhum comando encontrado.'; ul.appendChild(li); }
  q.setAttribute('aria-activedescendant', items.length ? 'cmd' + sel : ''); $('#cmdn', dlg).textContent = items.length + ' resultados';
  const cur = $('#cmd' + sel, dlg); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function pick(i) { const x = items[i]; if (!x) return; dlg.close(); x.run(); }
function open() { if (document.body.classList.contains('locked')) return; q.value = ''; sel = 0; draw(); if (!dlg.open) dlg.showModal(); q.focus(); }
q.addEventListener('input', () => { sel = 0; draw(); });
q.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); } else if (e.key === 'Enter') { e.preventDefault(); pick(sel); } });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); } });
const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cmdk-btn'; btn.setAttribute('aria-label', 'Abrir paleta de comandos'); btn.innerHTML = '<span class="ni cmdk-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#ni-buscar"/></svg></span><span class="cmdk-t">Comandos</span> <kbd>Ctrl K</kbd>'; btn.addEventListener('click', open);
const place = () => { const inn = $('.nav-in'); if (inn && !btn.isConnected) { const act = $('.nav-actions', inn); inn.insertBefore(btn, act || null); } };
place(); new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
})();
