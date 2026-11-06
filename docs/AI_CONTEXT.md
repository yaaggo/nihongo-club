# AI CONTEXT — Nihongo Club (leia só este arquivo primeiro)

Plataforma web (Next.js 16, React 19, Tailwind 4, Supabase) para amigos aprenderem japonês, com speedruns e rankings. Para detalhes: `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `ROADMAP.md` — abra apenas se a tarefa exigir.

## Estado
- Hiragana ativo localmente: os 12 módulos cadastrados, de Vogais até Combinações, estão disponíveis, sete níveis cada (Aprender, Perguntas, Escrita, Romaji, Palavras, Palavras contra o tempo, Desafio final). Conteúdo/jornadas são persistidos no Supabase; identificadores preservados.
- Auth: username + senha, cookie HTTP-only. Banco: Supabase; sem variáveis de ambiente usa store em memória (`globalThis`).
- Ranking global e RP implementados; migração `20261104110106_competitive_ranking.sql` aplicada no Supabase vinculado em 04/11/2026 após aprovação do usuário. Banco remoto verificado: histórico e saldos consistentes, backfill idempotente, nove tabelas com RLS e funções privadas. Leia `RANKING.md` para regras, segurança, ativação e expansão. O deploy do código da aplicação é separado da migração.
- Nova tela `/elo` e revisões: suspensão de 35 RP após 24h; reprovar suspende 55 RP e exige o final completo com 100%; aprovar a revisão simplificada exige 80%; intervalo aumenta 12h a cada aprovação. Não bloqueia módulos seguintes. Migrações `20261104115007_module_review_retention.sql` e `20261104131903_contested_module_records.sql` aplicadas com sucesso no Supabase remoto em 04/11/2026. Leia `MODULE_REVIEWS.md`. Início tem classificação global, elo com RP e acesso a Duelos após concluir o primeiro módulo; sem painel de recordes. UI usa romaji em vez de nomes de metais.
- Duelos implementados em `/duels` e `/duels/[matchId]`: matchmaking, cinco questões distintas com tipos repetidos permitidos, conteúdo comum concluído, 60 s, 1.000 HP, 200–255 pontos/acerto, multiplicadores individuais e animações por linha do tempo do servidor. Não alteram RP. Migração `20261105003738_synchronous_duels.sql` aplicada no Supabase vinculado em 05/11/2026, junto de `20261104223331_replace_uo_with_ooi.sql` e `20261105023346_vocabulary_card_content.sql`. Histórico remoto sincronizado; progresso e RP preservados. Leia `DUELS.md` para arquitetura, configuração e limites da validação.
- Testes: `npm test -- src` (347 passaram na verificação de duelos, incluindo PostgreSQL embutido para RP, revisões e duelos). Em ambiente com restrição a workers, usar `--maxWorkers=2`. Build: `npm run build`. Dev: `npm run dev`.

## Mapa de código
- `src/lib/content/data.ts` — etapas, módulos, caracteres, exercícios, desafios (adicionar conteúdo não exige mexer em páginas).
- `src/lib/db/index.ts` — persistência. `getProfileById`, `getExerciseLeaderboard`, `getStageChallengeLeaderboard` e `getCurrentUser` usam `react.cache` (dedupe por renderização). `getAllUserStats` roda em paralelo.
- `src/lib/journey/steps.ts` (regras puras de desbloqueio) e `service.ts` (`getCompletedSteps`, `completeStep`): níveis com exercício são derivados de tentativas com 0 erros; só Aprender/Escrita gravam em `module_step_progress`. Tela: `src/app/stage/[stageSlug]/module/[moduleId]/page.tsx` + `components/journey/JourneyMap.tsx`.
- `src/lib/writing/` (pincel `perfect-freehand`, histórico desfazer/refazer, apagador, SVG seguro) e `components/writing/WritingPractice.tsx`: nível Escrita em `/module/[id]/write` com 3 fases por caractere (一 siga o traço, 二 copie, 三 de cabeça), revisão por caractere (Passar / Fazer de novo) e tela final com todos (refazer qualquer vogal); desenhos em `writing_drawings` (chave com `phase`, SVG leve sanitizado) + rascunho no localStorage. O servidor só conclui `writing` com todos os caracteres nas 3 fases (`stroke_count`, em `data.ts`). Não reconhece a forma.
- `src/lib/exercises/*` — gerador com múltiplos tipos em quatro formatos: `choice`, `typed`, `tiles` e `connections`; `answers.ts` normaliza e corrige respostas. UI compartilhada: `components/exercises/QuestionAnswer.tsx`. Atividades educacionais ainda usam verificadores locais; duelos usam DTO próprio sem gabaritos nem hashes e `serverOnly` para conexões.
- Nível Palavras: antes do exercício cronometrado há `/module/[id]/words` (`components/words/WordsTutorial.tsx`, `lib/words/tutorial.ts`): 1) apresenta as 8 palavras com os hiraganas e sons de cada, 2) prática guiada (monta com o modelo à vista; depois escolhe o significado sem ajuda), 3) leva ao exercício. O progresso do tutorial não é gravado (só orienta o aluno). Exercícios: 8/8/10/12 perguntas.
- Modo Tempo (`challenge-vogais-tempo`): 60 s, primeiro erro encerra, relógio no servidor; abre ao concluir o Desafio final (`isChallengeUnlocked`); ranking em Rankings (mesma tabela de tentativas de desafio).
- `src/app/stage/[stageSlug]/page.tsx` — tela Aprender (grade: Etapas | cabeçalho + módulos | Seu Progresso; progresso alinhado à linha de "Módulos").
- `src/components/ui/Navbar.tsx` (barra 112px), `Petals.tsx` (pétalas), `PageSkeleton.tsx` (usado pelos `loading.tsx`), `src/components/stage/StageEmblem.tsx` (círculo de etapa, igual para todas).
- CSS util em `globals.css`: `animate-up/fade/moon/shine/pulse-btn`, `.petal`, `.module-fade-list/.module-fade-item` (fade ao rolar, CSS puro).

## Regras de negócio
- RP fixo de aprendizado (150/módulo ativo), 21 classificações e requisitos educacionais em `src/lib/ranking/config.ts`; transações e histórico na migração de ranking. Top 3 usa RP base para ordenar e bônus temporário separado. Recordes de RP continuam desativados; duelos atuais não alteram RP. Sem badges N1–N5 na interface.
- Speedrun: menor tempo; só tentativas com 0 erros entram no ranking da atividade. Desafio: mais acertos; desempate por tempo e data. Esses rankings existentes foram preservados.
- Servidor carimba `started_at`/`completed_at`.

## Convenções visuais (preferências do dono)
- Seguir EXATAMENTE o print/design enviado; não "mesclar" painéis por conta própria. Fundo ÚNICO e persistente: `components/ui/AppBackground.tsx` no layout raiz (`cover center`, lua) + camada fosca `.frost` (vidro jateado: tinta + blur + grão) cuja intensidade muda por rota (`frostLevelFor`: light = jornada/aprender/início, medium = login/rankings/perfil/flashcards, heavy = exercícios/desafio/escrita). Páginas NÃO criam fundo próprio nem usam `bg-[#101114]` no wrapper. O mapa SVG da jornada usa `slice` para alinhar com o fundo. Dev: ao editar CSS global, reinicie o servidor e apague `.next` (o dev serve CSS velho).
- Sem moldura/aura escura no círculo da etapa. Sem cortes secos em brilhos.
- **Padrão das telas de pergunta (vale para todo módulo de exercício, atual e futuro):** use sempre `components/exercises/QuestionStage.tsx`; nunca monte instrução/cartão/resposta à mão com `<QuestionAnswer>` (o teste `question-standard.test.ts` falha se alguém fizer isso; exceções ficam listadas ali com justificativa — hoje só a arena de duelos). O padrão: (1) instrução maior (22px), ação em **negrito vermelho** (`question-meta.ts` → `EMPHASIS`, um trecho por tipo de questão); (2) cartão central com o selo ⇄ de conversão logo ABAIXO do texto a traduzir (a primeira coisa que o olho encontra depois do enunciado; nos de áudio, abaixo do botão de som), só com símbolos (あ Hiragana, Aa Romaji, 日 Japonês, Pt Português, alto-falante para Som); sem ícone de tradução e sem ícone de categoria no canto (foram removidos de propósito). Nos fios, que não têm texto a traduzir, o selo fica no canto superior esquerdo do cartão; (3) sem linha de título tipo "Linha R — Desafio final" (só `sr-only`); (4) a página nunca rola, nem vertical nem horizontal: a área de resposta encolhe pelo `ViewportFit` e o enunciado usa `clamp` por altura; (5) perguntas de áudio mostram só o botão de som, nunca a resposta. Ao criar um novo tipo de questão, registre-o em `QUESTION_DIFFICULTY`, `DIRECTIONS` e `EMPHASIS` (os testes cobrem todos os tipos). As conexões mantêm o cabeçalho próprio (ícone de elo à esquerda, selo com texto à direita).
- **Exercício de fios** (`char-wires`, `word-wires`, `word-meaning-wires` — nível 2; `meaning-word-wires` — nível 3, pois lembrar a palavra em japonês é mais difícil): quatro itens à esquerda ligados à mão a quatro à direita (hiragana→romaji, palavra→romaji, palavra→significado em português e significado→palavra; `wiresSides()` em `question-meta.ts` define o que fica em cada coluna), por clique ou arrasto, em `components/exercises/WiresAnswer.tsx`. Usa o mesmo tabuleiro/validação das conexões (`format: 'connections'`, 4 pares em 8 peças, sem extras), mas segue o padrão `QuestionStage` (instrução, selo ⇄, ícone de fios dentro do cartão); não tem botão Confirmar nem cronômetro próprio: ao ligar o quarto fio confere sozinho, os fios errados somem, só os certos ficam e o primeiro erro continua sendo a resposta oficial. Aparece com moderação (fios de caracteres ≤ 1 a cada 10 questões; de palavras ≤ 1 por rodada). `usesBoardLayout()` (em `question-meta.ts`) separa o layout próprio das conexões em grade.
- Imagens: sempre WebP otimizado (o PNG de 4 MB foi trocado por 110 KB).
- **Padrão Oficial de Módulos (Portão Torii no Cume ⛩️):** O topo do Monte Fuji em TODA jornada de módulo (`summit`, último nó da trilha) é padronizado como o Portão Torii Sagrado (`/images/torii-summit.png`) com ancoragem de sombra suave, iluminação dinâmica carmesim e efeito sutil no hover (`scale(1.04) translateY(-3px)`). Ao clicar no portão, abre-se o seletor flutuante minimalista exatamente na posição do cursor do mouse contendo: 1) **Desafio Final** (conclusão do módulo) e 2) **Modo Tempo** (speedrun 60s, liberado exclusivamente após a conclusão do módulo). Todos os templates (`standard`, `express`, `audio_focus`, `calligraphy_focus`) e módulos futuros seguem estritamente esta arquitetura centralizada em `JourneyMap.tsx`.

## Performance (por que cada clique era lento)
Cada página dinâmica fazia ~6 consultas Supabase em sequência. Agora: dedupe com `cache`, `Promise.all`, `loading.tsx` com esqueleto. Se ainda lento na Vercel, alinhe a região da função com a do Supabase (`vercel.json` → `regions`).

## Dívidas conhecidas (revisão final, menores)
- `stroke_count` é o número de `<path>` enviados e a ordem das fases não é validada no servidor (só afeta o próprio usuário; é treino).
- Rascunho local perde para o desenho já salvo ao recarregar; `finishStroke` pode perder os últimos pontos; POST de conclusão do Aprender é fire-and-forget; `getWritingDrawings` esconde erro do Supabase; nó bloqueado do mapa sem `role`.
- `JOURNEY_STEPS` fixa os exercícios das vogais (generalizar por `module_id` ao criar o módulo 2).
- Jornada: mapa só em telas >= 16:10 (`.journey-map-svg`); senão lista.

## Próximos passos
Os módulos restantes de Hiragana foram implementados localmente com 15 palavras por módulo e finais de 56 questões. A migração `20261105040306_hiragana_linha_t.sql` precisa ser aplicada no banco antes de publicar a Linha T. Supabase CLI integrado: `npm run db:push` (ou GitHub Actions `.github/workflows/supabase-migration.yml`) aplica migrações e seed automaticamente (`20261102120300_initial_schema.sql`, `20261102120500_module_step_progress.sql`, `20261102152600_writing_drawings.sql` e `20261102153800_writing_drawings_phase.sql`).

## Linha S
- Ativada em `20261104123755_hiragana_linha_s.sql`: さ・し・す・せ・そ, 20 palavras, 12/12/24/48 questões e Modo Tempo de 60 segundos.
- Mesmos sete níveis, escrita trace/copy/memory, desbloqueio após os finais de Vogais e Linha K, orçamento de 150 RP.
- As migrações de revisões e de recordes contestados foram aplicadas com sucesso no Supabase.

## Próximos desafios finais
- Teto de 56 questões a partir do quarto módulo. Janela aproximada 50% atual / 30% dois anteriores / 20% antigos, usando a ordem persistida.
- Vocabulário priorizado por utilidade cotidiana em `src/lib/exercises/sampling.ts` (pesos editoriais 4/2/1, revisar ao criar palavras). Treinos progressivos de palavras também usam esses pesos. Detalhes: `docs/DIFFICULTY.md`.

## Rankings dos módulos
- Visual compartilhado com o global; seletor à direita e paginação de dez resultados.
- Migração `20261104131903_contested_module_records.sql`: exige dois competidores distintos válidos para RP de recordes; retira apenas esse bônus se a disputa deixar de existir. Boards seguem desabilitados; confirmar status remoto em `docs/RANKING.md`.

## Linha T
- Conteúdo local: た・ち・つ・て・と; 15 palavras com cards, exercícios de 12/12/24/56 questões, sete níveis e Modo Tempo de 60 segundos.
- Migração aditiva `20261105040306_hiragana_linha_t.sql` preparada localmente; aplicação remota e deploy não realizados nesta implementação.

- Vocabulário: a partir da Linha T, preparar 15 palavras por módulo e exemplos simples com variedade de construções, evitando repetir frases de existência.

## Hiragana — módulos restantes
- Linhas N, H, M, Y, R, W/N, Dakuten/Handakuten e Combinações implementadas localmente, cada uma com sete atividades e 15 palavras. As migrações aditivas `20261105044842_hiragana_linha_n.sql` a `20261105050554_hiragana_combinacoes.sql` foram preparadas, mas não aplicadas remotamente.
- W/N distingue a grafia を (wo) de sua pronúncia o; testes sonoros não oferecem grafias homófonas simultaneamente. ぢ/じ e づ/ず recebem o mesmo cuidado. As combinações usam segmentação em unidades como きょ, inclusive nos cards e teclados.
- Os exercícios limitam alternativas e peças em alfabetos grandes, preservando as unidades da resposta e suas repetições. A caligrafia dos grupos especiais tem três fases por unidade.

## Combinações — 11 submódulos de três sons (substitui o módulo único)
- `hiragana-combinacoes-ky/sh/ch/ny/hy/my/ry/gy/j/by/py` (ordem 16–26), cada um com mapa de 7 etapas, 3 caracteres, 3 palavras (uma por som), exercícios 6/6/9/20 e Modo Tempo próprio (`challenge-combinacoes-<id>-tempo`). O módulo único `hiragana-combinacoes` fica oculto (ordem 100, indisponível) com histórico e RP preservados; quem tinha progresso recomeça pelos submódulos.
- RP: 400 no total, 36 por submódulo (etapas 1/4/5/5/4/5/8 + 4 de conclusão) e 40 no último (conclusão 8). Trilha Hiragana passa a 26 módulos planejados (`COMBO_SUB_*` em `src/lib/ranking/config.ts`).
- Conteúdo em `src/lib/content/combinacoes-sub.ts` e `combinacoes-sub-words.ts`; grupos em `src/lib/journey/combinacoes.ts`. Regra: cada grupo só usa combinações do próprio grupo e dos anteriores. Sons raros (みゅ, びゅ, ぴゃ, ぴゅ) só têm onomatopeias. Só o submódulo KY abre com a introdução conceitual.
- Tela de Hiragana: `components/stage/SubmoduleGroup.tsx` (acordeão genérico) renderiza "Dakuten e Handakuten" e "Combinações" como módulos únicos; o botão vermelho abre os submódulos. Migração `20261105200000_combinacoes_submodules.sql` (preparada; NÃO aplicada; depende da migração de Dakuten `20261105190000`).

- **Laboratório de exercícios (admin, aba "Prévia de questões"):** `QuestionSandboxView` + `POST /api/admin/sandbox` (só admin). Escolhe-se um tipo (`kind-catalog.ts` — nome, categoria e descrição de CADA `QuestionKind`; o teste `kind-catalog.test.ts` falha se um tipo novo ficar sem entrada) e um assunto (aleatório = sorteia entre os módulos publicados); a API usa `generateExerciseQuestions(..., { onlyKind })` e devolve a pergunta do cliente + gabarito (`describe-answer.ts`). Renderiza com o mesmo `QuestionStage` do aluno. Ao criar um tipo de questão, registre-o também em `KIND_CATALOG`.

- **Caça-palavras (`word-search`, nível 4 — difícil):** grade 5x5 com 4 palavras escondidas em qualquer das 8 direções (também de trás para frente); `lib/exercises/word-search.ts` monta a grade (cada palavra aparece exatamente uma vez; palavras de 2–5 kana simples com significado; precisa de ≥4 palavras compatíveis, então Vogais não o recebem). Formato `search`; a resposta é a cadeia canônica das palavras (`wordSearchAnswer`), enviada quando a última é achada. UI em `WordSearchAnswer.tsx` (arrastar ou tocar começo e fim; lista com leitura e significado à direita), dentro do `QuestionStage`, sem selo ⇄, sem cronômetro, sem embaralhar. Fora do Modo Tempo e dos duelos (`wordSearch: false`).

## Dakuten e Handakuten — submódulos por família (substitui o módulo único)
- Cinco submódulos independentes (`hiragana-dakuten-g/z/d/b/p`, ordem 11–15), cada um com mapa completo de 7 etapas, 5 caracteres, 7 palavras, exercícios 8/8/16/30 e Modo Tempo próprio (`challenge-dakuten-<g|z|d|b|p>-tempo`). Combinações passou para a ordem 16; o módulo único `hiragana-dakuten` fica oculto (ordem 99, indisponível) preservando histórico e RP. Quem já tinha progresso nele recomeça pelos submódulos e mantém o RP ganho.
- RP: 300 no total, 60 por submódulo (etapas 2/6/8/8/6/8/14 + 8 de conclusão), via `rp_modules.module_budget` (override do orçamento da trilha); trilha Hiragana passa a 16 módulos planejados (`DAKUTEN_FAMILY_*` em `src/lib/ranking/config.ts`).
- Conteúdo em `src/lib/content/dakuten-family.ts` e `dakuten-family-words.ts` (regra: cada família só usa dakuten da própria linha e das anteriores). Só o submódulo G abre com a introdução conceitual (estilo Vogais); os demais, só a explicação da família. A lista de módulos mostra um rótulo "Dakuten e Handakuten" e cinco cartões iguais aos demais módulos. Migração: `20261105190000_dakuten_family_submodules.sql` (preparada; NÃO aplicada no remoto, deve ir depois das migrações anteriores pendentes e antes do deploy do código).
- Seção abaixo é histórica (módulo único antigo).

## Dakuten e Handakuten — introdução por famílias (histórico)
- Na lista de módulos, o cartão de Dakuten e Handakuten expande uma explicação de ゛ e ゜ e cinco famílias: G, Z, D, B e P. A rolagem da lista e a jornada principal permanecem as mesmas.
- Cada família tem cinco cards com exemplos e uma prática de transformação. O servidor confere as respostas e grava uma chave `daku_learn_*` em `module_step_progress`; a introdução e seus 5 RP só são concluídos após os cinco grupos. Quem já tinha `learn` concluído mantém acesso e progresso.
- A caligrafia fica dividida por família após o quiz principal; os desenhos continuam salvos individualmente e a etapa e seus 20 RP só são concluídos após todas as famílias. Os demais exercícios e Combinações mantêm o funcionamento existente.
