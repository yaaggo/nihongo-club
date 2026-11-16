# Ranking e elos do NihongoClimb

## Estado da entrega (04/11/2026)

Implementação e migração remota em 04/11/2026. Após aprovação explícita do usuário, a migração foi aplicada no projeto Supabase vinculado `usfxddwlsytfravzwyff`. O arquivo local `20261104110106_competitive_ranking.sql` corresponde à versão registrada pelo MCP no histórico remoto. A aplicação permanece como alteração no workspace; o deploy do código é separado da migração.

Verificação remota: três jogadores classificados; nove tabelas de RP com RLS; zero funções críticas acessíveis a `anon`/`authenticated`; zero recompensas fixas duplicadas; zero divergências entre saldos e histórico. Reexecutar a sincronização concedeu zero RP adicionais. Os quatro perfis, 12 registros de progresso e 16 tentativas existentes foram preservados. Uma conclusão de módulo foi reconhecida. A consulta paginada foi testada usando `service_role`; os boards de recordes permanecem todos desativados.

Auditoria: Next.js 16.4.3, React 19.3, Tailwind 4; autenticação própria com cookie HTTP-only assinado, `users`/`profiles` existentes e Supabase acessado exclusivamente pelo servidor com `service_role`. Não há sessão Supabase Auth nem `auth.uid()` para o jogador. Por isso as tabelas novas são privadas e usam RLS e privilégios exclusivos do servidor. Não migramos a autenticação.

Conteúdo disponível: Vogais (`hiragana-vogais`), Linha K (`hiragana-linha-k`) e Linha S (`hiragana-linha-s`), sete etapas cada. Reutilizamos `module_step_progress`, `exercise_attempts`, `modules`, `stages`, `exercises`, `module_journey_configs` e os desenhos existentes. Nenhum módulo educacional foi criado ou renomeado.

## Arquivos principais

| Arquivo | Responsabilidade |
| --- | --- |
| `src/lib/ranking/config.ts` | 21 elos/divisões, faixas, requisitos, currículo e distribuição de RP |
| `src/lib/ranking/service.ts` | Consulta do snapshot global, paginação validada, fallback de desenvolvimento |
| `src/app/leaderboard/page.tsx` | Autenticação, ranking e preservação dos links antigos para rankings por módulo |
| `src/components/leaderboard/RankingScreen.tsx` / `.css` | Tela de Ranking atual, com as abas Geral, Duelo, Estudos e Tempo; substituiu `GlobalRanking.tsx` em 09/11/2026 (ver "Tela de Ranking") |
| `src/components/leaderboard/RankEmblem.tsx` | Imagens e fallback acessível |
| `src/components/leaderboard/RankingInfo.tsx` | Explicação sobreposta, seleção de elos e requisitos, sem expandir a página |
| `public/images/ranks/manifest.json` | Mapeamento dos arquivos originais para WebP e recortes |
| `scripts/prepare-rank-assets.mjs` | Normalização e otimização reproduzível dos 21 ícones |
| `src/lib/words/completion-proof.ts` | Prova assinada da prática guiada e validação de respostas no servidor |
| `src/components/words/WordsTutorial.tsx` | Envio das respostas concluídas, mantendo a prática existente |
| `src/app/stage/[stageSlug]/module/[moduleId]/words/page.tsx` | Emissão da prova vinculada ao usuário e módulo |
| `src/app/api/modules/[moduleId]/steps/[step]/complete/route.ts` | Rejeita conclusão de palavras sem prova válida |
| `src/lib/auth/session.ts` | Compartilha a obtenção segura do segredo de assinatura |
| `supabase/migrations/20261104110106_competitive_ranking.sql` | Persistência, concessão transacional, bônus, recordes, RLS e backfill |
| `src/lib/ranking/__tests__/` | Regras, autorização e testes PostgreSQL da migração |
| `src/components/leaderboard/__tests__/RankingScreen.test.tsx` | Interface, posição, paginação, requisitos e imagem ausente |
| `src/lib/words/__tests__/completion-proof.test.ts` | Adulteração, vínculo ao usuário/módulo, expiração e respostas inválidas |

PGlite é dependência **somente de desenvolvimento**, fixada em `0.5.15`; não há novo serviço pago nem dependência de execução no servidor de produção.

## Pontos e transações

`RP_BASE = fixed_earned - fixed_locked - review_held + competitive + records`

`RP_TOTAL = RP_BASE + global_bonus`

| Etapa real | RP único |
| --- | ---: |
| `learn` | 5 |
| `questions` | 15 |
| `writing` | 20 |
| `romaji` | 20 |
| `words` | 15 |
| `words_speedrun` | 20 |
| `summit` | 35 |
| Todas as etapas concluídas | 20 |
| Total de um módulo | 150 |

`sync_module_rp(user_id, module_id)` é a função central. Ela consulta evidências já persistidas, lê os valores de `rp_activities` e nunca recebe quantos pontos o jogador quer ganhar. Exercícios precisam de tentativa completa, zero erros e quantidade de respostas corretas suficiente. Etapas manuais usam o progresso validado pelo backend: escrita exige desenhos de todos os caracteres/fases; palavras exige a prova assinada e todas as respostas corretas. Introdução mantém a confirmação de estudo existente.

Gatilhos `AFTER INSERT` em `module_step_progress` e `AFTER INSERT OR UPDATE` em `exercise_attempts` sincronizam os pontos **na mesma transação** da evidência. Assim uma falha no RP também desfaz a escrita que o originou. Não é necessário adicionar uma segunda chamada de concessão a cada exercício. A conclusão de todas as atividades cadastradas cria `rp_module_completions` e o bônus único.

O índice parcial único `(user_id, source_key) WHERE component='fixed'` impede repetição de recompensas; um advisory lock transacional comum serializa mutações de RP, incluindo transferência de recordes e Top 3. Novas tentativas e requisições repetidas não pagam novamente. O saldo e o histórico permanecem coerentes mesmo com chamadas concorrentes. `rp_events` registra componente, origem, delta, data e metadados; a data original da primeira conclusão é preservada em `earned_at` no backfill para os desempates históricos.

As tabelas novas são `rp_tracks`, `rp_modules`, `rp_activities`, `rp_accounts`, `rp_events`, `rp_module_completions`, `rp_record_boards`, `rp_record_candidates` e `rp_records`. Todas têm RLS, privilégios revogados para `anon`/`authenticated` e acesso para `service_role`. As funções são `SECURITY INVOKER`, com `search_path` vazio, sem execução pública. Nenhuma tabela de autenticação é exposta.

O backfill passa pelos perfis e módulos reais, reaproveita conclusões existentes e é idempotente. Não reseta progresso, não remove usuários e não insere jogadores de exemplo. Contas administrativas `admin`/`adm` ficam fora da competição, seguindo a regra já usada pelos rankings de atividades.

## Ranking e Top 3

Ordenação: RP base decrescente, RP fixo conquistado decrescente, data em que o saldo-base foi alcançado crescente e UUID crescente. O bônus global **não** participa desses critérios. Primeiro, segundo e terceiro recebem 500, 350 e 200 RP enquanto mantiverem a posição. Perfis com base zero aparecem no ranking, mas só passam a receber bônus após a primeira conquista; um usuário novo começa em Bronze I com zero RP.

`refresh_global_rp()` concede e retira somente a diferença de bônus, atualiza saldos e gera eventos no mesmo commit da alteração de pontos. Não existe dependência de cron, Realtime ou tarefa paga. Criação/exclusão de perfis também atualiza os bônus. A conta do jogador existe desde a criação do perfil.

`get_global_ranking(user_id, page)` devolve Top 10/página, quantidade de participantes e posição individual fora do Top 10 **em um snapshot**. O banco ordena os saldos; a aplicação não baixa todos os perfis. O progresso educacional é agregado apenas para os dez perfis visíveis e o próprio jogador. Os índices cobrem ordenação de contas, histórico, evidências por usuário/exercício e conclusões.

Atualização sob demanda: cada navegação/recarregamento consulta um snapshot atual; `react.cache` elimina consultas duplicadas dentro da mesma renderização. Não há cache global de dados pessoais ou uma consulta periódica por cliente. Mudanças de RP ficam imediatamente consistentes no banco; uma página já aberta precisa de nova navegação/recarregamento para refletir mudanças de outros jogadores. O cálculo de posições ainda percorre os saldos dos participantes; se o volume crescer muito, considerar materialização de posições, medindo antes.

## Elos e requisitos

| Elo | I | II | III |
| --- | ---: | ---: | ---: |
| Bronze / ひよこ班 | 0 | 200 | 400 |
| Prata / 三日坊主 | 600 | 800 | 1.000 |
| Ouro / 門下生 | 1.200 | 1.400 | 1.600 |
| Platina / 中忍 | 1.800 | 2.400 | 3.000 |
| Diamante / 師範代 | 3.600 | 5.500 | 7.500 |
| Mestre / 日本人 | 10.000 | 13.000 | 17.000 |
| Nippon / 国語帝 | 21.000 | 25.000 | 29.000 |

Cada faixa termina imediatamente antes do próximo mínimo; Nippon III não tem teto. `classify` roda na renderização do servidor, é centralizada e recalcula promoção/regressão sem guardar um elo que possa ficar desatualizado. Pontos excedentes não desaparecem quando um requisito bloqueia o avanço.

Requisitos configurados em `requirements` no mesmo arquivo dos elos:

- Diamante I: 100% de Hiragana e Katakana.
- Diamante II / III: os dois silabários e 10% / 20% de Vocabulário, Gramática e Kanji.
- Mestre I / II / III: os dois silabários e 40% / 55% / 70% das três trilhas posteriores.
- Nippon I / II / III: os dois silabários, 80% / 90% / 100% dessas três trilhas e 50% / 75% / 100% de Leitura.

Percentuais avançados são uma escolha inicial configurável, pois o pedido não os fixou. O denominador é o currículo planejado completo (12/12/30/25/25/16 módulos), não apenas o conteúdo publicado. Duas conclusões de Hiragana não equivalem a 100%. Arredondamento para cima. A interface exibe quantos módulos faltam e não mostra badges N1–N5.

## Imagens

A tela global usa uma composição ajustada à altura da janela no desktop: tabela e três painéis ficam visíveis juntos, sem expandir a página. A verificação visual incluiu dez jogadores em 1671×941, 1366×768, 1280×720, 1024×768 e 1280×600. Em janelas baixas, os espaçamentos e elementos da tabela ficam mais compactos. No celular, os painéis continuam organizados verticalmente, sem rolagem horizontal.

O botão “i” abre um `dialog` nativo sobreposto, com seleção dos sete elos e suas três divisões; não expande o card nem a página. O fundo fica sem rolagem enquanto a janela está aberta. Fechar, clicar fora ou usar Escape restaura o estado anterior. Os requisitos educacionais pendentes usam essa mesma apresentação. A progressão mantém o rank atual no centro, mostra seu saldo real, diferencia o anterior/próximo com ícones atenuados e trata explicitamente o primeiro e o último rank.

Nesta revisão visual, os 48 testes focados em rankings passaram, incluindo abertura/fechamento da explicação, navegação entre elos por teclado, requisitos pendentes e as duas extremidades da progressão.

Todos os 21 ícones foram associados por elo/divisão, recortados pelas margens transparentes e centralizados em uma tela transparente de 320×320. O conjunto WebP soma aproximadamente 642 KiB; os PNG originais permanecem intactos na pasta fornecida. A variante extra de Nippon não substitui nenhuma das 21 divisões. Todas as apresentações usam `object-fit: contain`; erro de imagem mostra um escudo acessível.

Para refazer a otimização: `node scripts/prepare-rank-assets.mjs C:/Users/yagog/Desktop/rankings_separados`.

## Recordes e duelos

Infraestrutura pronta para bônus 20/40/60 RP por exercício e 100 RP por módulo. `claim_rp_record(attempt_id)` exige candidato verificado, sem marcação suspeita, board habilitado e tentativa completa, correta e vinculada ao exercício. Para recorde de módulo, a tentativa precisa ser do desafio final configurado. Menor tempo vence; empate mantém a conclusão anterior, com UUID da tentativa no último desempate. Melhorar o próprio recorde não concede bônus adicional. Troca de dono retira/concede o saldo e registra as duas mudanças atomicamente.

**Todos os boards permanecem desabilitados.** Não há integração automática do exercício com candidatos verificados nesta entrega. O tempo já é calculado no servidor, mas a arquitetura atual ainda aceita respostas de exercícios em lote e a prática guiada fornece modelos. Isso não permite validar competitivamente a interação humana ou impedir automação. Antes de habilitar recordes, implementar evidência temporal confiável por resposta, controles contra automação e produção de candidatos/rejeições auditáveis. O campo `suspicious_reason` guarda a justificativa de rejeição. Não habilitar um board só por ele possuir um tempo no banco.

`competitive`, `fixed_locked` e `recovery_state` estão reservados e protegidos por constraints em zero/`inactive`. Os duelos atuais são independentes do RP, sem apostas, transferências ou bloqueios; sua migração aditiva e validação estão descritas em [DUELS.md](DUELS.md). Uma futura economia competitiva exigirá decisão e migração próprias. A revisão de módulos utiliza o campo separado `review_held` e está descrita em [MODULE_REVIEWS.md](MODULE_REVIEWS.md); o histórico educacional e os desbloqueios são preservados.

## Configuração e ativação no Supabase

1. A migração de ranking já foi aprovada e aplicada no projeto vinculado `usfxddwlsytfravzwyff` em 04/11/2026. Não reaplicar manualmente o SQL de criação nesse banco.
2. Conferir o histórico remoto com `npm run db:status` e `npm run db:push:dry` antes de migrações futuras. O arquivo local usa a versão efetivamente registrada pelo MCP (`20261104110106`). Não executar `db:reset` em produção.
3. Manter `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `AUTH_SECRET` configurados no servidor Vercel. O segredo de autenticação deve ter pelo menos 32 caracteres. A chave de serviço nunca recebe prefixo `NEXT_PUBLIC_`.
4. Verificar `get_global_ranking` e os avisos de segurança depois da aplicação, testar uma primeira conclusão e uma repetição com conta real autorizada. O deploy do código precisa acompanhar a migração.
5. A migração concede pontos retroativos do progresso elegível e pode alterar imediatamente os bônus do Top 3. Não há reset de atividades nem remoção de dados anteriores.

Consultas de verificação, em contexto de servidor/administração:

```sql
select public.get_global_ranking('<uuid-do-jogador>', 1);
select user_id, base_rp, global_bonus, total_rp from public.view_global_ranking order by rank_position;
-- Deve devolver zero linhas: soma de deltas precisa coincidir com o saldo.
select a.user_id from public.rp_accounts a
where a.total_rp <> (select coalesce(sum(e.delta), 0) from public.rp_events e where e.user_id = a.user_id);
```

## Adicionar módulos e trilhas

1. Criar o conteúdo real usando os identificadores e ferramentas existentes; preservar os módulos antigos.
2. Criar uma migração com `supabase migration new <nome>`. Cadastrar `rp_modules` com a trilha e bônus de conclusão; cadastrar todas as atividades obrigatórias em `rp_activities`, com a etapa da jornada e `exercise_id` quando houver exercício.
3. Somar as recompensas e o bônus: devem coincidir com `rp_tracks.module_budget`. Para novas trilhas, escolher distribuição própria (200/250/300 RP), respeitando o orçamento. Não reutilizar uma recompensa já conquistada para outra atividade; o histórico é permanente.
4. Publicar módulo/etapa/exercícios e habilitar `rp_modules.enabled` apenas quando o conteúdo e sua validação estiverem prontos. Módulos futuros não cadastrados ou indisponíveis não concedem RP.
5. O trigger genérico usa a configuração cadastrada; não precisa editar a lógica central nem páginas para conceder RP. Jornadas diferentes precisam de validação de conclusão correspondente no backend. Alterar a jornada pelo admin, sozinho, não redefine o orçamento competitivo.
6. Se já existir progresso antes da ativação, executar `sync_module_rp` por usuário/módulo em migração idempotente. Atualizar `TRACKS`/requisitos e a configuração SQL por migração quando mudar o currículo planejado. Os testes conferem os valores de trilhas e as recompensas atuais entre TypeScript e SQL.

## Validação e limites

`npm test -- src`: 222 testes passaram; `npx tsc --noEmit` e `npm run build` passaram. ESLint sem erros; existem 35 avisos anteriores à alteração. Conferência visual do componente em desktop e 390 px, sem imagens ausentes nem rolagem horizontal. Fixtures visuais ficaram em `scratch/`, ignoradas pelo Git; não criaram usuários no Supabase.

Testes PostgreSQL executam a migração real e cobrem backfill idempotente, primeiro RP, repetição, solicitações duplicadas/enfileiradas concorrentes, conclusão e bônus de módulo, conteúdo indisponível, orçamento, Top 3/remoção de bônus, auditoria, paginação, posição individual, exclusão administrativa, recorde superado/empatado e negação de acesso público. PGlite usa uma instância local e enfileira chamadas: isso não substitui um teste de carga com múltiplas conexões no Supabase. O advisory lock e as constraints são as proteções de produção.

O banco remoto foi validado com os dados existentes, sem criar jogadores fictícios. O advisor de segurança não apontou problemas nas estruturas novas; informou apenas duas tabelas anteriores com RLS sem políticas (`words` e `active_attempt_sessions`), que já têm o acesso de cliente revogado e são usadas pelo servidor. Referência: [RLS habilitado sem política](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

Permanecem limites educacionais preexistentes: a introdução é uma confirmação de estudo e a escrita verifica desenhos/quantidade de traços, sem julgamento de caligrafia. A prova de palavras garante integridade e validação das respostas, sem afirmar que impede um script de resolver modelos já apresentados. Essas atividades não produzem bônus competitivos cronometrados.

A Linha S foi ativada pela migração aditiva `20261104123755_hiragana_linha_s.sql`, com 130 RP nas sete atividades + 20 RP de conclusão. Quadros de recordes cadastrados seguem desativados, como nos módulos anteriores.

## Ranking por módulo e mínimo de participantes

A página de cada módulo compartilha o visual do ranking global: tabela à esquerda,
seletor de atividades à direita, pódio, destaque do usuário, dez resultados por
página e links que preservam a atividade selecionada. No celular, o seletor vem
antes da tabela. Conferido com dez participantes locais em 1366×768 e na largura
390 px; a rota temporária de conferência foi removida, sem criar usuários remotos.

A migração `20261104131903_contested_module_records.sql` exige pelo menos dois
jogadores **distintos** com tentativas válidas na mesma atividade para conceder
bônus de recorde. Tentativas repetidas, incompletas, com erros, sem tempo válido ou
de administradores não completam o mínimo. O board de módulo usa o desafio final
configurado. O gate é verificado no banco, mantendo candidato verificado e board
habilitado como exigências anteriores.

Se resultados ou perfis forem alterados/removidos e restar menos de dois
participantes, os triggers retiram somente o bônus daquele recorde e registram o
delta inverso. Conclusões, RP fixo e histórico de aprendizado são preservados. A
mesma verificação reconcilia concessões anteriores na migração. As funções usam
SECURITY INVOKER, search_path vazio e execução exclusiva do serviço.

Os boards continuam desabilitados; esta mudança não ativa automaticamente os
bônus nem atribui RP ao Modo Tempo (que não tem board de RP configurado). A interface
mostra tanto o mínimo de jogadores quanto o estado real de ativação do board.
Status remoto: a migração consta no histórico do Supabase vinculado (conferido em 13/11/2026).

## Resumo das regras de RP

- RP fixo de aprendizado (150/módulo ativo), 21 classificações e requisitos educacionais em `src/lib/ranking/config.ts`; transações e histórico na migração de ranking. Top 3 usa RP base para ordenar e bônus temporário separado. Recordes de RP continuam desativados; duelos atuais não alteram RP. Sem badges N1–N5 na interface.

## Tela de Ranking (09/11/2026)

- **Tela de Ranking reformulada (09/11/2026)** (`/leaderboard`, `components/leaderboard/RankingScreen.tsx/.css`, substitui `GlobalRanking`): três abas por URL (`?tab=geral|duelo|estudos&page=N`). **Geral** = RP (`getGlobalRanking`); **Duelo** = vitórias em duelos (derrotas na coluna ao lado); **Estudos** = módulos concluídos, desempate por exercícios feitos (`lib/ranking/boards.ts`: lê perfis, `duel_results`, `rp_module_completions` e `exercise_attempts` pelo servidor, soma em memória e guarda 30 s; só alunos, sem admin/professor, quem tem 0 não aparece; sem migração; para muitos jogadores vale trocar por RPC SQL). Top 3 usam `public/images/ranks/medal-1|2|3.webp` (recortadas e reduzidas de ~230 KB para ~25 KB). Painel "Sua classificação" (elo com barra de progresso e quanto falta), "Composição do seu RP" (fixo/tabelas/competitivo, conta da antiga tela de Elo), "Suas estatísticas", "Ganhe RP" (leva só a `/stage/hiragana`) e "Escala de ranks" (7 elos; sem divisão em botão nem N1–N5). No computador tudo escala por `--u` e a tela não rola; no celular/tablet os painéis se empilham e a página rola. `RankingInfo` ganhou `RankingInfo.css`; `GlobalRanking.css` segue em uso só pelo ranking de módulo.
- **Aba Tempo (16/11/2026)**: quarta aba (`?tab=tempo`, `BoardId` `tempo`) ordena por tempo de jogo = soma de `profile_study_days` (o mesmo "Horas de estudo" do perfil, ver [PERFIL.md](PERFIL.md)); desempate e coluna **Sequência** = sequência atual de dias, a mesma da chama do cabeçalho (`getDashboardActivity`, uma chamada por aluno com ≥1 min, de 10 em 10; falha vale 0; ver [ATIVIDADE.md](ATIVIDADE.md)); valor exibido com `formatStudyTime`. `boards.ts` lê a tabela pelo servidor, paginada, e soma em memória (cache de 30 s, sem migração); menos de 1 minuto não aparece; só alunos. No celular em pé (≤480px) as quatro abas ficam compactas e cabem numa linha até em 320px.

## Ranking do módulo: visual e recordes contestados

- Visual compartilhado com o global; seletor à direita e paginação de dez resultados.
- Migração `20261104131903_contested_module_records.sql`: exige dois competidores distintos válidos para RP de recordes; retira apenas esse bônus se a disputa deixar de existir. Boards seguem desabilitados; confirmar status remoto em `docs/RANKING.md`.

## Ranking só com RP e subida de elo (06/11/2026)

- **Ranking global exige pelo menos 1 RP base** (`20261106200000_ranking_requires_rp.sql`): `view_global_ranking.rank_position` fica nulo para quem tem 0 RP, `get_global_ranking` só lista/conta quem tem posição, mas `personal` continua vindo para todos (elo, educação, tela do Elo). Quem não pontuou aparece com "—" na posição, sem texto explicativo. O bônus do Top 3 já exigia base > 0. `RankingEntry.rank_position` é `number | null`.
- **Tela de subida de elo** (`components/leaderboard/RankUpCelebration.tsx/.css`): sobreposição com desfoque; o emblema carrega, explode (flash, anéis, raios e faíscas na cor do elo, `Rank.color`) e vira o do elo novo, enquanto as letras do nome (romaji e japonês) se desfazem e as novas entram. Vale para todas as 21 evoluções (também I→II→III); se a pessoa pulou vários elos, mostra cada evolução em sequência. Não dá para pular antes do fim (~3,3 s); Esc/Continuar/clique depois. Respeita `prefers-reduced-motion`.
- **Música** `rankup` em `lib/audio/sfx.ts`: fanfarra própria de ~4 s na escala hirajoshi (koto, sinos, bordão e eco), inspirada no gesto de "item conquistado" mas com melodia própria. Dá para ouvir no menu da foto → Configurações (ícone de seta subindo, "Ouvir: Subida de elo").
- **Detecção**: `RankUpWatcher` (no layout) pergunta a `GET /api/profile/rank-up` ao entrar em cada página (1,2 s depois) e quando uma tela de resultado dispara `nihongo:rank-check` (`ActivityCelebration` faz isso). O servidor (`lib/ranking/rank-up.ts`) compara o elo atual com o MAIOR elo já visto (`profile_rank_seen`, mesma migração); a primeira consulta de uma conta só grava o ponto de partida; `POST` confirma (limitado ao elo atual). Perder e recuperar um elo não comemora de novo.
- **Teste no admin**: aba "Subida de elo" (`admin/RankUpTestView.tsx`): escolhe o elo de partida, "Simular subida" mostra a tela exatamente como o aluno veria, com som mesmo se o som estiver desligado, e "Ouvir só a música". Não grava nada.

## Descida de elo e sincronia música × animação (06/11/2026)

- **Uma só linha do tempo** (`lib/ranking/timeline.ts`: `RANK_UP_TIMELINE` 800/1850/3300 ms e `RANK_DOWN_TIMELINE` 900/2100/3800 ms = carrega / clímax / assentado) é usada pela animação (`useRankSequence`) e pela música. As músicas são **partituras em dados** (`lib/audio/rank-scores.ts`: `rankUpScore`, `rankDownScore`, escritas sobre essa linha do tempo e renderizadas por `renderScore` em `sfx.ts`), então mudar um tempo move animação e música juntas. Em uma sequência de vários elos, cada evolução toca a música com `offset` (pula o começo calmo). Medido com `OfflineAudioContext`: o ponto mais forte cai no clímax (subida 1,95 s, descida 2,10 s), pico 0,45/0,29 no volume máximo, sem estouro. `rank-scores.test.ts` trava a sincronia.
- **Descida de elo** (`RankDownCelebration`): paleta fria; o emblema perde o brilho, treme e trinca, quebra ao meio no clímax (estilhaços e cinzas caem) e o elo novo, mais baixo, surge apagado; nome e japonês trocam letra por letra; música `rankdown` (grave, batidas de coração, quebra e melodia solitária de flauta).
- **Detecção** (`lib/ranking/rank-up.ts`, `profile_rank_seen`): agora guarda o ÚLTIMO elo mostrado e qualquer mudança é pendente (`to > from` subida, `to < from` descida; recuperar um elo perdido comemora de novo). `GET /api/profile/rank-up` devolve `{ rankChange }`; o `POST` só aceita avançar do elo visto na direção do elo atual. `RankUpWatcher` escolhe a tela.
- **Admin → Subida de elo**: simula subida e descida de qualquer elo e toca as duas músicas.
