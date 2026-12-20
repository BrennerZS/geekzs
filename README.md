# GeekZS

Landing do GeekZS com abertura animada, tour em vídeo que toca sozinho e chat de IA real. A IA passa por um servidor Node próprio, que chama o OpenRouter ou uma API personalizada compatível com OpenAI.

## Rodar

Precisa de Node 18 ou mais novo. Não há dependências para instalar.

1. Copie `.env.example` para `.env`.
2. Preencha `OPENROUTER_API_KEY` (chave em https://openrouter.ai/keys).
3. Rode `npm start`.
4. Abra http://localhost:3000.

## Provedores

**OpenRouter.** Defina `OPENROUTER_API_KEY`. `OPENROUTER_MODELS` lista os modelos liberados, separados por vírgula. O padrão é `openrouter/auto`.

**API personalizada.** Qualquer endpoint compatível com OpenAI. Defina `CUSTOM_BASE_URL`, `CUSTOM_MODELS` e, se precisar, `CUSTOM_API_KEY`.

- Gemini: `https://generativelanguage.googleapis.com/v1beta/openai`
- Ollama: `http://localhost:11434/v1`
- LM Studio: `http://localhost:1234/v1`

**Chave do próprio usuário.** Em Configurações da IA, a pessoa pode colar a chave dela. Fica só no `sessionStorage` da aba e segue no cabeçalho `X-User-Key`. Com chave própria, qualquer modelo é aceito.

## Qualidade visual

No rodapé há quatro níveis: Automático, Eco, Equilibrado e Ultra. O Automático escolhe pelo aparelho e baixa o nível sozinho se a taxa de quadros cair. No Eco a cena 3D aparece parada e o fundo de partículas é desligado. Com "reduzir animações" no sistema, a página usa o Eco.

## Segurança

- Chaves do servidor nunca vão ao navegador. O provedor e a URL base vêm só do `.env`.
- Limite de requisições por IP (`RATE_LIMIT_PER_MIN`), corpo máximo de 256 KB, validação de mensagens, modelo e temperatura.
- Com a chave do servidor, só modelos da lista são aceitos, a menos que `ALLOW_ANY_MODEL=true`.
- Em produção, use HTTPS. Atrás de proxy confiável, defina `TRUST_PROXY=true` para o limite usar o IP real.
- Só defina `ALLOWED_ORIGIN` se o front ficar em outro domínio.

## O que existe e o que não existe

Existe: servidor de IA com streaming, página, conversas salvas no `localStorage` do navegador, contagem do evento do 3º domingo (horário de Brasília).

Não existe: login e contas, banco de dados, GCoins reais, pagamentos, painel admin, permissões por cargo. Os cartões de comunidade, carteira e planos são demonstração e estão rotulados assim na página. O formulário de conta só valida os campos.

## Limitações

A pré-visualização publicada como artifact não alcança servidores externos, então a IA mostra "Sem servidor" lá. O chat só funciona quando a página é servida pelo `server.js`, ou quando a URL do servidor é informada em Configurações (nesse caso o servidor precisa de `ALLOWED_ORIGIN`).

## Servidor, contas, arena e painel admin

Tudo roda em `node server.js` (Node 18 ou mais novo, sem dependências). Dados ficam em `data/` (arquivo JSON com gravação atômica). Copie `.env.example` para `.env` e preencha.

Telas (rotas por hash): `#/arena`, `#/wiki`, `#/ranking`, `#/comunidade`, `#/conta`, `#/novidades`, `#/suporte`, `#/admin`.

### Admin
- E-mail admin: `ADMIN_EMAIL` (padrão do exemplo: objective.ofc.company@gmail.com, tirado do seu cadastro; confirme se é o certo). Esse e-mail é reservado e não pode ser usado em cadastro público.
- Senha: `ADMIN_PASSWORD`. Se ficar vazia, o servidor gera uma senha na primeira vez e imprime no console uma única vez.
- O painel só funciona com cargo `admin`; o servidor valida o cargo em cada rota `/api/admin/*`.
- Ações como banir, trocar cargo e plano ficam na auditoria, e as reversíveis têm botão Desfazer.

### IA de suporte e Novidades
- O suporte usa o mesmo provedor do chat (OpenRouter ou API própria). Escolha com `SUPPORT_PROVIDER` e `SUPPORT_MODEL`. Sem chave, as mensagens vão direto para a equipe.
- A aba Novidades compara os arquivos e os dados dos personagens a cada minuto e escreve sozinha o que mudou. Resumo em texto corrido só existe se houver IA configurada, e parte apenas da lista real de mudanças.

### Segurança
Senhas com scrypt, sessão em cookie HttpOnly assinado, banimento derruba a sessão, proteção CSRF (só JSON e checagem de Origin), limites de requisição por rota, corpo máximo de 256 KB.

### Limites honestos
- Armazenamento em arquivo JSON: bom para um servidor só e poucos milhares de usuários. Para mais, troque por banco de dados.
- A arena é contra robô. Não há PvP em tempo real.
- Pagamentos (PIX / Mercado Pago) não estão integrados. O plano muda quando a administração aprova um resgate ou ajusta o plano.
- A pré-visualização publicada como artefato não alcança o servidor: as telas mostram "Servidor não encontrado" em vez de dados falsos.
- Testado: API completa, telas em 1440 e 390 px, fluxo de batalha, painel admin, suporte com IA simulada. Não testado: OpenRouter real (sem chave nem rede aqui) e a cena 3D do hero (sem Three.js no ambiente de teste).

### Login obrigatório e dados reais
- Com `SITE_LOGIN_REQUIRED=true` (padrão) o site só abre depois do login: a tela de entrada cobre a página e as rotas de dados (`/api/characters`, `/api/ranking`, `/api/posts`, `/api/changelog`, `/api/rewards`) e o chat respondem 401 sem sessão. A página HTML em si continua sendo um arquivo estático público; o que fica protegido é o conteúdo vindo do servidor. Use `false` para liberar leitura pública.
- Saldo de GCoins, recompensas, posts da landing e as cenas do tour vêm do servidor (`/api/wallet`, `/api/posts`). Não há mais números de exemplo.
- Sem servidor (por exemplo, o artefato publicado) a página abre em modo pré-visualização, com aviso, e os campos de dados mostram que estão sem servidor.

### Tela de login e movimento
- A tela de login é a porta do site: fundo em canvas (rede de nós que reage ao mouse, laço infinito com cometa), título com palavras animadas e texto digitado. O formulário é o mesmo da criação de conta. Ao entrar, a tela se dissolve.
- Sem servidor, o login mostra "Servidor não encontrado" e oferece um botão "Ver só o visual", que abre a página sem dados reais e com aviso. Com servidor rodando esse botão não aparece.
- O carrossel "Um novo universo" foi trocado por abas de módulos (IA, Comunidade, GCoins) com barra de progresso, teclado (setas, Home, End) e botão de pausa.
- Novos movimentos: títulos com palavras que sobem, faixa de letras em loop, botões com leve ímã, cortina ao trocar de tela. Tudo respeita "reduzir movimento".


## Cargos, donos, aprovações e planos

- Cargos: `user` < `mod` < `admin` < `owner`. As permissões ficam em `lib/rbac.js` e o painel mostra a matriz.
- Donos: só os e-mails de `OWNER_EMAILS`. Têm cargo owner e plano owner sempre, não podem ser banidos, rebaixados nem alterados (nem por outro dono). Senhas: `OWNER_PASSWORD_1` e `OWNER_PASSWORD_2`, ou geradas uma vez no console.
- Mudanças comuns de admin (cargo para/de moderador, GCoins até 500) passam pela IA de segurança (`lib/security.js`). Se não houver IA configurada, valem regras fixas e o painel mostra o revisor como "regras". Falha da IA vira pedido para o dono.
- Ações grandes (banir, mudar plano, promover ou rebaixar admin, GCoins acima de 500, resgate que dá plano pago) vão para a fila do dono: Painel do dono → Aprovações.
- Pagamentos: PIX manual. O usuário pede a assinatura, paga no PIX do dono e o dono confirma depois de ver o dinheiro. Não há integração com Mercado Pago. O plano dura 30 dias e volta para grátis ao vencer.

## IA por conta, modelos, imagens e busca

- Cadastro tem o passo "Conecte o OpenRouter". A chave é validada no OpenRouter e guardada cifrada (AES-256-GCM). O chat só funciona com a chave da própria conta.
- Modelos por plano (editáveis em Painel do dono → Modelos de IA): Grátis = Gemini Flash e GPT mini; Pro = Claude Haiku, Claude Opus, GPT-5, Gemini Pro; Ultra = Claude Fable, GPT-5.5, Gemini 3 Pro. Os IDs são palpites do formato do OpenRouter: o site compara com a lista real e marca "não encontrado".
- Imagens: página Criar, pelo OpenRouter (limite diário por plano). Vídeo fica indisponível, dito na tela, porque o OpenRouter não tem API de vídeo estável.
- Busca: página Buscar e botão "Web" no chat, pelo Brave Search. Inclui negócios locais (usa 2 requisições). Respeita 1 req/s, teto diário por plano e `BRAVE_MONTHLY_LIMIT`.

## Tema

`theme.js` muda o matiz devagar (rosa, laranja, âmbar, verde, petróleo e volta, sem roxo). Com movimento reduzido fica rosa fixo.

## Visual "Arcade Noir", paleta de comandos e cor

- `skin.css` é a camada visual por cima de `app.css`: fundo quase preto com malha e grão, barra de navegação flutuante, botões com gradiente do matiz, títulos com rótulo `//`, cartões com marca de canto e abas em pílula.
- `cmdk.js`: paleta de comandos. Ctrl+K (ou Cmd+K) abre; digite para filtrar, setas e Enter escolhem, Esc fecha. Navega entre páginas, troca a cor ("Cor: Verde") e sai da conta. Fica desligada na tela de login.
- Aparência (Conta → Aparência): "Automática" deixa o matiz mudar sozinho; uma cor fixa (Rosa, Laranja, Âmbar, Verde, Petróleo) fica salva neste navegador (`localStorage`, chave `gz-hue`).
- Arquivo de design no Figma com a paleta por matiz, botão e cartão: "GeekZS Arcade Noir". O plano do Figma usado aceita só 1 modo por coleção, então cada matiz é um conjunto de variáveis separado.
- Não testado: OpenRouter e Brave reais (só com servidor falso), a cena 3D (a CDN do Three.js fica bloqueada onde testei) e as fontes da CDN.


## Conectar provedores de IA com um botão

- OpenRouter: botão "Conectar com OpenRouter" (OAuth PKCE). O OpenRouter pede permissão, volta para o site com um código e o servidor troca o código pela chave. O verificador PKCE fica só no servidor. Em produção defina `APP_URL` com o endereço https do site. Colar a chave à mão continua funcionando.
- 9router e ModelRouter: Conta → IA → Roteadores próprios. Informe URL base, chave (opcional no 9router) e o nome do modelo, e clique em Conectar. O servidor confere `GET <base>/models`; se não conseguir falar com o provedor, salva sem validar e avisa. Esses dois não têm fluxo de um clique confirmado, por isso o botão pede os dados.
- O ModelRouter não tem URL padrão: há mais de um serviço com esse nome, então o usuário informa o endereço que o serviço dele deu.
- Segurança: só https público. IPs privados, localhost, metadados de nuvem, usuário/senha na URL e redirecionamentos são recusados, e o endereço é conferido de novo a cada mensagem. Para um 9router local na mesma máquina do servidor, o dono liga `ALLOW_PRIVATE_PROVIDERS=true`.
- Com roteador ativo, o modelo é o que o usuário digitou; o catálogo por plano vale só para o OpenRouter. Imagens seguem pelo OpenRouter. O dono pode exigir plano mínimo para roteadores em `db.meta.settings.routerMinPlan` (`gratis` por padrão).
- Tipografia: texto em Figtree, títulos em Bricolage Grotesque, código em JetBrains Mono (Google Fonts). Rótulos em caixa de frase e números com algarismos alinhados.

## Visual sem efeitos de enfeite

A tela de entrada e o site usam cor sólida do matiz, superfícies lisas e bordas de 1px. Saíram: rede de pontos animada, brilho no cursor, fundo em malha, gradientes em botões e números, borda giratória nos painéis, texto "digitando" e a lista de etiquetas flutuantes. O login mostra só o título, uma frase e o símbolo do infinito em traço fino. A animação de abertura ainda existe e pode ser pulada.

## Abertura e movimento

A abertura (`boot.js`, Canvas 2D com projeção 3D própria, sem biblioteca) dura cerca de 5,6 s na primeira visita da sessão e 2,8 s nas seguintes. Um cometa desenha o infinito como curva 3D enquanto a câmera gira, três órbitas com satélites aparecem em profundidade, partículas convergem para a curva e uma onda de choque acende a marca. O nome entra letra por letra, as checagens reais (fontes, servidor, sessão, arena, novidades) aparecem no log e a tela abre em dois painéis. Dá para pular com o botão ou Esc. Em "animações reduzidas" ela não roda.

`motion.js` cuida do resto: inclinação 3D e luz que segue o mouse nos cartões, e revelação em cascata ao entrar numa tela. Só transform e opacity animam. Tempos: 160 ms (micro), 320 ms (padrão), 700 ms (cena). Se o aparelho não segura 40 fps, a abertura corta as partículas pela metade.

## Elenco multiverso, 3D parado e navegação

O elenco ganhou 34 personagens de outros universos (Naruto, Dragon Ball, One Piece, Marvel, DC, Star Wars, Harry Potter, Nintendo, Pokémon e mais), além dos 6 originais. Nome, universo e a frase de apresentação são fatos públicos. Atributos e golpes são regras do GeekZS. Os emblemas são esferas 3D originais com as iniciais, não retratos. A wiki e a arena têm filtro por universo. Os dados ficam em `lib/characters.js` (função `real`).

O volume 3D é estático: ícones inflados, letras e números com extrusão em camadas (`skin.css`, seção "3D cheio e parado"). Nada gira nem rola. Os textos sobre WebGL e cena 3D saíram da página.

A navegação nova (`nav.js`) tem ícones em azulejo 3D, indicador que desliza, menu "Mais" com teclado (setas, Esc, clique fora) e, no celular, uma folha com grade de atalhos.

## Chat, biblioteca e anexos
- `#/chat`: página própria. Histórico na lateral (busca, fixadas, grupos por data, renomear, apagar, prévia e contagem). Todo reabrir do site começa chat novo; o chat só é criado ao enviar a primeira mensagem. Reabrir pelo histórico restaura tudo.
- Anexos: imagem, áudio, vídeo, PDF, zip, Office e texto/código até 25 MB cada, cota de 250 MB por conta. Arquivos só abrem para o dono. Executáveis são recusados. Se o modelo escolhido não entende o tipo, o texto extraído (docx/pptx/xlsx/zip) vai como texto.
- `#/biblioteca`: gerações de imagem salvas (favoritar, baixar, apagar) e anexos com medidor de uso.
- A IA recebe um prompt de sistema com a OBJECTIVE, dono (Brenner Zarantonelli Da Silva), vice-dono (José Rodrigues), mapa das páginas e plano do usuário (`lib/hub.js`).

## Ao vivo e mensagens privadas
- `#/ao-vivo`: salas geral, arena, sugestões e avisos (só equipe escreve). Atualização por polling de 2,5 s, pausado com aba oculta (não é websocket).
- Regras fixas, não IA: 6 msgs/10 s, 500 caracteres, 1 link, sem repetição, sem caixa alta longa, sem duplicata em 30 s, palavras banidas editáveis.
- Moderação: apagar, silenciar (minutos), denunciar, avisos. Perm `live.moderate` (mod, admin) e `live.manage` (admin). Admin não silencia dono.
- `#/mensagens`: DM 1-a-1, não lida, visto, bloquear, denunciar. Equipe não lê DMs; a denúncia guarda só as últimas 15 mensagens.
- Painel admin, aba "Ao vivo": online, totais, salas, denúncias, silenciados, últimas mensagens, avisos.

## Elenco, amados, sobre, apresentação e downloads
- 30 personagens de anime (15 universos), emblemas originais, sem arte de terceiros.
- Botão Amar (até 12 por conta). Resumo do admin mostra os 12 mais amados, só dados reais.
- `#/sobre`, `#/apresentacao` (11 slides, setas/F/deslizar), `#/downloads` (PWA instalável, papéis de parede PNG gerados na cor atual). Não existe APK nem instalador de Windows ainda.
- Abertura mostra 9 verificações reais com tempo medido.

## Ainda não feito
Amizades, servidores de comunidade, feedback com votos, cargo vice, IA guardiã, eleição e skins, dashboard novo de dono/vice.

## Identidade visual v2 (laranja, verde, grafite)
- Base preto/grafite, laranja elétrico (`--pink` guarda o acento; nome mantido por compatibilidade), verde tecnológico `--green`, prata `--silver`. Rosa e roxo foram removidos.
- `theme.js`: automático oscila devagar entre laranja e âmbar; fixos: Laranja, Âmbar, Verde, Petróleo. Preferência antiga em rosa é ignorada.
- `skin.css`, bloco "SISTEMA GLASS v2": hierarquia sólido / vidro / flutuante, botões (reflexo no hover, pressão, `.is-loading`, desabilitado, foco verde), campos, abas, tooltip `[data-tip]`, menus, avisos, `.fab`, raridades `.rar` (comum a lendário) para armaduras e inventário futuros.
- Sem `backdrop-filter`: cai para superfície opaca (`@supports`). Qualidade Eco remove desfoque e reflexos. Movimento reduzido remove reflexos e deslocamentos.
- Ícones PWA reduzidos de 270 KB para 37 KB (paleta de 48 cores).
- Campanha de lançamento (duas artes 1080×1350) fica fora do pacote, em `campanha/`.

## Arena v2, vozes e imagens de personagens

- Combate (servidor) não mudou. O cliente (`views-play.js`, função `fight`) toca o log do servidor em sequência: ação, animação, fala, som e legenda. Uma voz por vez.
- Falas originais por personagem em `lib/voices.js` (entrada, ataque, vitória, derrota, provocação). Turno, especial, dano e interação vêm de tabelas por classe em `arena-audio.js`.
- Áudio (`arena-audio.js`): efeitos sintetizados por Web Audio (sem arquivos). Voz = arquivo do personagem se existir, senão voz sintetizada do navegador (pt-BR), senão só legenda. Painel: voz, efeitos, legendas, volume, repetir fala. Só toca depois de um clique (regra de autoplay).
- Arquivos opcionais por personagem, carregados sob demanda e com cache de 1 dia:
  - `assets/chars/<id>/portrait.webp` (ou `.png`) e `full.webp`
  - `assets/chars/<id>/voice/<categoria>-<n>.mp3` (ou `.ogg`); categorias: entrada, turno, ataque, especial, dano, taunt, vitoria, derrota, interacao
  - `GET /api/characters` informa em `art` o que existe de cada um.
- Estado atual: nenhum personagem tem imagem ou áudio próprio. Todos usam emblema original (cartão com monograma e símbolo do elemento) e voz sintetizada. Use só arte e áudio que você tenha direito de usar.

## Busca (Brave)
O erro HTTP 422 vinha de `country=br` e `search_lang=pt`. Agora: `country=BR`, `search_lang=pt-br`, `ui_lang=pt-BR`. Requisição recusada não gasta cota; o servidor registra o motivo e a tela mostra mensagem clara. Não testado com chave Brave real.

## Interface
Jornada da home com placas da marca (sem esferas), navbar com ícones proporcionais e dicas ao passar o mouse/foco, ranking vazio com estado honesto, fala na wiki em superfície escura.

## Lote 3: amigos, servidores, sugestões, vice e Guardião

- **Amigos** (`#/amigos`): pedido por nome, aceitar/recusar/remover, online agora, atalho para o chat privado. Pedido cruzado vira amizade. Limite 100 amigos, 30 pedidos pendentes.
- **Servidores** (`#/servidores`): o servidor oficial **OBJECTIVE** existe desde o primeiro boot e todo mundo já faz parte (cargo no servidor vem do cargo no site: dono, vice, admin, mod). Qualquer conta cria até 3 servidores (público ou só por código), canais `avisos` (só moderação escreve) e `geral`, dono promove mod, expulsa e bane; mod apaga mensagens. A equipe do site modera qualquer servidor.
- **Sugestões** (`#/sugestoes`): sugestão, problema ou elogio; voto único por conta, comentários, filtros, ordenação. Equipe (`feedback.manage`) muda status e responde. Sugestão marcada como "feita" rende 50 GC ao autor, uma única vez.
- **Cargo vice**: só o dono nomeia (aba Cargos). Tem tudo do admin mais aprovar pedidos, ver e confirmar pagamentos e desfazer auditoria. Executa ações sobre usuários direto, sem fila. Não cria dono nem vice, não altera outro vice nem donos. Não edita planos, preços/PIX, configurações nem modelos de IA (só dono).
- **Guardião** (aba no painel, permissão `guardian.view`): regras fixas, sem IA. Bloqueia mensagens com mais de um link, caractere repetido, caixa alta, repetição e termos proibidos (salas e servidores). 5 bloqueios em 10 minutos geram silêncio automático de 10 minutos; equipe fica isenta e pode liberar. Mostra contadores reais, quem mais foi bloqueado e os últimos eventos. A revisão por IA continua só para ações de administradores (`lib/security.js`).
- Código: `lib/social.js` (servidor), `views-social2.js` (telas). Testes: `lote3-test` cobre permissões, limites e o silêncio automático.

### Ainda não existe
Eleição, skins e editor de avatar, download de capturas do site, notificações de pedido de amizade fora da própria tela, convite de amigo para servidor, mensagens em tempo real por WebSocket (continua consulta curta).

- **Avaliação do site** (`#/sugestoes`): 1 a 5 estrelas e comentário opcional, uma avaliação por conta (editável). Média e contagem reais; sem avaliações mostra estado vazio. API: `GET/POST /api/ratings`.
