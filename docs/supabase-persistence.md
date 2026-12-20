# GeekZS — persistência Supabase

## Estado atual

A tabela privada `public.geekzs_state` guarda o estado legado do backend em JSONB.
RLS está habilitado e as permissões de `anon` e `authenticated` foram revogadas.
Apenas `service_role` pode acessar a tabela.

## Variáveis exclusivamente de servidor

Configure no ambiente do backend:

- `SUPABASE_URL=https://<project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<service-role-secret>`

Nunca use `SUPABASE_SERVICE_ROLE_KEY` em arquivos enviados ao navegador, variáveis `VITE_*`, repositório, logs ou documentação pública. A chave publishable não substitui a chave de servidor para este adaptador.

## Adaptador

`lib/supabase-store.js` carrega o estado antes de disponibilizar o armazenamento e fornece `db`, `save()`, `flush()` e `close()`. A inicialização do servidor precisa aguardar `createSupabaseStore(...)` antes de chamar `createApi`.

## Limitações a resolver antes de produção

O modelo atual armazena toda a plataforma em um único documento JSONB. Isso preserva compatibilidade, mas não oferece escrita concorrente segura entre múltiplas instâncias. Antes de escalar ou ativar múltiplas instâncias, migrar entidades para tabelas normalizadas com transações e controle otimista de revisão.

Não habilitar tráfego de produção até o bootstrap assíncrono do servidor estar integrado, os segredos estarem configurados no runtime e os testes de concorrência/backup/recuperação passarem.
