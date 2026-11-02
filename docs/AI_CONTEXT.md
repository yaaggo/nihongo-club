# AI CONTEXT — Nihongo Club (leia só este arquivo primeiro)

Plataforma web (Next.js 16, React 19, Tailwind 4, Supabase) para amigos aprenderem japonês, com speedruns e rankings. Para detalhes: `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `ROADMAP.md` — abra apenas se a tarefa exigir.

## Estado
- Etapa 1 Hiragana ativa; só o módulo Vogais (あいうえお) é jogável: flashcards, 3 speedruns, 1 desafio (elimina no 3º erro). Demais módulos/etapas aparecem bloqueados.
- Auth: username + senha, cookie HTTP-only. Banco: Supabase; sem variáveis de ambiente usa store em memória (`globalThis`).
- Testes: `npm test` (30 verdes). Build: `npm run build`. Dev: `npm run dev`.

## Mapa de código
- `src/lib/content/data.ts` — etapas, módulos, caracteres, exercícios, desafios (adicionar conteúdo não exige mexer em páginas).
- `src/lib/db/index.ts` — persistência. `getProfileById`, `getExerciseLeaderboard`, `getStageChallengeLeaderboard` e `getCurrentUser` usam `react.cache` (dedupe por renderização). `getAllUserStats` roda em paralelo.
- `src/lib/exercises/*` — gerador de perguntas e sessões ativas no servidor (cliente não forja gabarito nem tempo).
- `src/app/stage/[stageSlug]/page.tsx` — tela Aprender (grade: Etapas | cabeçalho + módulos | Seu Progresso; progresso alinhado à linha de "Módulos").
- `src/components/ui/Navbar.tsx` (barra 112px), `Petals.tsx` (pétalas), `PageSkeleton.tsx` (usado pelos `loading.tsx`), `src/components/stage/StageEmblem.tsx` (círculo de etapa, igual para todas).
- CSS util em `globals.css`: `animate-up/fade/moon/shine/pulse-btn`, `.petal`, `.module-fade-list/.module-fade-item` (fade ao rolar, CSS puro).

## Regras de negócio
- Sem XP/níveis. Speedrun: menor tempo; só tentativas com 0 erros entram no ranking (desempate: menos erros, data). Desafio: mais acertos; desempate por tempo e data.
- Servidor carimba `started_at`/`completed_at`.

## Convenções visuais (preferências do dono)
- Seguir EXATAMENTE o print/design enviado; não "mesclar" painéis por conta própria. Fundo: `/images/japanese-night-bg.webp` (125% auto, posição 75% 97%) com overlay claro à direita para o Monte Fuji aparecer.
- Sem moldura/aura escura no círculo da etapa. Sem cortes secos em brilhos.
- Imagens: sempre WebP otimizado (o PNG de 4 MB foi trocado por 110 KB).

## Performance (por que cada clique era lento)
Cada página dinâmica fazia ~6 consultas Supabase em sequência. Agora: dedupe com `cache`, `Promise.all`, `loading.tsx` com esqueleto. Se ainda lento na Vercel, alinhe a região da função com a do Supabase (`vercel.json` → `regions`).

## Próximos passos
Tela de jornada (caminho até o Monte Fuji, ver `ROADMAP.md`), escrita de caracteres com pincel em SVG (desfazer/refazer/apagar), módulos Linha K em diante.
