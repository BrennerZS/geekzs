/* Amostra local sanitizada, baseada apenas no registro público da batalha atual. */
(() => {
  'use strict';
  const battles = [
    {
      character: 'Sasuke Uchiha',
      opponent: 'Yuji Itadori',
      winner: 'opponent',
      turns: 5,
      eloDelta: -14,
      ts: 1797200295827
    }
  ];
  const posts = [];
  const totals = () => ({
    battles: battles.length,
    wins: battles.filter((battle) => battle.winner === 'player').length,
    losses: battles.filter((battle) => battle.winner === 'opponent').length,
    draws: battles.filter((battle) => battle.winner === 'draw').length,
    elo: battles.reduce((sum, battle) => sum + battle.eloDelta, 0)
  });
  const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  window.GZOverviewData = {
    battles,
    posts,
    totals,
    formatSigned(value) { return `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmt.format(Math.abs(value))}`; },
    dateLabel(timestamp) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(timestamp)); }
  };
  const computed = totals();
  console.assert(computed.wins + computed.losses + computed.draws === computed.battles, 'Resultado das batalhas deve fechar o total.');
  console.assert(computed.elo === battles.reduce((sum, battle) => sum + battle.eloDelta, 0), 'Saldo de ELO deve fechar com as variações exibidas.');
  console.assert(battles.every((battle) => battle.turns >= 0 && Number.isFinite(battle.ts)), 'Cada batalha precisa de turnos e data válidos.');
})();
