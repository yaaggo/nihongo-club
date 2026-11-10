# Auditoria do NihongoClimb — 10/11/2026

Referência: commit `b235ed6e34867577c28e475f0079f9a40564f885`, de 09/11/2026. Auditoria solicitada sobre o estado atual, incluindo as alterações recentes. Plano executável em [PLANO_ACAO_2026-11-10.md](PLANO_ACAO_2026-11-10.md).

## 1. Parecer

O aplicativo evoluiu bastante além do MVP descrito em parte da documentação. Há uma base funcional relevante: Hiragana completo, jornadas configuráveis, diferentes exercícios, caligrafia, revisões, flashcards adaptativos, três modos de duelo e quadros colaborativos com persistência. O código tem uma suíte extensa, regras de negócio isoladas e proteções competitivas importantes.

A prioridade agora é consolidar segurança e confiabilidade antes de ampliar o conteúdo. O achado mais urgente é uma conta administrativa em produção ainda com o hash da senha padrão da migração. Também foram reproduzidos localmente dois problemas de autenticação: cadastro aceita senha que o login recusa, e trocar a senha mantém outras sessões autenticadas.

Não há evidência nesta auditoria de invasão ou exploração por terceiros. Há condições vulneráveis confirmadas e riscos de implementação que precisam de tratamento. Testes passando não comprovam ausência de vulnerabilidades nem substituem validação em navegadores reais.

## 2. Escopo e limites

Foram revisados o histórico recente, estrutura do repositório, autenticação, APIs, jornadas, correção de exercícios, rankings/RP, revisões, flashcards, duelos, quadros, uploads, banco, migrações, testes, configuração e documentação. As guias de segurança e produção da versão instalada do Next foram consultadas em `node_modules/next/dist/docs/`.

O Supabase conectado `japanese-classes` foi identificado pela correspondência do esquema e das 40 migrações com o repositório. A inspeção remota foi somente leitura: metadados, advisors, permissões e consultas agregadas. Não foram alterados usuários, senhas, tabelas, políticas ou conteúdo de produção. A igualdade do hash administrativo com o seed foi consultada como booleano; hashes e credenciais não são reproduzidos neste relatório.

Os testes HTTP de cadastro e troca de senha usaram contas descartáveis no servidor local sem Supabase, com persistência em memória. O conteúdo do app não foi modificado para executar essas verificações.

**Limitação visual:** o navegador integrado falhou ao conectar a aba local em duas tentativas. A página de login respondeu HTTP 200, mas não houve inspeção visual atual em desktop/mobile. Responsividade, contraste, toque, leitor de tela, reprodução real de áudio e experiência com dois dispositivos permanecem pendentes. As capturas antigas em `docs/screenshots/` não foram tratadas como retrato atual.

Não foram medidos Core Web Vitals, latência de produção, custo real, comportamento sob carga ou recuperação de backup. Não houve auditoria de configuração da Vercel, inspeção de logs de incidentes nem teste invasivo contra produção. A ferramenta ai-memory não estava disponível; contexto histórico veio do Git e dos documentos locais.

## 3. Estado atual verificado

| Área | Situação observada |
|---|---|
| Stack | Next 16.4.3, React 19.3.0, TypeScript estrito, Tailwind 4, Supabase JS 2.118.0 |
| Repositório | 491 arquivos em `src`, incluindo 167 arquivos de teste; a execução padrão inclui também um teste em `scratch` |
| Banco remoto | 36 tabelas no schema `public`, todas com RLS habilitado; 40 migrações aplicadas, correspondentes às locais |
| Conteúdo remoto | 5 etapas cadastradas; somente Hiragana publicada; 28 módulos cadastrados, 26 publicados |
| Material | 162 registros de caracteres, 116 exercícios e 243 palavras; incluem estruturas legadas/submódulos, não equivalem a caracteres únicos |
| Exemplos | As 243 palavras têm romaji e exemplo preenchidos; isso não valida automaticamente a correção linguística |
| Adoção | 10 contas no banco, incluindo conta administrativa; tamanho atual pequeno, sem justificativa para uma reescrita por escala |
| Competição | Duelo de perguntas, KanaClimb, Karuta com desempate; classificações geral, de duelos, de estudos e por exercício |
| Colaboração | Quadros públicos e até 4 quadros salvos por pessoa; conteúdo comprimido em bucket privado |
| Sessões de exercícios | 351 registros expirados em `active_attempt_sessions`, aproximadamente 900.735 bytes de payload armazenado |

As mudanças de 07–09/11 incluem flashcards por módulo, quadros salvos, três modos de duelo, Karuta/jo-ken-pô, sinais Realtime, reformulações de rankings e cabeçalhos, revisões em Aprender, ranking por nível e atalho R. A documentação de arquitetura/roadmap ainda descreve partes do MVP anterior.

## 4. Validação executada

| Verificação | Resultado |
|---|---|
| `npm test` | **1.022 testes passando em 168 arquivos**; primeira execução concluiu em 274,27 s |
| `npx tsc --noEmit` | Passou |
| `npm run build` | Passou fora do sandbox; compilação, checagem TypeScript e geração de páginas concluídas |
| Build dentro do sandbox | Falhou ao criar junction do `sharp` por acesso negado no Windows; restrição ambiental, não falha demonstrada do código |
| `npm run lint` | **Falhou: 1 erro e 30 avisos** |
| ESLint diretamente sobre `src` e configs | Reproduziu o erro; diagnóstico local em `scratch/audit-2026-11-10-eslint.json` |
| `npm audit --json` | 8 pacotes afetados em severidade moderada, na cadeia ESLint/typescript-eslint/minimatch; nenhum alto/crítico informado |
| Advisors de segurança | 12 ocorrências informativas de RLS sem política; compatíveis com tabelas deliberadamente exclusivas do servidor |
| Advisors de desempenho | 7 FKs sem índice de cobertura, 1 aviso de avaliação de `auth.uid()` por linha, 22 tabelas de backup sem PK e 9 índices sem uso observado |
| HTTP local | Login carregou com 200; os dois problemas de senha/sessão abaixo foram reproduzidos |

Os 8 pacotes do npm refletem a propagação de um advisory de `minimatch`, não oito falhas independentes do app. O resultado sugeria inclusive trocar `eslint-config-next` para outra major; não executar correção forçada sem avaliar compatibilidade. Referência retornada pelo registro: [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249).

As views de ranking remotas usam `security_invoker=true`. A consulta de funções no schema `public` não encontrou funções executáveis por `anon`. `users` possui RLS e não tem política de leitura pública. Não foi encontrado usuário sem perfil no snapshot remoto.

## 5. Achados priorizados

Prioridades: **P0** agir imediatamente; **P1** corrigir na próxima entrega de estabilização; **P2** melhoria relevante após os itens urgentes; **P3** evolução planejada. “Confirmado” significa observado no código ou reproduzido; impactos dependentes de ambiente são explicitados.

### A01 — P0 — Conta administrativa com credencial padrão em produção

**Confirmado no banco remoto.** A conta `admin` ainda tem exatamente o hash provisionado por `20261102192000_seed_admin_user.sql`. O código identifica administradores pelo nome reservado em `src/lib/auth/admin.ts`; portanto essa conta tem acesso administrativo. Não foi tentado login em produção.

**Ação:** substituir a credencial por segredo exclusivo; invalidar sessões anteriores; retirar credenciais fixas do provisionamento de novos ambientes. Auditar acessos administrativos recentes e documentar criação segura de administradores. Como as sessões atuais não têm revogação individual, apenas trocar a senha não resolve A03. Uma rotação de `AUTH_SECRET` encerra todas as sessões, devendo ser coordenada caso seja a medida imediata escolhida.

**Aceite:** banco novo não cria conta com senha conhecida; senha anterior não autentica; sessões anteriores deixam de acessar `/api/admin/*`; verificar registros de acesso sem presumir comprometimento.

Evidências: `supabase/migrations/20261102192000_seed_admin_user.sql:8`, `src/lib/auth/admin.ts:4`, consulta remota de igualdade de hash.

### A02 — P1 — Login e cadastro sem limite de tentativas

**Confirmado no código.** As rotas não implementam limitação de tentativas. `scryptSync` executa trabalho de CPU na thread de atendimento. A troca de senha tem um limitador por processo, que não representa um limite compartilhado entre instâncias.

**Ação:** aplicar limites persistentes por conta e origem, com resposta 429 e espera progressiva; limitar cadastro e operações caras. Adotar hashing assíncrono com controle de concorrência. Validar se há proteção adicional na hospedagem, que não foi inspecionada.

**Aceite:** tentativas distribuídas entre duas instâncias respeitam o mesmo limite; login normal continua possível; falha do serviço de limitação tem comportamento definido; endpoints não registram senhas.

Evidências: `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`, `src/lib/auth/session.ts`, `src/app/api/profile/password/route.ts`.

### A03 — P1 — Troca de senha e logout não revogam tokens já emitidos

**Reproduzido localmente.** Duas sessões foram abertas para uma conta descartável. Após trocar a senha pela sessão A com HTTP 200, a sessão B continuou autenticada em `/api/auth/me`, também com HTTP 200. O token assinado dura 30 dias por padrão e não carrega uma versão de autenticação conferida no banco. Logout apenas expira o cookie do navegador atual.

**Ação:** adicionar versão de autenticação ou sessões persistidas revogáveis; definir “sair desta sessão” e “sair de todos os dispositivos”. Incrementar a versão ao trocar senha e em resposta a incidente.

**Aceite:** token anterior à troca de senha recebe 401; sessões revogadas não entram em rotas administrativas; comportamento da sessão que iniciou a troca é explícito e testado.

Evidências: `src/lib/auth/session.ts`, `src/lib/auth/get-user.ts`, `src/app/api/profile/password/route.ts`, `src/app/api/auth/logout/route.ts`.

### A04 — P1 — Cadastro aceita senha incompatível com o login

**Reproduzido localmente.** Cadastro com 257 caracteres retornou 200 e criou sessão. Login com a mesma senha retornou 400. `validatePassword` impõe mínimo, mas o login e a troca de senha impõem máximo de 256.

**Ação:** centralizar os limites e tipos de senha nas três operações e no formulário. Validar também `confirmPassword` e `displayName`; atualmente um `displayName` de tipo incorreto pode causar erro interno em `.trim()`.

**Aceite:** senha aceita no cadastro é aceita pelo login; valores no limite e acima dele têm respostas previsíveis; payload inválido retorna 400 e não cria usuário parcialmente.

Evidências: `src/lib/auth/session.ts:45`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/login/route.ts`, `src/lib/db/index.ts` (`createUser`).

### A05 — P1 — Mensagens dos quadros não têm identidade confiável

**Confirmado no código; alcance remoto depende do acesso público do Realtime.** O canal `board:<id>` é aberto com chave pública, sem `private: true` nem token individual. O cliente confia em `message.by`, `item.author` e `message.user`. Até a autorização de uma mensagem de moderação compara um campo do payload com o id do dono. Conhecer o id da sala e conseguir conectar ao canal permite forjar a identidade apresentada nessas mensagens. RLS em `boards` não autentica automaticamente o Broadcast.

**Ação:** definir autorização de canais e identidade validada pelo servidor. O cookie próprio atual não se converte automaticamente em JWT aceito pelo Supabase. Escolher emissão de credenciais compatíveis com escopo da sala ou transporte autenticado pelo backend; validar os schemas e limites de mensagens. Mensagens de moderação devem refletir decisões do servidor. Nos sinais de duelo, limitar nudges para evitar consultas provocadas em excesso.

**Aceite:** cliente sem credencial da sala não lê nem transmite; usuário expulso perde acesso; falsificar `by` não apaga nem modera o quadro; remontagem de chunks tem limites de memória, quantidade e tamanho. A opção “Allow public access” de produção ainda precisa ser conferida.

Evidências: `src/lib/boards/transport.ts:57`, `src/components/boards/BoardRoom.tsx` (recepção de mensagens), `src/lib/duels/signal.ts`. Base técnica: [autorização do Supabase Realtime](https://supabase.com/docs/guides/realtime/authorization).

### A06 — P1 — Verificadores locais permitem automatizar respostas do ranking individual

**Confirmado no desenho dos dados enviados.** `toClientQuestion` envia hashes determinísticos de respostas e, em questões digitadas, resposta reversível com chave fixa. A própria implementação reconhece que não são um mecanismo de segurança. Alternativas podem ser testadas contra hashes; a resposta selada pode ser aberta. O servidor continua corrigindo, mas isso não prova que a resposta veio do aluno.

**Ação:** manter feedback local no treino e separar tentativas competitivas, com serializador e protocolo adequados. O duelo de perguntas já usa `publicQuestion`, removendo os verificadores, e serve de referência. Definir o nível de integridade pretendido: não prometer impedir bots em modalidades cujo alvo precisa estar visível, como KanaClimb e Karuta.

**Aceite:** payload competitivo de perguntas não contém hashes nem resposta selada; repetir/reordenar resposta não pontua novamente; tempo permanece do servidor; treino mantém retorno rápido.

Evidências: `src/lib/exercises/answers.ts:52`, `src/lib/exercises/generator.ts:80`, `src/app/api/exercises/[id]/start/route.ts`, `src/lib/duels/rules.ts:19`.

### A07 — P1 — Conclusão de exercício não é recuperável após resposta perdida

**Confirmado no fluxo.** O endpoint persiste a tentativa, remove a sessão ativa e depois busca ranking e composição de conclusão. Se uma operação posterior falhar ou a resposta se perder, o resultado já pode estar salvo, mas a repetição não encontra sessão ativa. `finishExerciseAttempt` protege contra dupla atualização, porém não devolve o resultado já gravado como resposta idempotente. O início também cria tentativa e sessão em operações separadas.

**Ação:** conclusão transacional e idempotente, com resultado recuperável por id da tentativa e usuário. Separar a gravação essencial da leitura de ranking; falha de ranking não deve transformar conclusão gravada em erro de conclusão. Tratar tentativa sem sessão após falha de início.

**Aceite:** perder a resposta HTTP e reenviar devolve o mesmo resultado, sem duplicar RP; falha após a gravação não exige refazer a atividade; tentativas concorrentes têm um único resultado oficial.

Evidências: `src/app/api/exercises/[id]/finish/route.ts:36`, `src/lib/db/index.ts:395`, `src/lib/exercises/active-sessions.ts`.

### A08 — P1 — Gate de qualidade não está limpo nem automatizado no repositório

**Confirmado.** ESLint falha em `src/lib/db/index.ts:170` com `@next/next/no-assign-module-variable`; há 30 avisos. Não há workflow em `.github` nem suíte E2E declarada em `package.json`. A documentação confirma que o workflow anterior foi removido. Regras de proteção e checks externos do GitHub não foram inspecionados.

**Ação:** corrigir o erro, classificar os avisos e criar CI para lint, tipos, testes e build com ambiente de teste isolado. Integrar E2E aos fluxos críticos após a estabilização. Separar testes puros de testes que precisam de jsdom; o ambiente DOM foi criado 168 vezes na execução padrão. Excluir explicitamente `scratch` da descoberta de testes, pois o resultado atual inclui um teste de preview fora de `src`.

**Aceite:** checks reproduzíveis e obrigatórios antes de integrar; falha de lint bloqueia a entrega; nenhum check usa banco de produção; suíte oficial não depende de artefatos temporários.

Evidências: `eslint.config.mjs`, `vitest.config.mjs`, `package.json`, `src/lib/db/index.ts:170`.

### A09 — P2 — Tentativas e perfis têm leitura anônima mais ampla que a API do app

**Confirmado nos grants e políticas remotos.** `profiles`, `exercise_attempts` e `stage_challenge_attempts` têm SELECT permitido para `anon` com `USING (true)`. Isso inclui tentativas em andamento e horários; o schema de perfis também inclui papel e metadados. Os rankings não precisam necessariamente expor toda essa base. Não foi identificado acesso anônimo ao hash de senha.

**Ação:** definir quais campos são públicos e expor DTOs/views mínimos ou somente APIs autenticadas. Revogar permissões desnecessárias nas tabelas privadas. Conteúdo didático público pode continuar público se isso for intencional.

**Aceite:** acesso com chave pública só retorna o contrato público definido; consultas diretas não revelam histórico completo privado. Não criar políticas permissivas apenas para eliminar os avisos de RLS sem política: essas tabelas são deliberadamente do servidor.

Evidências: `supabase/migrations/20261102120300_initial_schema.sql`, políticas/grants remotos. Referência: [RLS do Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

### A10 — P2 — Consulta de username interpreta `_` e `%` como curingas

**Confirmado no código e na semântica SQL.** `getUserByUsername` usa `.ilike('username', normalized)`. `_` é permitido no cadastro e representa um caractere em ILIKE. A expressão `'auditxuser' ILIKE 'audit_user'` foi confirmada como verdadeira no PostgreSQL. Consultas podem selecionar outra conta, rejeitar um nome disponível ou retornar múltiplos resultados. Isso não dispensa a senha nem constitui bypass de autenticação demonstrado.

**Ação:** armazenar identidade normalizada com unicidade sem diferenciar maiúsculas/minúsculas e consultar por igualdade literal. Criar usuário e perfil na mesma transação; hoje são dois inserts, embora não existam órfãos no snapshot atual.

**Aceite:** `audit_user` e `auditxuser` são identidades distintas; variações de caixa seguem a regra definida; cadastro concorrente retorna conflito coerente e não deixa usuário sem perfil.

Evidências: `src/lib/db/index.ts:197` e `createUser`, consulta SQL de comparação literal.

### A11 — P2 — Guardas de entrada variam entre APIs

**Confirmado.** Duelos verifica origem, Content-Type e corpo por streaming, mas login/cadastro e várias rotas usam `request.json()` sem limite equivalente. Uploads verificam Content-Length e tamanho do arquivo após parse; Content-Length pode estar ausente. Proteções da hospedagem não foram medidas. Cookies SameSite=Lax oferecem proteção parcial e não substituem um contrato uniforme de mutações.

**Ação:** compartilhar validação de origem, formato, tamanho real do corpo e erros; limitar strings antes de operações caras; separar 400, 401, 403, 409, 413 e 503. Definir headers de segurança no projeto/hospedagem, incluindo proteção contra enquadramento e política de conteúdo compatível com o app. Testar implantação gradual de CSP.

**Aceite:** corpo sem Content-Length não contorna limite; JSON malformado não retorna erro interno; origem indevida não executa mutação; uploads válidos seguem funcionando.

Evidências: `src/app/api/duels/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/profile/update/route.ts`, `src/app/api/profile/avatar/route.ts`, `next.config.ts`.

### A12 — P2 — Quadros salvos usam eleição e sobrescrita sem versão no servidor

**Risco de concorrência confirmado na implementação, sem perda de dados reproduzida.** O navegador escolhe quem salva; o backend aceita gravação de diferentes participantes autorizados e sobrescreve um único arquivo. Não há versão esperada/compare-and-swap nem histórico de revisões. Duas telas com estados diferentes podem sobrescrever o conteúdo. A lotação também usa leitura seguida de upsert; duas entradas simultâneas podem exceder o limite. Moderações concorrentes regravam arrays lidos antes da alteração.

**Ação:** introduzir versão de documento e concessão de escrita validada no servidor, ou operações convergentes se necessário; manter cópias recuperáveis. Tornar admissão e alterações de moderação atômicas. Não é necessário migrar para um CRDT completo antes de medir a necessidade.

**Aceite:** gravação atrasada não substitui versão nova silenciosamente; restauração funciona; limite de pessoas resiste a entradas simultâneas; mute/kick concorrentes preservam ambas as decisões.

Evidências: `src/components/boards/BoardRoom.tsx` (autosave), `src/lib/boards/service.ts` (`saveBoardContent`, `joinBoard`, `moderateBoard`).

### A13 — P2 — Há leituras repetidas nas APIs e agregações que crescem com o histórico

**Confirmado no código; impacto não medido.** `completedDuelModules` calcula progresso por módulo e é chamado em comandos de entrada na fila. Os helpers dependem de `React.cache`, cuja deduplicação por renderização não deve ser presumida em Route Handlers; o próprio projeto já tem um helper de lote para esse contexto. Rankings adicionais carregam resultados/tentativas em páginas de 1.000 para agregar em JavaScript. `personalDuelStats` percorre o histórico global para responder estatísticas individuais. `students()` não pagina perfis.

**Ação:** buscar o snapshot de progresso uma vez por operação, consolidar estatísticas em SQL/RPC e paginar perfis. Medir número de consultas e p95 antes/depois. O coordenador único de duelos funciona com controle de versão, mas toda alteração disputa o mesmo documento; particionar por partida apenas quando carga justificar.

**Aceite:** entrada no duelo tem número limitado de leituras independentemente dos 26 módulos; estatística pessoal não baixa todo o histórico global; testes com mais de 1.000 perfis/resultados não truncam classificação.

Evidências: `src/lib/duels/service.ts:22`, `src/lib/journey/service.ts:15`, `src/lib/journey/config.ts:32`, `src/lib/ranking/boards.ts`, `src/components/duels/DuelArena.tsx`.

### A14 — P2 — Falhas de persistência podem parecer sucesso ou ausência de dados

**Confirmado.** Flashcards atualizam estatísticas locais e enviam resultado sem conferir `response.ok`; falhas são ignoradas. Parte dos serviços devolve zero/vazio quando o banco falha, e o lobby de quadros pode renderizar listas vazias após erro. `getCurrentUser` trata falha de banco como ausência de usuário, podendo levar a login durante indisponibilidade.

**Ação:** diferenciar “vazio”, “carregando”, “indisponível” e “sessão expirada”. Usar fila/reenvio idempotente para flashcards, com identificador de revisão. Validar no servidor se a palavra pode ser revisada por aquele aluno; hoje o serviço verifica apenas se a palavra existe e aceita `correct` informado pelo cliente, sem deduplicação de rodada.

**Aceite:** resposta 500 não desaparece silenciosamente; reconexão sincroniza uma vez; reiniciar a tela preserva estatísticas confirmadas; indisponibilidade de perfil não é apresentada como senha inválida.

Evidências: `src/components/flashcards/FlashcardsStudy.tsx:180`, `src/lib/flashcards/service.ts`, `src/lib/auth/get-user.ts`, `src/app/quadros/page.tsx`.

### A15 — P2 — Retenção e manutenção de dados precisam de rotina

**Confirmado no snapshot remoto.** As 351 sessões de exercícios armazenadas estão expiradas. O código filtra por validade, mas não há limpeza remota periódica versionada encontrada. O banco possui schema `reset_backup_20261106`; os 22 avisos de ausência de PK se referem a cópias de backup, não às tabelas operacionais. Imagens de perfil usam nomes novos sem remoção das anteriores nesse fluxo.

**Ação:** estabelecer retenção de sessões, tentativas abandonadas, backups temporários e mídia órfã; executar limpeza em lotes com métricas. Definir backup recuperável e ensaiar restauração. Não apagar backups nem remover índices por um advisory isolado.

**Aceite:** sessões expiradas saem após prazo documentado; histórico útil e RP permanecem íntegros; restauração é demonstrada; volume de mídia órfã é monitorado.

Evidências: `src/lib/exercises/active-sessions.ts`, `src/lib/profile/media.ts`, snapshot remoto e advisors.

### A16 — P2 — Acessibilidade tem lacunas objetivas

**Confirmado por inspeção estática; validação assistiva pendente.** O caça-palavras usa células `span` com seleção por pointer, sem navegação/seleção equivalente por teclado. Inputs de login/cadastro dependem de placeholder, sem label explícita. Vários diálogos usam `aria-modal`, mas isso por si só não implementa contenção/restauração de foco. Há boas bases existentes: estados anunciados, `lang="ja"`, foco visível e estilos de redução de movimento em diversos componentes.

**Ação:** seleção do caça-palavras por setas/Enter/Escape, labels persistentes, associação de erros e gestão de foco dos modais. Validar tamanho de alvos, contraste, zoom 200%, teclado virtual e telas pequenas. `ViewportFit` usa escala CSS; seu efeito na legibilidade e área tocável precisa ser medido.

**Aceite:** fluxo principal realizável sem mouse; foco não escapa do modal nem se perde ao fechar; formulário e erros têm nomes acessíveis; nenhuma ação essencial fica inacessível com zoom/teclado virtual.

Evidências: `src/components/exercises/WordSearchAnswer.tsx:119`, `src/components/auth/LoginForm.tsx`, `src/components/auth/RegisterForm.tsx`, `src/components/leaderboard/RankUpCelebration.tsx`, `src/components/exercises/ViewportFit.tsx`.

### A17 — P2 — Áudio competitivo e fallback dependem do ambiente

**Dependência confirmada; sincronização real não medida.** O app combina voz do navegador e proxy para `translate.google.com/translate_tts`. Há timeout, cache e fallback, o que é positivo, mas o endpoint usado não tem contrato de disponibilidade documentado no projeto. Karuta agenda leitura pelo horário do servidor e antecipa o texto em 1,1 s; isso não garante que cada dispositivo baixou/decodificou áudio e liberou reprodução antes da largada.

**Ação:** gravar/cachear áudios do conteúdo estável ou adotar serviço com contrato definido; verificar áudio disponível antes de declarar o jogador pronto. Oferecer diagnóstico/repetição de áudio e comportamento justo para falha. Rever claims de leitura “no mesmo instante” até medi-los.

**Aceite:** testar Chrome, Edge, Firefox e Safari, incluindo celular, sem voz japonesa instalada, primeira interação, rede lenta e bloqueio do provedor; nenhum jogador é penalizado por começar sem áudio funcional.

Evidências: `src/app/api/audio/tts/route.ts`, `src/lib/audio/speech.ts`, `src/components/duels/karuta/KarutaArena.tsx:57`, `src/lib/duels/types.ts:35`.

### A18 — P2 — Observabilidade e documentação ficaram atrás do produto

**Confirmado no repositório.** Há Analytics de visitas e logs em console, mas não foi encontrada instrumentação dedicada para falha de conclusão, perda de áudio, sincronização ou p95 de duelo. `ROADMAP.md` ainda registra 27 testes/5 arquivos e trata várias linhas de Hiragana como futuras; `ARCHITECTURE.md` contém árvore de rotas antiga e referências visuais divergentes. README menciona workflow de migrações, enquanto o guia de deploy diz que foi removido. O guia ainda destaca `avatars`, embora o fluxo atual use `profile-media`; o bucket antigo remoto está sem limites de MIME/tamanho configurados.

**Ação:** registrar métricas e erros por operação com identificador de correlação, sem respostas pessoais/credenciais. Atualizar arquitetura, roadmap e deploy a partir do código e migrações atuais. Conferir a semântica de seed do comando instalado, em vez de afirmar que qualquer `db push` sempre executa o seed. Diferenciar documentação atual e planos históricos.

**Aceite:** erro do aluno é rastreável até a operação; painéis mostram falhas de save/conclusão/áudio e latência; uma instalação limpa seguindo o guia funciona; documentação distingue estado atual de próximos passos.

Evidências: `src/app/layout.tsx`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DEPLOYMENT.md`, `README.md`, `src/lib/profile/media.ts`.

## 6. Pontos fortes a preservar

- Correção oficial e tempo no servidor; tentativas de conclusão usam condição de status, reduzindo dupla atualização.
- Duelo de perguntas com allowlist de payload, sem verificadores de resposta do treino; participante autenticado e controle de aba.
- Estado durável de desafios, commits com controle de concorrência e migrações testadas com PostgreSQL embutido.
- Regras puras para desbloqueio, aprovação final de 90%, rankings, revisões e geração de exercícios.
- Conteúdo separado da apresentação; 243 palavras com exemplos; revisão linguística automatizada de partes do material.
- Upload atual reencoda imagem com `sharp`, limita pixels e bytes; bucket `profile-media` restringe tipo e tamanho; bucket dos quadros é privado.
- Limite de quadros salvos também garantido por trigger e lock no banco.
- Paginação já aplicada a várias leituras de tentativas e conteúdo congelado/cacheado em produção.
- Identidade visual e componentes de pergunta/cabeçalho compartilhados; políticas de movimento reduzido já presentes em várias telas.

## 7. Melhorias de produto e aprendizagem

Estas são oportunidades, não defeitos comprovados. A prioridade deve ser validada com quem usa o app.

| Oportunidade | Razão e entrega sugerida | Como avaliar |
|---|---|---|
| Sessão diária curta | Flashcards já priorizam erros e vencimentos, mas uma rodada inclui todo o baralho. Oferecer objetivo de 5–10 minutos e limite de palavras, mantendo modo livre | Início/conclusão da sessão, retorno em 7 dias e palavras retidas após intervalo |
| Aprendizagem e competição com objetivos claros | Preservar RP/duelos e apresentar reforço dos pontos fracos sem exigir recorde de velocidade para toda experiência | Conclusão por etapa, repetição por erro e abandono; feedback dos iniciantes |
| Revisão por dificuldade concreta | Gerar reforço dos pares confundidos e erros recentes, em vez de depender só da conclusão do módulo | Acerto por kana/par antes e depois da revisão, com intervalo real |
| Progresso legível | Explicar aprovação de 90%, ranking de 100%, RP suspenso e recuperação no lugar onde a decisão acontece | Menos dúvidas/retentativas sem entendimento; taxa de recuperação de revisão |
| Caligrafia com ajuda opcional | Hoje basta haver traço em cada fase. Acrescentar ordem de traços, sobreposição e feedback formativo opcional | Utilidade relatada e legibilidade; evitar reprovação automática por avaliação frágil |
| Continuidade entre dispositivos | Recorde do treino KanaClimb fica no localStorage e não é separado por conta na chave atual. Vincular recordes ao aluno e ao banco se isso fizer parte da promessa do produto | Alternar contas e dispositivos sem misturar ou perder recordes |
| Piloto de Katakana | É a próxima expansão natural depois de estabilizar a base. Implementar um módulo completo com exemplos e áudio antes de duplicar toda a jornada | Sucesso do piloto, revisão pedagógica e compatibilidade do gerador/RP |
| Ferramentas de professor | Papel já existe; evoluir para turmas/atividades e dificuldades agregadas se houver demanda | Uso por professores e decisões de ensino apoiadas pelos dados |

## 8. Pendências para concluir a validação operacional

1. Teste visual atual em 360, 390, 768 e 1440 px, orientação horizontal e zoom 200%.
2. Jornada de aluno novo até concluir Vogais; revisão vencida; perfil; flashcards; retomada após falha de rede.
3. Duas pessoas em dispositivos diferentes nos três modos de duelo, com latência assimétrica, queda/reconexão e áudio bloqueado.
4. Quadro salvo com duas abas e dois usuários, conflito de gravação, restauração e expulsão real de canal.
5. Conferir deploy, região/latência, headers, limites Realtime e dados de Web Vitals da hospedagem.
6. Testar restauração em ambiente isolado e confirmar configuração de backup/retencão.

O plano associado transforma esses pontos e os achados em entregas com dependências e critérios de aceite.
