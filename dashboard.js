/* GeekZS overview: renders the local sample without requesting privileged records. */
(() => {
  'use strict';
  if (!window.GZ || !window.GZOverviewData) return;

  const navItems = [
    ['Início', '#/', 'gz-logo'], ['Arena', '#/arena', 'ni-arena'],
    ['Chat', '#/chat', 'ni-chat'], ['Buscar', '#/buscar', 'ni-buscar'],
    ['Comunidade', '#/comunidade', 'ni-comunidade'], ['Wiki', '#/wiki', 'ni-wiki'],
    ['Ranking', '#/ranking', 'ni-ranking'], ['Conta', '#/conta', 'ni-dm'],
    ['Administração', '#/admin', 'ni-sobre']
  ];
  const mobileItems = navItems.slice(0, 5);
  const escapeHtml = (value) => String(value ?? '—').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"></use></svg>`;
  const routeFromHash = () => location.hash || '#/';

  function navLink([label, target, glyph], compact = false) {
    const active = routeFromHash() === target;
    return `<a class="ledger-link${active ? ' active' : ''}" href="${target}" ${active ? 'aria-current="page"' : ''} aria-label="${label}" title="${label}">${icon(glyph)}<span>${label}</span></a>`;
  }

  function render() {
    if (location.hash && location.hash !== '#/') {
      document.body.classList.remove('dashboard-home');
      return;
    }
    const main = document.querySelector('#main');
    if (!main) return;
    document.body.classList.add('dashboard-home');

    const data = window.GZOverviewData;
    const totals = data.totals();
    const battles = data.battles.slice().sort((a, b) => b.ts - a.ts).slice(0, 4);
    const battleRows = battles.length
      ? battles.map((battle) => {
        const resultLabel = battle.winner === 'player' ? 'Vitória' : battle.winner === 'draw' ? 'Empate' : 'Derrota';
        return `<tr tabindex="0" data-search="${escapeHtml(`${battle.character} ${battle.opponent} ${resultLabel}`).toLocaleLowerCase('pt-BR')}">
          <td><span class="identity">${escapeHtml(battle.character)} · ${escapeHtml(battle.opponent)}</span><span class="sub">${escapeHtml(data.dateLabel(battle.ts))}</span></td>
          <td>${resultLabel}</td>
          <td class="num">${battle.turns} <span class="unit">turnos</span></td>
          <td class="num delta-negative">${battle.eloDelta < 0 ? '−' : battle.eloDelta > 0 ? '+' : ''}${Math.abs(battle.eloDelta)} <span class="unit">ELO</span></td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="4"><div class="ledger-empty">Nenhuma batalha registrada.</div></td></tr>';

    main.innerHTML = `<div class="ledger-shell" data-ui="home">
      <aside class="ledger-rail" aria-label="GeekZS, navegação da comunidade">
        <a class="ledger-mark" href="#/" aria-label="GeekZS, início" title="GeekZS"><img src="assets/icon-192.png" alt="" width="24" height="24"><span>GeekZS</span></a>
        <nav class="ledger-nav" aria-label="Áreas da comunidade">${navItems.map((item) => navLink(item)).join('')}</nav>
        <div class="ledger-rail-foot"><span class="ledger-scope">Comunidade</span></div>
      </aside>
      <div class="ledger-workspace">
        <header class="ledger-mobile-head"><img src="assets/icon-192.png" alt="" width="24" height="24"><span>GeekZS</span><span class="ledger-scope">Comunidade</span></header>
        <div class="ledger-content">
          <header class="ledger-title">
            <div class="ledger-heading"><h1>Início</h1><p>${battles.length ? `A última batalha terminou em derrota, com <span class="delta-negative">−${Math.abs(battles[0].eloDelta)} ELO</span>.` : 'Nenhuma batalha foi registrada ainda.'}</p></div>
            <a class="ledger-primary" href="#/arena">Abrir arena</a>
          </header>
          <p class="ledger-notice">Sample data · amostra local do GeekZS</p>
          <section class="ledger-kpis" aria-label="Resumo das batalhas">
            <div class="ledger-kpi"><span>Batalhas</span><b>${totals.battles}</b><small>no conjunto local</small></div>
            <div class="ledger-kpi"><span>Vitórias</span><b class="${totals.wins === 0 ? 'zero' : ''}">${totals.wins}</b><small>registradas</small></div>
            <div class="ledger-kpi"><span>Derrotas</span><b>${totals.losses}</b><small>registradas</small></div>
            <div class="ledger-kpi"><span>Saldo de ELO</span><b class="${totals.elo === 0 ? 'zero' : 'delta-negative'}">${data.formatSigned(totals.elo)}</b><small>pontos</small></div>
          </section>
          <div class="ledger-grid">
            <section class="ledger-card ledger-battles" aria-labelledby="battle-title">
              <div class="ledger-card-head"><h2 id="battle-title">Arena recente</h2><a href="#/arena">Ver batalhas</a></div>
              <label class="ledger-search" for="battle-search">Buscar batalha</label>
              <input class="ledger-input" id="battle-search" type="search" placeholder="Lutador ou resultado" autocomplete="off">
              <div class="ledger-table-wrap"><table><thead><tr><th>Batalha</th><th>Resultado</th><th class="num">Turnos</th><th class="num">Variação</th></tr></thead><tbody id="battle-rows">${battleRows}</tbody></table></div>
              <p class="ledger-empty ledger-filter-empty" hidden>Nenhuma batalha corresponde à busca.</p>
            </section>
            <section class="ledger-card ledger-community" aria-labelledby="community-title">
              <div class="ledger-card-head"><h2 id="community-title">Comunidade</h2><a href="#/comunidade">Abrir</a></div>
              <p class="ledger-empty">${data.posts.length === 0 ? 'Nenhuma publicação registrada.' : `${data.posts.length} publicações no conjunto local.`}</p>
              <p class="ledger-sample">Sample data</p>
            </section>
            <section class="ledger-card ledger-shortcuts" aria-labelledby="shortcuts-title">
              <div class="ledger-card-head"><h2 id="shortcuts-title">Acessos rápidos</h2></div>
              <div class="ledger-shortcut-list">
                <a href="#/conta">Minha conta <span aria-hidden="true">›</span></a>
                <a href="#/chat">Abrir chat <span aria-hidden="true">›</span></a>
                <a href="#/buscar">Buscar <span aria-hidden="true">›</span></a>
                <a href="#/wiki">Wiki <span aria-hidden="true">›</span></a>
                <a href="#/ranking">Ranking <span aria-hidden="true">›</span></a>
                <a href="#/admin">Administração <span aria-hidden="true">›</span></a>
              </div>
            </section>
          </div>
        </div>
      </div>
      <nav class="ledger-bottom-nav" aria-label="Navegação principal">${mobileItems.map((item) => navLink(item, true)).join('')}</nav>
    </div>`;

    const search = main.querySelector('#battle-search');
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase('pt-BR');
      const rows = [...main.querySelectorAll('#battle-rows tr[data-search]')];
      let visible = 0;
      rows.forEach((row) => {
        row.hidden = !row.dataset.search.includes(query);
        if (!row.hidden) visible += 1;
      });
      main.querySelector('.ledger-filter-empty').hidden = visible > 0 || rows.length === 0;
    });

    console.assert(totals.battles === data.battles.length, 'Total de batalhas deve corresponder às linhas visíveis.');
    console.assert(totals.wins + totals.losses + totals.draws === totals.battles, 'Vitórias, derrotas e empates devem fechar o total.');
    console.assert(totals.elo === data.battles.reduce((sum, battle) => sum + battle.eloDelta, 0), 'Saldo de ELO deve ser a soma das variações.');
  }

  const originalStart = GZ.start;
  GZ.start = async () => { await originalStart(); render(); };
  addEventListener('hashchange', render);
})();
