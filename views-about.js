/* GeekZS: Sobre a OBJECTIVE, modo apresentação para reuniões e Downloads (instalar como app e fundos de tela). */
(() => {
'use strict';
const { h, api } = GZ.ui;
const { toast } = GZ;
const OWNER = 'Brenner Zarantonelli Da Silva', VICE = 'José Rodrigues';
const head = (t, p, eb) => h('div', { class: 'vhead' }, h('span', { class: 'eyebrow' }, eb || 'GeekZS'), h('h1', null, t), p && h('p', null, p));
const stats = async () => { try { return await api('/api/site/stats'); } catch (e) { return null; } };
const nf = (n) => new Intl.NumberFormat('pt-BR').format(n);

const PILARES = [
  ['Arena', 'Batalhas por turno com 30 personagens de anime. O servidor decide o resultado: ninguém altera nada pelo navegador.'],
  ['IA com histórico', 'Chat em página própria, conversas salvas na conta, anexos de foto, áudio, vídeo, documento e zip, e biblioteca de imagens geradas.'],
  ['Comunidade ao vivo', 'Sala aberta em tempo real, mensagens privadas entre contas, denúncia e moderação pela equipe.'],
  ['Economia e planos', 'GCoins ganhos na arena, planos Pro e Ultra pagos por PIX e aprovados pelo dono.'],
];
const NOW = ['Arena com 30 personagens de anime', 'Wiki, ranking e "amar" personagem', 'Chat com IA, histórico, busca e anexos', 'Geração de imagens e biblioteca', 'Busca na web e em lugares', 'Sala ao vivo e mensagens privadas', 'Comunidade, suporte e novidades', 'Planos com PIX e painel do dono, admins e moderadores', 'Instalável como app pelo navegador'];
const SOON = ['Sistema de amizades', 'Servidores da comunidade com cargos', 'Eleições e skins para o bonequinho', 'Aplicativo nativo para celular e Windows'];

/* ---------- Sobre ---------- */
GZ.views.sobre = async (el) => {
  const wrap = el.firstChild; const s = await stats();
  const card = (t, ...c) => h('article', { class: 'gcard vgap' }, h('h3', null, t), ...c);
  wrap.replaceChildren(head('Feito pela OBJECTIVE.', 'GeekZS é a plataforma geek e gamer da OBJECTIVE: arena de anime, IA, comunidade e economia própria em um só lugar.', 'Sobre'),
    h('div', { class: 'grid2' },
      card('A empresa', h('p', null, 'A OBJECTIVE é a empresa criadora do GeekZS.'), h('dl', { class: 'dl' }, h('dt', null, 'Dono'), h('dd', null, OWNER), h('dt', null, 'Vice-dono'), h('dd', null, VICE))),
      card('Princípios', h('ul', { class: 'tick' }, ['Nada de número ou depoimento inventado: o que aparece vem do servidor.', 'Personagens são homenagem de fã, sem material oficial e sem afiliação com os detentores dos direitos.', 'Resultado de batalha, pagamento e cargo são decididos no servidor.', 'Moderação humana: regras automáticas só apoiam a equipe.'].map((t) => h('li', null, t))))),
    h('div', { class: 'grid4' }, PILARES.map(([t, p]) => h('article', { class: 'gcard vgap' }, h('h3', null, t), h('p', { class: 'muted' }, p)))),
    h('div', { class: 'grid2' },
      card('Funciona hoje', h('ul', { class: 'tick' }, NOW.map((t) => h('li', null, t)))),
      card('Planejado, ainda não pronto', h('ul', { class: 'tick soon' }, SOON.map((t) => h('li', null, t))), h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Esses itens ainda não existem no site. Nada aqui está ligado a botões que não funcionam.'))),
    card('Planos', h('div', { class: 'grid3' },
      [['Grátis', 'R$ 0', 'Arena, wiki, ranking, chat e sala ao vivo com limites diários.'], ['Pro', 'R$ 3 no 1º mês, depois R$ 10', 'Mais mensagens e imagens por dia e modelos melhores.'], ['Ultra', 'R$ 30', 'Os limites mais altos e todos os modelos liberados.']].map(([n, p, d]) => h('div', { class: 'plan-mini' }, h('b', null, n), h('span', { class: 'mono' }, p), h('small', { class: 'muted' }, d)))),
      h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Pagamento por PIX, conferido e aprovado pelo dono. Eventos ao vivo toda 3ª semana de domingo, das 17h30 às 19h (horário de Brasília). Veja os limites exatos em ', h('a', { href: '#/planos' }, 'Planos'), '.')),
    s ? card('Números reais agora', h('div', { class: 'grid4' }, [['Contas', s.users], ['Batalhas', s.battles], ['Mensagens na sala', s.liveMessages], ['Imagens geradas', s.generations]].map(([t, v]) => h('div', { class: 'stat-b' }, h('b', { class: 'big-n' }, nf(v)), h('small', { class: 'muted' }, t))))) : null,
    h('div', { class: 'row-gap' }, h('a', { class: 'btn btn-primary', href: '#/apresentacao' }, 'Abrir modo apresentação'), h('a', { class: 'btn btn-secondary', href: '#/downloads' }, 'Baixar e instalar')));
};

/* ---------- Apresentação ---------- */
GZ.views.apresentacao = async (el, rest, alive) => {
  const wrap = el.firstChild; const s = await stats(); if (!alive()) return;
  const sl = (cls, ...c) => h('section', { class: 'sl ' + cls }, ...c);
  const slides = [
    sl('cover', h('svg', { class: 'sl-logo', viewBox: '0 0 32 32', 'aria-hidden': 'true', html: '<use href="#gz-logo"/>' }), h('h2', null, 'GeekZS'), h('p', null, 'Arena de anime, IA e comunidade em um só lugar.'), h('small', null, 'Uma plataforma da OBJECTIVE')),
    sl('', h('span', { class: 'eyebrow' }, 'Visão'), h('h2', null, 'Um universo geek que joga junto.'), h('p', null, 'Quem curte anime, jogos e tecnologia costuma usar um app para cada coisa. O GeekZS junta arena, IA, comunidade e economia própria, com cargos e moderação desde o início.')),
    sl('', h('span', { class: 'eyebrow' }, 'Produto'), h('h2', null, 'Quatro pilares.'), h('div', { class: 'sl-grid' }, PILARES.map(([t, p]) => h('div', null, h('b', null, t), h('small', null, p))))),
    sl('', h('span', { class: 'eyebrow' }, 'Arena'), h('h2', null, '30 personagens de anime, resultado no servidor.'), h('p', null, 'Batalhas por turno, ELO, XP e GCoins. O navegador só mostra: quem decide é o servidor. Os personagens são homenagem de fã, com emblemas originais.')),
    sl('', h('span', { class: 'eyebrow' }, 'Inteligência artificial'), h('h2', null, 'Chat com memória, anexos e biblioteca.'), h('p', null, 'Cada visita abre uma conversa nova; as antigas ficam salvas e pesquisáveis. A IA recebe foto, áudio, vídeo, documentos e zips, conhece o site e sabe que a OBJECTIVE o criou.')),
    sl('', h('span', { class: 'eyebrow' }, 'Comunidade'), h('h2', null, 'Sala ao vivo e mensagens privadas.'), h('p', null, 'Salas por assunto, presença online, mensagens privadas com bloqueio e denúncia. A equipe modera pelo painel, com silenciar, apagar e filtro de termos.')),
    sl('', h('span', { class: 'eyebrow' }, 'Confiança'), h('h2', null, 'Cargos, auditoria e nada inventado.'), h('p', null, 'Dono, admin e moderador com permissões separadas, histórico de ações com desfazer e pagamento aprovado por humano. Números e estados do site vêm do servidor.')),
    sl('', h('span', { class: 'eyebrow' }, 'Números reais'), h('h2', null, s ? 'O site hoje.' : 'Números indisponíveis agora.'), s ? h('div', { class: 'sl-grid' }, [['Contas', s.users], ['Batalhas', s.battles], ['Mensagens na sala', s.liveMessages], ['Imagens geradas', s.generations]].map(([t, v]) => h('div', null, h('b', { class: 'sl-big' }, nf(v)), h('small', null, t)))) : h('p', null, 'Não consegui falar com o servidor.'), h('small', { class: 'sl-foot' }, 'Lidos do servidor no momento em que esta página abriu.')),
    sl('', h('span', { class: 'eyebrow' }, 'Planos'), h('h2', null, 'Grátis, Pro e Ultra.'), h('div', { class: 'sl-grid' }, [['Grátis', 'R$ 0'], ['Pro', 'R$ 3 no 1º mês, depois R$ 10'], ['Ultra', 'R$ 30']].map(([n, p]) => h('div', null, h('b', null, n), h('small', null, p)))), h('small', { class: 'sl-foot' }, 'Pagamento por PIX, aprovado pelo dono.')),
    sl('', h('span', { class: 'eyebrow' }, 'Próximos passos'), h('h2', null, 'O que vem depois.'), h('ul', { class: 'tick soon' }, SOON.map((t) => h('li', null, t))), h('small', { class: 'sl-foot' }, 'Itens planejados, ainda não lançados.')),
    sl('cover', h('h2', null, 'Obrigado.'), h('p', null, 'Dono: ' + OWNER), h('p', null, 'Vice-dono: ' + VICE), h('small', null, 'OBJECTIVE')),
  ];
  let i = 0; const total = slides.length;
  const stage = h('div', { class: 'sl-stage', tabindex: '0', role: 'region', 'aria-roledescription': 'apresentação', 'aria-label': 'Slides da apresentação' }, ...slides);
  const bar = h('div', { class: 'sl-bar' }), cnt = h('span', { class: 'mono', 'aria-live': 'polite' });
  const prev = h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => go(i - 1) }, '← Anterior'), next = h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => go(i + 1) }, 'Próximo →');
  const full = h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { const r = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen && root.requestFullscreen(); if (r && r.catch) r.catch(() => toast('Seu navegador não permitiu tela cheia.')); } }, 'Tela cheia');
  function go(n) {
    n = Math.max(0, Math.min(total - 1, n)); const dir = n >= i ? 1 : -1; const old = slides[i], nw = slides[n];
    if (n !== i && !GZ.isReduced() && nw.animate) { nw.animate([{ opacity: 0, transform: `translate3d(${dir * 40}px,0,0) scale(.98)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }); }
    i = n; slides.forEach((x, k) => { x.hidden = k !== i; x.setAttribute('aria-hidden', String(k !== i)); }); cnt.textContent = (i + 1) + ' / ' + total;
    bar.style.setProperty('--p', ((i + 1) / total * 100) + '%'); prev.disabled = i === 0; next.disabled = i === total - 1; history.replaceState(null, '', '#/apresentacao/' + (i + 1));
  }
  const key = (e) => { if (!document.body.contains(root)) return; if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(i + 1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(i - 1); } else if (e.key === 'Home') go(0); else if (e.key === 'End') go(total - 1); else if (e.key.toLowerCase() === 'f') full.click(); };
  document.addEventListener('keydown', key);
  let tx = 0; stage.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true }); stage.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }, { passive: true });
  const root = h('div', { class: 'pres' }, stage, h('div', { class: 'sl-ctl' }, prev, cnt, next, full), bar);
  wrap.replaceChildren(head('Apresentação', 'Para reuniões. Setas do teclado ou deslize para passar, F para tela cheia.'), root, h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Os números do slide "Números reais" vêm do servidor. Itens de "Próximos passos" ainda não foram lançados.'));
  go(Math.max(0, Math.min(total - 1, (parseInt(rest && rest[0], 10) || 1) - 1)));
  return { unmount() { document.removeEventListener('keydown', key); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } };
};

/* ---------- Downloads ---------- */
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
addEventListener('appinstalled', () => { deferred = null; toast('GeekZS instalado.'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});

function paper(cv, w, hh, style, H) {
  cv.width = w; cv.height = hh; const c = cv.getContext('2d'), m = Math.min(w, hh), cx = w / 2, cy = hh / 2;
  const hs = (l, a) => `hsl(${H} 100% ${l}% / ${a == null ? 1 : a})`;
  const bg = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, hh) / 1.6); bg.addColorStop(0, `hsl(${H} 60% 12%)`); bg.addColorStop(1, '#050507'); c.fillStyle = bg; c.fillRect(0, 0, w, hh);
  if (style === 'grade') { c.strokeStyle = hs(55, .1); c.lineWidth = 1; const g = Math.round(m / 18); for (let x = 0; x < w; x += g) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, hh); c.stroke(); } for (let y = 0; y < hh; y += g) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }
  if (style === 'orbitas') { for (let k = 1; k <= 7; k++) { c.strokeStyle = hs(60, .22 - k * .02); c.lineWidth = 2; c.beginPath(); c.ellipse(cx, cy, m * (.12 + k * .075), m * (.07 + k * .05), -.5 + k * .15, 0, 7); c.stroke(); } }
  /* estrelas determinísticas */
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 140; k++) { c.fillStyle = hs(85, .15 + rnd() * .5); c.beginPath(); c.arc(rnd() * w, rnd() * hh, 1 + rnd() * 2.2, 0, 7); c.fill(); }
  /* infinito (lemniscata) */
  const A = m * .34; c.lineCap = 'round'; c.lineJoin = 'round'; const path = () => { c.beginPath(); for (let k = 0; k <= 240; k++) { const t = k / 240 * Math.PI * 2, d = 1 + Math.sin(t) ** 2; const x = cx + A * Math.cos(t) / d * 1.9, y = cy + A * Math.sin(t) * Math.cos(t) / d * 1.9; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
  c.shadowColor = hs(55, .9); c.shadowBlur = m * .06; c.strokeStyle = hs(55, .9); c.lineWidth = m * .028; path(); c.stroke();
  c.shadowBlur = 0; c.strokeStyle = hs(80, .95); c.lineWidth = m * .008; path(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, m * .01, 0, 7); c.fill();
  c.fillStyle = hs(92, .9); c.font = `800 ${Math.round(m * .06)}px Inter, system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('GeekZS', cx, hh - m * .09);
}
GZ.views.downloads = async (el, rest, alive) => {
  const wrap = el.firstChild; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (e) { /* ignorado */ } deferred = null; draw(); } else toast(ios ? 'No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início".' : 'Use o menu do navegador e escolha "Instalar app" ou "Adicionar à tela inicial".'); } }, 'Instalar o GeekZS');
  const cv = h('canvas', { class: 'wp-cv', role: 'img', 'aria-label': 'Prévia do fundo de tela' });
  let size = [1920, 1080], style = 'infinito';
  const H = () => (window.GZTheme ? ((Math.round(GZTheme.hue()) % 360) + 360) % 360 : 24);
  const render = () => paper(cv, size[0], size[1], style, H());
  const pick = (opts, cur, set) => h('div', { class: 'tabs', role: 'radiogroup' }, opts.map(([k, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(JSON.stringify(cur()) === JSON.stringify(k)), class: 'tab' + (JSON.stringify(cur()) === JSON.stringify(k) ? ' on' : ''), onclick: () => { set(k); draw(); } }, t)));
  function draw() {
    render();
    wrap.replaceChildren(head('Baixar e instalar', 'Instale o GeekZS como app e baixe fundos de tela na cor do tema.', 'Downloads'),
      h('article', { class: 'gcard vgap' }, h('h3', null, 'App instalável (PWA)'),
        h('p', { class: 'muted' }, standalone ? 'Você já está usando o GeekZS como app.' : 'Instale pelo navegador: abre em janela própria, com ícone na tela inicial ou na área de trabalho. Funciona no Chrome, Edge, Android e iPhone (Safari).'),
        standalone ? null : instBtn, h('p', { class: 'muted', style: { fontSize: '13px' } }, 'O app instalado é o próprio site e precisa de internet para entrar, conversar e lutar. Só os arquivos visuais ficam guardados no aparelho.')),
      h('article', { class: 'gcard vgap' }, h('h3', null, 'Fundos de tela'), h('p', { class: 'muted' }, 'Gerados agora, no seu navegador, na cor atual do tema (' + H() + '°). Cor diferente em outro momento do ciclo.'),
        pick([[[1920, 1080], 'Computador 16:9'], [[2560, 1440], 'Computador 2K'], [[1080, 1920], 'Celular'], [[1080, 1080], 'Quadrado']], () => size, (k) => { size = k; }),
        pick([['infinito', 'Infinito'], ['grade', 'Grade'], ['orbitas', 'Órbitas']], () => style, (k) => { style = k; }),
        h('div', { class: 'wp-frame' }, cv),
        h('div', { class: 'row-gap' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => cv.toBlob((b) => { if (!b) return toast('Não consegui gerar o arquivo.'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `geekzs-${style}-${size[0]}x${size[1]}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png') }, 'Baixar PNG (' + size[0] + '×' + size[1] + ')'), h('button', { class: 'btn btn-secondary', type: 'button', onclick: draw }, 'Gerar de novo na cor atual'))),
      h('article', { class: 'gcard vgap' }, h('h3', null, 'Aplicativo nativo'), h('p', { class: 'muted' }, 'Instaladores para Android (APK) e Windows ainda não existem. Quando saírem, o download direto estará aqui. Por enquanto, use o app instalável acima.')));
  }
  draw();
};
})();
