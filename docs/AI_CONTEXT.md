# AI CONTEXT — Nihongo Club (leia só este arquivo primeiro)

Plataforma web (Next.js 16, React 19, Tailwind 4, Supabase) para amigos aprenderem japonês, com speedruns e rankings. Para detalhes: `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `ROADMAP.md` — abra apenas se a tarefa exigir.

## Estado
- Etapa 1 Hiragana ativa; só o módulo Vogais (あいうえお) é jogável. "Continuar" abre a jornada `/stage/hiragana/module/hiragana-vogais` (6 níveis até o cume do Fuji: Aprender, Perguntas, Escrita, Romaji, Palavras, Cume = Desafio Misto). Há também o desafio da etapa (elimina no 3º erro). Demais módulos/etapas aparecem bloqueados.
- Auth: username + senha, cookie HTTP-only. Banco: Supabase; sem variáveis de ambiente usa store em memória (`globalThis`).
- Testes: `npm test` (100 verdes). Build: `npm run build`. Dev: `npm run dev`.

## Mapa de código
- `src/lib/content/data.ts` — etapas, módulos, caracteres, exercícios, desafios (adicionar conteúdo não exige mexer em páginas).
- `src/lib/db/index.ts` — persistência. `getProfileById`, `getExerciseLeaderboard`, `getStageChallengeLeaderboard` e `getCurrentUser` usam `react.cache` (dedupe por renderização). `getAllUserStats` roda em paralelo.
- `src/lib/journey/steps.ts` (regras puras de desbloqueio) e `service.ts` (`getCompletedSteps`, `completeStep`): níveis com exercício são derivados de tentativas com 0 erros; só Aprender/Escrita gravam em `module_step_progress`. Tela: `src/app/stage/[stageSlug]/module/[moduleId]/page.tsx` + `components/journey/JourneyMap.tsx`.
- `src/lib/writing/` (pincel `perfect-freehand`, histórico desfazer/refazer, apagador, SVG seguro) e `components/writing/WritingPractice.tsx`: nível Escrita em `/module/[id]/write` com 3 fases por caractere (一 siga o traço, 二 copie, 三 de cabeça), revisão por caractere (Passar / Fazer de novo) e tela final com todos (refazer qualquer vogal); desenhos em `writing_drawings` (chave com `phase`, SVG leve sanitizado) + rascunho no localStorage. O servidor só conclui `writing` com todos os caracteres nas 3 fases (`stroke_count`, em `data.ts`). Não reconhece a forma.
- `src/lib/exercises/*` — gerador de perguntas (9 tipos em 3 formatos: `choice` clicar, `typed` escrever, `tiles` montar com hiraganas), `answers.ts` (validação tolerante a acentos/maiúsculas e sinônimos, feita no servidor) e sessões ativas no servidor (cliente não forja gabarito nem tempo). UI: `components/exercises/QuestionAnswer.tsx`, usada por SpeedrunRunner e ChallengeRunner.
- Nível Palavras: antes do exercício cronometrado há `/module/[id]/words` (`components/words/WordsTutorial.tsx`, `lib/words/tutorial.ts`): 1) apresenta as 8 palavras com os hiraganas e sons de cada, 2) prática guiada (monta com o modelo à vista; depois escolhe o significado sem ajuda), 3) leva ao exercício. O progresso do tutorial não é gravado (só orienta o aluno). Exercícios: 8/8/10/12 perguntas.
- Modo Tempo (`challenge-vogais-tempo`): 60 s, primeiro erro encerra, relógio no servidor; abre ao concluir o Desafio final (`isChallengeUnlocked`); ranking em Rankings (mesma tabela de tentativas de desafio).
- `src/app/stage/[stageSlug]/page.tsx` — tela Aprender (grade: Etapas | cabeçalho + módulos | Seu Progresso; progresso alinhado à linha de "Módulos").
- `src/components/ui/Navbar.tsx` (barra 112px), `Petals.tsx` (pétalas), `PageSkeleton.tsx` (usado pelos `loading.tsx`), `src/components/stage/StageEmblem.tsx` (círculo de etapa, igual para todas).
- CSS util em `globals.css`: `animate-up/fade/moon/shine/pulse-btn`, `.petal`, `.module-fade-list/.module-fade-item` (fade ao rolar, CSS puro).

## Regras de negócio
- Sem XP/níveis. Speedrun: menor tempo; só tentativas com 0 erros entram no ranking (desempate: menos erros, data). Desafio: mais acertos; desempate por tempo e data.
- Servidor carimba `started_at`/`completed_at`.

## Convenções visuais (preferências do dono)
- Seguir EXATAMENTE o print/design enviado; não "mesclar" painéis por conta própria. Fundo ÚNICO e persistente: `components/ui/AppBackground.tsx` no layout raiz (`cover center`, lua) + camada fosca `.frost` (vidro jateado: tinta + blur + grão) cuja intensidade muda por rota (`frostLevelFor`: light = jornada/aprender/início, medium = login/rankings/perfil/flashcards, heavy = exercícios/desafio/escrita). Páginas NÃO criam fundo próprio nem usam `bg-[#101114]` no wrapper. O mapa SVG da jornada usa `slice` para alinhar com o fundo. Dev: ao editar CSS global, reinicie o servidor e apague `.next` (o dev serve CSS velho).
- Sem moldura/aura escura no círculo da etapa. Sem cortes secos em brilhos.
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
Módulos Linha K em diante (jornada e escrita já são dirigidas por `data.ts`: adicionar caracteres com `stroke_count`, palavras e exercícios). Supabase CLI integrado: `npm run db:push` (ou GitHub Actions `.github/workflows/supabase-migration.yml`) aplica migrações e seed automaticamente (`20261102120300_initial_schema.sql`, `20261102120500_module_step_progress.sql`, `20261102152600_writing_drawings.sql` e `20261102153800_writing_drawings_phase.sql`).
