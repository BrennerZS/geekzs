/* GeekZS: IA por conta (chave OpenRouter), modelos por plano, imagens, planos e pagamento PIX na página Conta. */
(() => {
'use strict';
const { h, api, errBox, loading, needLogin, dt } = GZ.ui;
const { toast } = GZ;
const me = () => GZ.state.me();
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const FAM = { claude: 'Claude', gpt: 'GPT', gemini: 'Gemini' }, TIER = { gratis: 'Grátis', pro: 'Pro', ultra: 'Ultra' };
const head = (t, p) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, 'GeekZS'), h('h1', null, t), p && h('p', null, p));
const connectNote = () => h('div', { class: 'gcard notice-big' }, h('h3', null, 'Conecte seu OpenRouter'), h('p', { class: 'muted' }, 'A IA e a geração de imagens usam a sua chave do OpenRouter. Conecte em Conta → IA.'), h('a', { class: 'btn btn-primary', href: '#/conta' }, 'Ir para Conta'));

function modelSelect(st, kind, id) {
  const sel = h('select', { class: 'sel', id }); const list = kind === 'image' ? st.imageModels : st.models;
  Object.keys(FAM).forEach((f) => { const ms = list.filter((m) => m.family === f); if (!ms.length) return; sel.append(h('optgroup', { label: FAM[f] }, ms.map((m) => h('option', { value: m.id, disabled: !m.allowed || m.listed === false }, `${m.label} · ${TIER[m.tier]}${!m.allowed ? ' (bloqueado no seu plano)' : m.listed === false ? ' (não encontrado no OpenRouter)' : ''}`)))); });
  const first = list.find((m) => m.allowed && m.listed !== false); if (first) sel.value = first.id; else sel.prepend(h('option', { value: '' }, 'Nenhum modelo liberado agora (veja a lista de modelos em Conta → IA)')); sel.disabled = !first; return sel;
}

/* ---------- Criar: imagens (e vídeo, com aviso honesto) ---------- */
GZ.views.criar = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Criar'), needLogin('Entre para gerar imagens com IA.')); return; }
  let st; try { st = await api('/api/ai/status'); } catch (e) { wrap.replaceChildren(head('Criar'), errBox(e)); return; } if (!alive()) return;
  if (!st.connected) { wrap.replaceChildren(head('Criar', 'Imagens com IA usando a sua conta do OpenRouter.'), connectNote()); return; }
  const sel = modelSelect(st, 'image', 'imgModel'), ta = h('textarea', { id: 'imgP', rows: '3', maxlength: '1000', placeholder: 'Ex.: um gato astronauta jogando fliperama, estilo pixel art' });
  const cnt = h('span', { class: 'mono muted', style: { fontSize: '12px' } }, '0/1000'); ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/1000'; });
  const quota = h('span', { class: 'muted mono', style: { fontSize: '12px' } }, `Hoje: ${st.imageUsedToday}/${st.imageDaily}`);
  const out = h('div', { class: 'grid2', 'aria-live': 'polite' }), msg = h('p', { class: 'muted', role: 'status' });
  const btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Gerar imagem');
  const form = h('form', { class: 'gcard vgap', novalidate: true }, h('div', { class: 'field' }, h('label', { for: 'imgModel' }, 'Modelo'), sel), h('div', { class: 'field' }, h('label', { for: 'imgP' }, 'Descreva a imagem'), ta, cnt), h('div', { class: 'row-gap', style: { alignItems: 'center' } }, btn, quota), msg);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const prompt = ta.value.trim(); if (prompt.length < 3) { msg.textContent = 'Descreva a imagem com pelo menos 3 caracteres.'; ta.focus(); return; }
    btn.disabled = true; msg.textContent = 'Gerando… pode levar até um minuto.';
    try {
      const r = await api('/api/ai/image', { method: 'POST', body: { model: sel.value, prompt } }); if (!alive()) return;
      quota.textContent = `Hoje: ${r.usedToday}/${r.daily}`; msg.textContent = r.text || '';
      r.images.forEach((src, i) => out.prepend(h('figure', { class: 'gcard', style: { margin: 0, display: 'grid', gap: '10px' } }, h('img', { src, alt: prompt, style: { width: '100%', height: 'auto', borderRadius: '8px' } }), h('figcaption', { class: 'muted', style: { fontSize: '13px' } }, prompt), h('a', { class: 'btn btn-secondary btn-sm', href: '#/biblioteca' }, 'Ver na biblioteca'), h('a', { class: 'btn btn-secondary btn-sm', href: src, download: 'geekzs-' + Date.now() + '-' + i + '.png' }, 'Baixar'))));
    } catch (err) { msg.textContent = err.message; } finally { btn.disabled = false; }
  });
  const vid = h('div', { class: 'gcard' }, h('h2', null, 'Vídeo'), h('p', { class: 'muted' }, st.video.available ? 'Disponível.' : 'Indisponível por enquanto. ' + st.video.reason));
  wrap.replaceChildren(head('Criar', 'Imagens geradas pelo seu OpenRouter. Cada imagem fica salva na sua biblioteca.'), h('div', { class: 'vgap' }, form, out, vid));
};

/* ---------- Conta: cartões de IA e de planos ---------- */
const baseConta = GZ.views.conta;
GZ.views.conta = async (el, rest, alive) => {
  await baseConta(el, rest, alive); if (!alive() || !me()) return;
  const wrap = el.firstChild, extra = h('div', { class: 'vgap' }); wrap.append(extra);
  [...wrap.querySelectorAll('h2')].filter((x) => x.textContent === 'Plano').forEach((x) => x.parentElement.remove()); // substituído pelo cartão Planos abaixo
  const aiBox = h('div', { class: 'gcard vgap' }), planBox = h('div', { class: 'gcard vgap' }), lookBox = h('div', { class: 'gcard vgap' }); extra.append(aiBox, planBox, lookBox);
  function drawLook() {
    const T = window.GZTheme; if (!T) return; const cur = T.mode();
    const col = { auto: 'conic-gradient(#ff6a00,#ffb700,#ff6a00)', 24: '#ff6a00', 42: '#ffb700', 140: '#19d36b', 175: '#00b8a9' };
    lookBox.replaceChildren(h('h2', null, 'Aparência'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'A cor do site muda sozinha, devagar. Se preferir, fixe uma. A escolha fica só neste navegador.'), h('div', { class: 'hue-row', role: 'group', 'aria-label': 'Cor do site' }, T.PRESETS.map(([v, n]) => h('button', { class: 'hue-chip', type: 'button', style: { '--c': col[v] }, 'aria-pressed': String(cur === v), onclick: () => { T.setMode(v); drawLook(); } }, h('i', null), n))));
  }
  async function drawAi() {
    let st; try { st = await api('/api/ai/status'); } catch (e) { aiBox.replaceChildren(h('h2', null, 'IA'), errBox(e)); return; }
    const key = h('input', { type: 'password', id: 'orKey', autocomplete: 'off', spellcheck: 'false', placeholder: 'sk-or-v1-…' }), msg = h('p', { class: 'muted', role: 'status' });
    const go = h('button', { class: 'btn btn-secondary', type: 'submit' }, st.connected ? 'Trocar pela chave colada' : 'Salvar chave colada');
    const oa = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => GZ.ui.connectOpenRouter((t) => { msg.textContent = t; }) }, st.connected ? 'Reconectar com OpenRouter' : 'Conectar com OpenRouter');
    const f = h('form', { class: 'vgap', novalidate: true }, h('div', { class: 'row-gap' }, oa, h('small', { class: 'muted' }, 'Um clique: o OpenRouter pede sua permissão e o site recebe a chave sem você copiar nada.')), h('div', { class: 'field' }, h('label', { for: 'orKey' }, st.connected ? 'Nova chave do OpenRouter' : 'Chave do OpenRouter'), key, h('small', null, 'Crie em openrouter.ai/keys. O servidor guarda cifrada e nunca a mostra de volta.')), h('div', { class: 'row-gap' }, go, st.connected && h('button', { class: 'btn btn-danger', type: 'button', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = 'Confirmar remoção'; return; } try { await api('/api/ai/key', { method: 'DELETE' }); me().aiConnected = false; toast('Chave removida.'); drawAi(); } catch (er) { msg.textContent = er.message; } } }, 'Remover chave')), msg);
    f.addEventListener('submit', async (e) => { e.preventDefault(); go.disabled = true; msg.textContent = 'Conferindo com o OpenRouter…'; try { const r = await api('/api/ai/key', { method: 'POST', body: { key: key.value.trim() } }); me().aiConnected = true; toast(r.warning || 'OpenRouter conectado.'); GZ.ui.loadMe && GZ.ui.loadMe(); drawAi(); } catch (er) { msg.textContent = er.message; go.disabled = false; } });
    const fam = Object.keys(FAM).map((k) => h('div', { class: 'move', style: { gridTemplateColumns: '1fr', gap: '6px' } }, h('b', null, FAM[k]), h('div', { class: 'row-gap', style: { gap: '6px', flexWrap: 'wrap' } }, st.models.filter((m) => m.family === k).map((m) => h('span', { class: m.allowed ? 'badge pk' : 'badge', title: m.allowed ? 'Liberado' : 'Precisa do plano ' + TIER[m.tier] }, m.label + (m.allowed ? '' : ' · ' + TIER[m.tier]))))));
    const act = st.providers.find((x) => x.id === st.provider);
    const setProv = async (id) => { try { await api('/api/ai/provider', { method: 'POST', body: { provider: id } }); toast('Pronto, o chat usa ' + st.providers.find((x) => x.id === id).name + '.'); drawAi(); } catch (er) { toast(er.message); } };
    const provBar = h('div', { class: 'vgap' }, h('h3', null, 'Quem responde o chat'), h('div', { class: 'row-gap', role: 'group', 'aria-label': 'Provedor do chat' }, st.providers.map((x) => h('button', { type: 'button', class: 'btn btn-sm ' + (x.id === st.provider ? 'btn-primary' : 'btn-secondary'), 'aria-pressed': String(x.id === st.provider), disabled: !x.connected && x.id !== st.provider, title: x.connected ? 'Usar ' + x.name : 'Conecte ' + x.name + ' primeiro', onclick: () => x.id !== st.provider && setProv(x.id) }, x.name + (x.connected ? '' : ' (não conectado)')))), st.provider !== 'openrouter' ? h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Com roteador próprio o modelo é o que você informou. A lista de modelos por plano vale só para o OpenRouter, e imagens continuam pelo OpenRouter.') : null);
    const routerCard = (x) => {
      const msg2 = h('p', { class: 'muted', role: 'status' });
      const base = h('input', { id: 'rt-base-' + x.id, type: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: x.defaultBase || 'https://seu-roteador.exemplo.com/v1', value: x.connected ? '' : '' });
      const rkey = h('input', { id: 'rt-key-' + x.id, type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: x.keyOptional ? 'Opcional' : 'Chave do ' + x.name });
      const mod = h('input', { id: 'rt-mod-' + x.id, autocomplete: 'off', spellcheck: 'false', placeholder: x.modelHint, value: x.model || '' });
      const go2 = h('button', { class: 'btn btn-primary', type: 'submit' }, (x.connected ? 'Reconectar ' : 'Conectar ') + x.name);
      const fm = h('form', { class: 'vgap', novalidate: true },
        h('div', { class: 'field' }, h('label', { for: base.id }, 'Endereço (URL base)'), base, h('small', null, x.id === '9router' ? 'O 9router costuma rodar em http://localhost:20128/v1, na máquina de quem o instalou. O servidor do GeekZS só alcança esse endereço se roda na mesma máquina e o dono liga ALLOW_PRIVATE_PROVIDERS. Se o 9router está exposto na internet, use o endereço https dele.' : 'Use o endereço https da API compatível com OpenAI que o ModelRouter te deu.')),
        h('div', { class: 'field' }, h('label', { for: rkey.id }, 'Chave'), rkey, h('small', null, 'Guardada cifrada, nunca mostrada de volta.')),
        h('div', { class: 'field' }, h('label', { for: mod.id }, 'Modelo'), mod),
        h('div', { class: 'row-gap' }, go2, x.connected && x.id !== st.provider ? h('button', { class: 'btn btn-secondary', type: 'button', onclick: () => setProv(x.id) }, 'Usar este') : null, x.connected ? h('button', { class: 'btn btn-danger', type: 'button', onclick: async (e) => { const b = e.currentTarget; if (b.dataset.c !== '1') { b.dataset.c = '1'; b.textContent = 'Confirmar remoção'; return; } try { await api('/api/ai/router/' + x.id, { method: 'DELETE' }); toast(x.name + ' removido.'); drawAi(); } catch (er) { msg2.textContent = er.message; } } }, 'Remover') : null), msg2);
      fm.addEventListener('submit', async (e) => { e.preventDefault(); go2.disabled = true; msg2.textContent = 'Conferindo com ' + x.name + '…'; try { const r = await api('/api/ai/router', { method: 'POST', body: { provider: x.id, base: base.value.trim() || x.defaultBase, key: rkey.value.trim(), model: mod.value.trim() } }); toast(r.warning || x.name + ' conectado.'); drawAi(); } catch (er) { msg2.textContent = er.message; go2.disabled = false; } });
      return h('details', { class: 'gcard', open: x.connected ? null : undefined }, h('summary', { style: { cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center', gap: '10px' } }, h('b', null, x.name), x.connected ? h('span', { class: 'badge pk' }, 'conectado · ' + x.host) : h('span', { class: 'muted' }, 'não conectado')), fm);
    };
    const head = st.provider === 'openrouter'
      ? h('p', { class: st.connected ? '' : 'muted' }, st.connected ? ['OpenRouter conectado · chave …' + st.last4 + (st.validated ? '' : ' (não validada)'), ' · plano ', h('b', null, TIER[st.plan] || 'Dono')] : 'Sem provedor conectado: o chat fica bloqueado. Conecte o OpenRouter abaixo, ou um roteador próprio.')
      : h('p', null, [(act ? act.name : 'Roteador') + ' ativo · modelo ', h('b', null, st.models[0] ? st.models[0].label : ''), ' · plano ', h('b', null, TIER[st.plan] || 'Dono')]);
    aiBox.replaceChildren(h('h2', null, 'IA e provedores'), head, provBar, h('h3', null, 'OpenRouter'), f, h('h3', null, 'Roteadores próprios'), ...st.providers.filter((x) => x.id !== 'openrouter').map(routerCard), h('h3', null, 'Modelos do OpenRouter no seu plano'), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Os modelos com plano acima do seu ficam sem destaque e bloqueados.'), ...fam);
  }
  async function drawPlans() {
    let r; try { r = await api('/api/plans'); } catch (e) { planBox.replaceChildren(h('h2', null, 'Planos'), errBox(e)); return; }
    const u = me(); const pend = r.mine.find((p) => p.status === 'pendente');
    const items = r.plans.map((p) => h('div', { class: 'move', style: { gridTemplateColumns: '1fr auto', alignItems: 'center', gap: '12px' } }, h('div', null, h('b', null, p.nome), h('div', { class: 'muted', style: { fontSize: '13px' } }, brl(p.priceCents) + (p.firstMonth ? ' no primeiro mês, depois ' + brl(p.mensalCents) + '/mês' : '/mês'))),
      u.role === 'owner' ? h('span', { class: 'badge pk' }, 'plano owner') : r.pix.available && !pend ? h('button', { class: 'btn btn-primary btn-sm', onclick: async (e) => { e.currentTarget.disabled = true; try { await api('/api/payments', { method: 'POST', body: { plan: p.id } }); drawPlans(); } catch (er) { toast(er.message); e.currentTarget.disabled = false; } } }, 'Assinar ' + p.nome) : null));
    const pendBox = pend && h('div', { class: 'gcard', style: { borderColor: 'var(--warn)' }, role: 'status' }, h('b', null, `Pagamento de ${brl(pend.cents)} (${pend.plan}) aguardando confirmação`), h('p', { class: 'muted', style: { fontSize: '14px' } }, 'Faça o PIX abaixo. Quando o dono confirmar que recebeu, seu plano muda sozinho.'), h('div', { class: 'row-gap', style: { alignItems: 'center' } }, h('code', { class: 'mono' }, r.pix.key || ''), r.pix.key && h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(r.pix.key); toast('Chave PIX copiada.'); } catch (e) { toast('Copie a chave manualmente.'); } } }, 'Copiar chave')), r.pix.name && h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Favorecido: ' + r.pix.name), h('button', { class: 'btn btn-secondary btn-sm', onclick: async () => { try { await api('/api/payments/' + pend.id + '/cancel', { method: 'POST', body: {} }); drawPlans(); } catch (er) { toast(er.message); } } }, 'Cancelar pedido'));
    planBox.replaceChildren(...[h('h2', null, 'Planos'), h('p', null, 'Plano atual: ', h('b', null, u.role === 'owner' ? 'Owner' : TIER[u.plan] || 'Grátis'), u.planUntil && u.role !== 'owner' ? h('span', { class: 'muted' }, ' · vale até ' + dt(u.planUntil)) : null),
      !r.pix.available && u.role !== 'owner' ? h('p', { class: 'muted', role: 'status' }, 'Pagamento ainda não disponível: o dono não cadastrou a chave PIX.') : null, ...items, pendBox,
      r.mine.length ? h('div', { class: 'vgap' }, h('h3', null, 'Seus pagamentos'), r.mine.map((p) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '14px' } }, h('span', null, `${p.plan} · ${brl(p.cents)}`), h('span', { class: 'muted' }, p.status)))) : null].filter(Boolean));
  }
  drawAi(); drawPlans(); drawLook();
};

/* ---------- Buscar: web e negócios locais (Brave Search) ---------- */
GZ.views.buscar = async (el, rest, alive) => {
  const wrap = el.firstChild;
  if (!me()) { wrap.replaceChildren(head('Buscar'), needLogin('Entre para pesquisar na web e em negócios locais.')); return; }
  let st; try { st = await api('/api/search/status'); } catch (e) { wrap.replaceChildren(head('Buscar'), errBox(e)); return; } if (!alive()) return;
  const q = h('input', { class: 'inp', type: 'search', id: 'sq2', placeholder: 'Ex.: pizzaria aberta agora', maxlength: '200', autocomplete: 'off', 'aria-label': 'O que buscar' });
  const city = h('input', { class: 'inp', id: 'sc', placeholder: 'Cidade (opcional)', maxlength: '60', autocomplete: 'address-level2', 'aria-label': 'Cidade para negócios locais' });
  const loc = h('input', { type: 'checkbox', id: 'sl', checked: true }); let geo = null;
  const geoBtn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { if (!navigator.geolocation) { toast('Seu navegador não oferece localização.'); return; } navigator.geolocation.getCurrentPosition((p) => { geo = { lat: p.coords.latitude, lon: p.coords.longitude }; geoBtn.textContent = 'Localização usada'; }, () => toast('Permissão de localização negada.'), { timeout: 8000 }); } }, 'Usar minha localização');
  const out = h('div', { class: 'vgap', 'aria-live': 'polite' }), msg = h('p', { class: 'muted', role: 'status' }, st.available ? `Hoje: ${st.usedToday}/${st.dailyLimit} buscas` : st.reason);
  const go = h('button', { class: 'btn btn-primary', type: 'submit', disabled: !st.available }, 'Buscar');
  const form = h('form', { class: 'gcard vgap', novalidate: true }, h('div', { class: 'field' }, h('label', { for: 'sq2' }, 'Buscar'), q), h('div', { class: 'field' }, h('label', { for: 'sc' }, 'Perto de'), city), h('label', { class: 'row-gap', style: { alignItems: 'center', gap: '8px' }, for: 'sl' }, loc, 'Incluir negócios locais (usa 2 buscas da cota)'), h('div', { class: 'row-gap', style: { alignItems: 'center' } }, go, geoBtn), msg);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (q.value.trim().length < 2) { msg.textContent = 'Digite pelo menos 2 caracteres.'; q.focus(); return; }
    go.disabled = true; msg.textContent = 'Buscando…';
    try {
      const u = '/api/search?q=' + encodeURIComponent(q.value.trim()) + (loc.checked ? '&local=1' : '') + (city.value.trim() ? '&city=' + encodeURIComponent(city.value.trim()) : '') + (geo ? '&lat=' + geo.lat + '&lon=' + geo.lon : '');
      const r = await api(u); if (!alive()) return; msg.textContent = `Hoje: ${r.usedToday}/${r.dailyLimit} buscas · fonte: ${r.source}`;
      const place = (p) => h('article', { class: 'gcard' }, h('b', null, p.name), p.address && h('div', { class: 'muted', style: { fontSize: '14px' } }, p.address), h('div', { class: 'row-gap', style: { fontSize: '14px', gap: '12px' } }, p.rating ? h('span', null, '★ ' + p.rating + (p.reviews ? ' (' + p.reviews + ')' : '')) : null, p.price ? h('span', null, p.price) : null, p.today ? h('span', null, p.today) : null), p.phone && h('div', { style: { fontSize: '14px' } }, 'Tel.: ', h('a', { href: 'tel:' + p.phone.replace(/[^\d+]/g, '') }, p.phone)), p.site && h('a', { href: p.site, target: '_blank', rel: 'noopener noreferrer', style: { fontSize: '14px' } }, 'Site do negócio'));
      const web = (x) => h('article', { class: 'gcard' }, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, h('b', null, x.title || x.host)), h('div', { class: 'muted mono', style: { fontSize: '12px' } }, x.host), x.description && h('p', { style: { fontSize: '14px' } }, x.description));
      out.replaceChildren(...[r.places.length ? h('h3', null, 'Negócios locais') : null, ...r.places.map(place), r.web.length ? h('h3', null, 'Na web') : null, ...r.web.map(web), !r.places.length && !r.web.length ? h('div', { class: 'empty' }, 'Nada encontrado para essa busca.') : null].filter(Boolean));
    } catch (err) { msg.textContent = err.message; } finally { go.disabled = !st.available; }
  });
  wrap.replaceChildren(head('Buscar', 'Pesquisa na web e em negócios locais pelo Brave Search, dentro do limite da cota. Sem resultados de enfeite.'), h('div', { class: 'vgap' }, form, out));
};
})();
