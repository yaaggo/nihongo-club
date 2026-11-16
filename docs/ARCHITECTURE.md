# Arquitetura — NihongoClimb

Estado do código em 10/11/2026. Consulte [implementação](IMPLEMENTACAO_2026-11-10.md) para distinguir código validado localmente de implantação/ensaios pendentes.

## Componentes e limites

Next.js 16.4.3 App Router, React 19.3.0, TypeScript estrito e Tailwind 4. A interface é em português, com `QuestionStage` compartilhado para exercícios. O conteúdo é um catálogo carregado pelo servidor em `src/lib/content`, ampliado por migrações: 26 módulos disponíveis de hiragana, 243 palavras e três modos de duelo. Katakana e outras etapas ainda são expansão planejada.

```mermaid
flowchart LR
  UI[Interface React] -->|cookie HttpOnly| API[Route Handlers Next.js]
  API -->|service role| DB[(PostgreSQL privado)]
  API --> Storage[Storage: perfil e revisões de quadro]
  API -->|JWT de sala e sessão| UI
  UI -->|canais privados por remetente| RT[Supabase Realtime]
  RT -->|políticas de autorização| DB
```

O navegador não recebe service role nem segredo de assinatura. Todas as leituras privadas passam pelo servidor e sua autorização. RLS sozinha não representa o login próprio: não há correspondência automática entre cookie do app e Supabase Auth. A chave pública lê apenas conteúdo publicado e participa de canais autorizados por JWT curto.

## Organização

| Diretório | Responsabilidade |
|---|---|
| `src/app/api` | Autenticação, validação e contratos HTTP |
| `src/lib/auth` | Cookies v2, sessões revogáveis, scrypt assíncrono, limites compartilhados |
| `src/lib/http` | Origem, Content-Type, parse e limite real de corpo transmitido |
| `src/lib/content` | Catálogo pedagógico e repositório de conteúdo |
| `src/lib/journey` | Configuração, desbloqueio, etapas e snapshot de progresso |
| `src/lib/exercises` | Geração, correção, sessões ativas e recibos de conclusão |
| `src/lib/ranking`, `src/lib/reviews` | RP, recordes, suspensão e recuperação |
| `src/lib/duels` | Coordenador versionado e regras de Quiz, Karuta e KanaClimb |
| `src/lib/boards` | Presença, moderação, validação de mensagens, canais e revisões |
| `src/lib/flashcards` | Seleção de palavras, correção e fila de revisão |
| `src/lib/profile` | Estatísticas, presença e processamento de mídia |
| `src/lib/db` | Acesso ao banco e fallback demonstrativo em memória |
| `src/lib/observability.ts` | Diagnóstico por operação sem payloads pessoais |
| `supabase/migrations` | Histórico SQL; usar CLI instalada para criar migrações |

## Identidade

`users.username_normalized` é único e usa igualdade literal, inclusive underscores. Conta e perfil são criados na mesma transação. Senhas possuem limites compartilhados entre formulários/rotas; hashing e conferência scrypt são assíncronos, com concorrência e fila limitadas. Limites de tentativa usam buckets atômicos no PostgreSQL e chaves HMAC; IP só é confiável quando fornecido pela infraestrutura reconhecida.

O cookie assinado tem identificador de sessão v2, criação e expiração. A requisição consulta a sessão revogável e o perfil atual. Trocar senha faz CAS do hash, revoga sessões e abre outra para o dispositivo atual. Logout revoga o identificador atual; sair de todos os dispositivos revoga todos. Uma falha de consulta não vira sessão válida nem logout aparente: operações atualizadas apresentam erro temporário.

A administração continua identificada pelos nomes reservados `admin`/`adm`; os cargos de professor/aluno são campos do perfil. Provisionamento usa terminal com entrada oculta, sem senha administrativa fixa funcional em produção após as novas migrações.

## Exercícios, revisão e competição

Perguntas completas e respostas aceitas ficam no servidor. O serializer competitivo usa allowlist e remove hashes, pares verificadores e gabarito selado. Alunos em exercícios com resultado oficial enviam cada resposta antes do feedback; o servidor registra a escolha de forma ordenada e idempotente. Desafios/Modo Tempo também aguardam correção do servidor. Treinos e laboratório podem manter verificadores para feedback local, sem prometer proteção contra automação.

Conclusão oficial usa lock da sessão, registra resultado/etapa e grava recibo antes de excluir a sessão. Reenvios retornam o mesmo resultado, inclusive após perda da resposta. Apresentação de recompensa e ranking não devem apagar uma conclusão confirmada. A duração oficial parte dos horários do servidor; o contador visual é auxiliar.

Flashcards usam uma chave UUID por revisão. A fila persiste cada item separadamente no localStorage da conta, reenvia após reconexão e remove só após confirmação HTTP. O servidor valida palavra liberada e resposta efetiva, sem confiar no booleano de acerto do cliente. O recibo evita contabilização dupla. O localStorage é uma fila deste aparelho: bloqueio de armazenamento ou limpar dados do navegador limita sua durabilidade.

## Duelo

Um coordenador PostgreSQL com versão serializa transições, matchmaking e posse de aba. Os modos são Quiz (HP), Karuta (leitura/cartas e desempate) e KanaClimb (digitação). Polling HTTP é autoritativo; Realtime de duelo é um sinal para acelerar atualização. Duas telas não elegem o vencedor por mensagens entre si.

Karuta pré-carrega todas as pronúncias possíveis e pede testar/confirmar áudio antes de enviar `ready`. O texto da leitura chega pouco antes do instante marcado pelo servidor. Fonte externa de áudio, vozes e latência ainda impõem limites; a auditoria de dois navegadores/dispositivos continua necessária.

## Quadros

Os canais privados têm nome `board:SALA:VERSAO_DE_ACESSO:REMETENTE`. O JWT vincula sala, usuário, sessão e versão; INSERT só permite o próprio remetente, SELECT exige participação ativa e sessão vigente. O recebimento valida estrutura e substitui campos de identidade pelos do remetente do canal. Uma pessoa não consegue se passar pelo dono para moderar. Mute/kick alteram atomicamente a versão de acesso; o cliente renova membros e canais periodicamente.

Há limite de participantes garantido por lock na entrada. Quadros salvos possuem versão monotônica, arquivo gzip imutável por UUID e metadados no banco. `If-Match` detecta gravação atrasada; `Idempotency-Key` permite recuperar um save confirmado. As últimas dez versões são recuperáveis pelo dono. Storage e banco não compartilham transação: uploads sem metadados podem virar órfãos; o relatório de manutenção é somente leitura.

## Consultas e operação

Snapshots de jornada agrupam leituras de configurações, progresso, recordes e finais aprovados por operação, reutilizados em desbloqueio de duelo, flashcards e perfil. Rankings de duelo/estudo recebem agregados do PostgreSQL em vez do histórico completo. Leituras que precisam de todos os perfis ou registros usam páginas determinísticas, evitando o corte em 1.000 linhas. O painel administrativo ainda transfere histórico completo paginado e pode precisar de agregação/limite próprio com crescimento real.

`APP_METRICS=1` mede operações críticas, número de chamadas ao banco e duração, sem registrar payloads. Não existe ainda baseline de p95 em produção. Manutenção limitada remove sessões expiradas; mídia e backups exigem operação explícita.

A suíte oficial inclui somente `src/**/*.test.{ts,tsx}`. Há testes DOM, regras puras e PostgreSQL PGlite, inclusive replay completo de migrações, concorrência/idempotência e dump/restauração sintética. A CI roda lint sem avisos, tipos, testes e build. Ensaios reais de Realtime, mobile, zoom, navegadores e restauração de Storage complementam a suíte.

Detalhes de implantação, limitações e configuração ficam em [DEPLOYMENT.md](DEPLOYMENT.md). A auditoria original é um retrato anterior às correções e permanece em [AUDITORIA_2026-11-10.md](AUDITORIA_2026-11-10.md).

## Mapa de código: conteúdo, persistência e jornada

- `src/lib/content/data.ts` — etapas, módulos, caracteres, exercícios, desafios (adicionar conteúdo não exige mexer em páginas).
- `src/lib/db/index.ts` — persistência. `getProfileById`, `getExerciseLeaderboard`, `getStageChallengeLeaderboard` e `getCurrentUser` usam `react.cache` (dedupe por renderização). `getAllUserStats` roda em paralelo.
- `src/lib/journey/steps.ts` (regras puras de desbloqueio) e `service.ts` (`getCompletedSteps`, `completeStep`): níveis com exercício são derivados de tentativas com 0 erros; só Aprender/Escrita gravam em `module_step_progress`. Tela: `src/app/stage/[stageSlug]/module/[moduleId]/page.tsx` + `components/journey/JourneyMap.tsx`.

## Desempenho

Cada página dinâmica fazia ~6 consultas Supabase em sequência. Agora: dedupe com `cache`, `Promise.all`, `loading.tsx` com esqueleto. Se ainda lento na Vercel, alinhe a região da função com a do Supabase (`vercel.json` → `regions`).
- **Revisão de desempenho (06/11/2026), tudo sem mudança visual ou de recurso:** (1) a tela Aprender/Módulo fazia uma consulta por exercício (mais de 200) e O(módulos²) para o desbloqueio; agora `getUserPerfectBests` (melhor tentativa sem erros de todos os exercícios, paginada), `getAllStoredSteps` (via `getStoredSteps`), `getAllJourneyRows` (via `getPersistedJourneyConfig`/`getPersistedJourneyConfigs`) e `getUserById` são uma consulta por renderização (`cache`); **`cache` do React NÃO deduplica em rotas de API** (verificado), por isso `isModuleUnlocked` lê jornadas e melhores tentativas uma vez antes do laço. Teste: `db/__tests__/batched-queries.test.ts`. (2) `getContent()` (~170 KB baixados do banco a cada página) fica 30 s na memória do servidor em produção com Supabase (`lib/cache/ttl.ts`), é descartado quando o próprio processo grava (`save`/`remove`/`createModule`) e vem congelado (alterar o conteúdo lança erro); em outras instâncias uma edição do admin aparece em até 30 s. (3) Imagens: Torii, borboleta do silabário e moldura de conclusão eram PNGs de 0,6–1,8 MB, agora WebP (125/28/322 KB; diferença média de pixel ≤ 1/255). (4) Fontes japonesas em `weight: 'variable'` (uma família por fonte em vez de 3 pesos): a CSS das fontes caiu de ~570 KB para ~200 KB (gzip 200 → 69 KB) e cada página transfere ~130 KB a menos; as telas ficaram pixel a pixel iguais. (5) `/images/*` com `Cache-Control` de 1 dia + 1 semana de revalidação (`next.config.ts`); ao trocar uma imagem use nome novo. (6) Dashboard consulta ranking e duelos em paralelo.

## Estatísticas de visitas

- **Estatísticas do site**: `@vercel/analytics` (`<Analytics />` no fim do `<body>` de `layout.tsx`). Gratuito no plano Hobby, sem cookies, carrega de forma assíncrona e só existe na Vercel (`/_vercel/insights/script.js`; fora dela dá 404 inofensivo, sem erro de JavaScript). Para ver os números: projeto na Vercel → Analytics → Enable. Bloqueadores de anúncio podem esconder parte das visitas.

## Dívidas conhecidas

- `stroke_count` é o número de `<path>` enviados e a ordem das fases não é validada no servidor (só afeta o próprio usuário; é treino).
- Rascunho local perde para o desenho já salvo ao recarregar; `finishStroke` pode perder os últimos pontos; POST de conclusão do Aprender é fire-and-forget; `getWritingDrawings` esconde erro do Supabase; nó bloqueado do mapa sem `role`.
- `JOURNEY_STEPS` fixa os exercícios das vogais (generalizar por `module_id` ao criar o módulo 2).
- Jornada: mapa só em telas >= 16:10 (`.journey-map-svg`); senão lista.

## Guia de consulta (silabário), palavras repetidas (16/11/2026)

O banco ainda guarda as palavras dos módulos antigos `hiragana-combinacoes` e `hiragana-dakuten`, que a jornada e o admin escondem, ao lado das cópias dos submódulos (`-sub`, `-family`). とけい também está em dois módulos. Em 16/11/2026 eram 24 kana repetidos. A aba Palavras do silabário usa `syllabaryVocabulary` (`lib/content/syllabary.ts`): uma palavra por kana, aprendida se qualquer cópia for de módulo concluído. Antes, a palavra aparecia duas vezes e as duas cópias acendiam juntas. Os dados não foram apagados, porque o histórico pode referenciar as linhas antigas.
