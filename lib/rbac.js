'use strict';
/* Cargos e permissões do GeekZS. Dono (owner) só existe para os e-mails fixos definidos no servidor. */
const ROLES = ['user', 'mod', 'admin', 'vice', 'owner'];
const ASSIGNABLE = ['user', 'mod', 'admin', 'vice']; // 'owner' nunca é atribuído por rota; 'vice' só o dono atribui
const PERMS = {
  user: [],
  mod: ['live.moderate', 'posts.moderate', 'users.view', 'users.propose', 'tickets.manage', 'feedback.manage', 'servers.moderate'],
  admin: ['live.moderate', 'live.manage', 'posts.moderate', 'users.view', 'users.propose', 'users.manage', 'tickets.manage', 'stats.view', 'audit.view', 'rewards.manage', 'redemptions.manage', 'changelog.publish', 'system.view', 'feedback.manage', 'servers.moderate', 'guardian.view']
};
PERMS.vice = [...PERMS.admin, 'approvals.decide', 'payments.view', 'payments.manage', 'audit.undo'];
const OWNER_ONLY = ['payments.view', 'payments.manage', 'plans.manage', 'approvals.decide', 'audit.undo', 'settings.manage', 'models.manage'];
const LABELS = {
  'feedback.manage': 'Responder e mudar o status de sugestões',
  'servers.moderate': 'Moderar servidores da comunidade',
  'guardian.view': 'Ver o painel do Guardião',
  'live.moderate': 'Moderar a sala ao vivo (apagar mensagens, silenciar)',
  'live.manage': 'Anúncios e regras da sala ao vivo',
  'posts.moderate': 'Apagar publicações de outras pessoas',
  'users.view': 'Ver lista de usuários',
  'users.propose': 'Propor banimento (o dono decide)',
  'users.manage': 'Alterar usuários (cargo, GCoins) com revisão',
  'tickets.manage': 'Responder tickets de suporte',
  'stats.view': 'Ver estatísticas',
  'audit.view': 'Ver auditoria',
  'rewards.manage': 'Editar custo das recompensas',
  'redemptions.manage': 'Aprovar ou recusar resgates',
  'changelog.publish': 'Publicar notas em Novidades',
  'system.view': 'Ver status do sistema',
  'payments.view': 'Ver pagamentos e receita',
  'payments.manage': 'Confirmar ou recusar pagamentos',
  'plans.manage': 'Editar planos, preços e chave PIX',
  'approvals.decide': 'Aprovar ou recusar ações maiores',
  'audit.undo': 'Desfazer ações da auditoria',
  'settings.manage': 'Configurações do site',
  'models.manage': 'Catálogo de modelos de IA por plano'
};
const can = (u, p) => !!u && (u.role === 'owner' || (PERMS[u.role] || []).includes(p));
const permsOf = (u) => (u.role === 'owner' ? [...new Set([...PERMS.vice, ...OWNER_ONLY])] : (PERMS[u.role] || []).slice());

/* Decide o caminho de uma ação sobre outro usuário.
   blocked = recusa direta; direct = executa; review = IA de segurança revisa; owner = fila de aprovação do dono. */
function classify({ actor, target, action, payload = {}, protectedTarget }) {
  if (protectedTarget) return { tier: 'blocked', why: 'Contas de dono são protegidas e não podem ser alteradas.' };
  if (actor.role === 'owner') return { tier: 'direct', why: 'Ação do dono.' };
  if (target && target.role === 'vice') return { tier: 'blocked', why: 'Só o dono altera o vice.' };
  if (action === 'role' && payload.role === 'vice') return { tier: 'blocked', why: 'Só o dono nomeia o vice.' };
  if (actor.role === 'vice') {
    if (action === 'role' && payload.role === 'owner') return { tier: 'blocked', why: 'O cargo de dono não pode ser atribuído.' };
    return ['ban', 'unban', 'plan', 'role', 'gcoins'].includes(action) ? { tier: 'direct', why: 'Ação do vice.' } : { tier: 'blocked', why: 'Ação desconhecida.' };
  }
  if (actor.role === 'mod') return action === 'ban' ? { tier: 'owner', why: 'Moderador só propõe banimento; o dono decide.' } : { tier: 'blocked', why: 'Moderador não pode alterar usuários.' };
  if (actor.role !== 'admin') return { tier: 'blocked', why: 'Sem permissão.' };
  switch (action) {
    case 'ban': case 'unban': return { tier: 'owner', why: 'Banir ou reativar é ação maior e precisa da aprovação do dono.' };
    case 'plan': return { tier: 'owner', why: 'Mudar plano mexe com pagamentos e precisa da aprovação do dono.' };
    case 'role':
      if (payload.role === 'owner') return { tier: 'blocked', why: 'O cargo de dono não pode ser atribuído.' };
      if (payload.role === 'admin' || target.role === 'admin') return { tier: 'owner', why: 'Mexer em administradores precisa da aprovação do dono.' };
      return { tier: 'review', why: 'Mudança de cargo comum passa pela IA de segurança.' };
    case 'gcoins': return Math.abs(Number(payload.amount)) > 500 ? { tier: 'owner', why: 'Ajuste acima de 500 GC precisa da aprovação do dono.' } : { tier: 'review', why: 'Ajuste de GCoins passa pela IA de segurança.' };
    default: return { tier: 'blocked', why: 'Ação desconhecida.' };
  }
}
module.exports = { ROLES, ASSIGNABLE, PERMS, OWNER_ONLY, LABELS, can, permsOf, classify };
