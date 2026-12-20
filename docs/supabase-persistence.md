# GeekZS — persistência Supabase

## Estado do banco

A tabela privada `public.geekzs_state` guarda o estado legado do backend em JSONB.
RLS está habilitado e as permissões de `anon` e `authenticated` foram revogadas.
Apenas `service_role` pode acessar a tabela.

## Variáveis exclusivamente de servidor

Configure no ambiente do backend:

- `SUPABASE_URL=https://<project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<service-role-secret>`

Nunca use `SUPABASE_SERVICE_ROLE_KEY` em arquivos enviados ao navegador, variáveis `VITE_*`, repositório, logs ou documentação pública. A chave publishable não substitui a chave de servidor para este adaptador.

## Adaptador

`lib/supabase-store.js` carrega o estado antes de disponibilizar o armazenamento e fornece `db`, `save()`, `flush()` e `close()`. O bootstrap do servidor precisa aguardar `createSupabaseStore(...)` antes de chamar `createApi`.

As gravações usam compare-and-swap por `revision`: a primeira gravação usa inserção que ignora conflito; atualizações usam `PATCH` condicionado à revisão carregada. Uma instância desatualizada recebe conflito em vez de sobrescrever o estado mais novo. Isso protege contra perda silenciosa, mas não mescla automaticamente alterações concorrentes.

## Bloqueios antes de produção

- O adaptador ainda precisa ser integrado ao bootstrap de `server.js`.
- `save()` agenda gravações com debounce; runtimes serverless podem encerrar a execução antes do flush. O ciclo de vida de persistência precisa ser adaptado ao runtime antes de usar Vercel Functions.
- O estado inteiro continua em um único JSONB; para escala e concorrência real, migrar entidades para tabelas normalizadas, operações atômicas e transações.
- Fazer migração inicial dos dados locais com backup, validação de contagens e plano de rollback antes de trocar o armazenamento.
- Configurar os segredos no runtime sem expô-los ao navegador ou ao repositório.
- Executar testes automatizados e validar backup/recuperação antes de liberar tráfego.

Não habilitar produção nem promover esta branch para `main` até que esses bloqueios sejam resolvidos.
