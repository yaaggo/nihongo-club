# Jornada do módulo (Monte Fuji) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tela `/stage/[stageSlug]/module/[moduleId]` com 5 níveis e o cume do Fuji, todos funcionais, com progresso persistente e desbloqueio validado no servidor.

**Architecture:** Regras de desbloqueio numa função pura (`src/lib/journey/steps.ts`). Os níveis com exercício (Perguntas, Romaji, Palavras, Cume) são **derivados** das tentativas já registradas (`getUserExerciseBest` só considera tentativas com 0 erros), sem nova escrita. Só Aprender e Escrita precisam de tabela própria (`module_step_progress`). A tela é um server component com um mapa SVG cliente.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind 4, Supabase/memória (`src/lib/db`), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-02-jornada-monte-fuji-design.md` (desvio deliberado: exercícios não gravam em `module_step_progress`; a conclusão é derivada das tentativas, o que impede forjar progresso e evita escrita dupla).

## Global Constraints

- Concluído = tentativa completa com **0 erros** (mesma regra do ranking).
- Cume do Fuji = exercício `ex-hiragana-vowels-mixed` (10 perguntas).
- Palavras das vogais: あい (ai, amor), いえ (ie, casa), うえ (ue, em cima), あお (ao, azul), おい (oi, sobrinho).
- Exercício novo: id `ex-hiragana-vowels-words`, `exercise_type: 'word'`, `question_count: 5`.
- Pastas/convenções existentes: `@/` aponta para `src/`; testes em `__tests__` ao lado do código; UI em português; fundo `/images/japanese-night-bg.webp` (125% auto, 75% 97%); sem moldura escura nem brilho recortado.
- Next.js 16 tem mudanças: consulte `node_modules/next/dist/docs/` antes de usar API nova (`params` é `Promise`).

## Review Focus

- Usuário sem nenhum progresso: só "Aprender" é o nó atual e o botão diz "Começar etapa 1".
- URL direta de um passo bloqueado (`/exercise/...` ou `/write`): redireciona para a jornada, não abre.
- Tentativa concluída **com erros**: não conclui o nível.
- Marcar o mesmo passo duas vezes (duplo clique): idempotente, sem erro.
- `moduleId` inexistente ou módulo indisponível: 404, não tela quebrada.

## Mapa de arquivos

- Create `src/lib/journey/steps.ts` (+ `__tests__/steps.test.ts`) — regras puras.
- Create `src/lib/journey/service.ts` (+ `__tests__/service.test.ts`) — progresso do usuário e `completeStep`.
- Modify `src/types/index.ts`, `src/lib/content/data.ts`, `src/lib/exercises/generator.ts`, `supabase/seed.sql`, `supabase/migrations/…`.
- Modify `src/lib/db/index.ts` — `getStoredSteps`, `storeStep`.
- Create `src/app/api/modules/[moduleId]/steps/[step]/complete/route.ts`.
- Modify `src/components/learn/LearnFlashcards.tsx`, `src/app/stage/[stageSlug]/learn/[moduleId]/page.tsx`.
- Create `src/app/stage/[stageSlug]/module/[moduleId]/{page,loading}.tsx`, `src/components/journey/JourneyMap.tsx`.
- Modify `src/app/stage/[stageSlug]/page.tsx` (botão Continuar), exercício page + `SpeedrunRunner` (`backHref`).

---

### Task 1: Regras da jornada (puras)

**Files:** Create `src/lib/journey/steps.ts`; Test `src/lib/journey/__tests__/steps.test.ts`

**Interfaces — Produces:**
```ts
export type StepKey = 'learn' | 'questions' | 'writing' | 'romaji' | 'words' | 'summit';
export type StepState = 'completed' | 'current' | 'locked';
export interface JourneyStep { key: StepKey; number: number; title: string; description: string; exerciseId?: string; }
export const JOURNEY_STEPS: JourneyStep[];            // ordem: learn, questions, writing, romaji, words, summit
export function computeStepStates(done: ReadonlySet<StepKey>): Record<StepKey, StepState>;
export function canComplete(done: ReadonlySet<StepKey>, step: StepKey): boolean; // true se o passo é o atual ou já concluído
export function exerciseIdForStep(step: StepKey): string | undefined;
```
Títulos/descrições do design: Aprender "Conheça os caracteres e o que cada um representa."; Perguntas e Respostas "Teste o que aprendeu com os caracteres."; Escrita "Pratique o traçado de cada caractere."; Romaji "Exercício inverso: leia o romaji e escolha o caractere."; Palavras "Aplique tudo em palavras formadas só com vogais."; Cume do Fuji "Teste final do módulo."
`exerciseId`: questions → `ex-hiragana-vowels-char-to-romaji`; romaji → `ex-hiragana-vowels-romaji-to-char`; words → `ex-hiragana-vowels-words`; summit → `ex-hiragana-vowels-mixed`.

- [ ] **Step 1: Escrever os testes** — `computeStepStates(new Set())` → learn `current`, demais `locked`; com `{learn}` → learn `completed`, questions `current`; com todos exceto summit → summit `current`; com todos → tudo `completed`; `canComplete(new Set(), 'questions')` é `false`; `canComplete(new Set(), 'learn')` é `true`; `canComplete(new Set(['learn']), 'learn')` é `true` (idempotente).
- [ ] **Step 2: Rodar** `npx vitest run src/lib/journey` — esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `steps.ts` conforme Interfaces; o estado de um passo é `completed` se está em `done`, `current` se é o primeiro que não está, senão `locked`.
- [ ] **Step 4: Rodar** o mesmo comando — esperado: PASS.
- [ ] **Step 5: Commit** `git add src/lib/journey && git commit -m "feat(jornada): regras puras de desbloqueio"`

### Task 2: Palavras e exercício do tipo `word`

**Files:** Modify `src/types/index.ts` (`ExerciseType` ganha `'word'`; novo `interface Word { id; module_id; kana; romaji; meaning }`), `src/lib/content/data.ts` (`WORDS: Word[]` com as 5 palavras; entrada em `EXERCISES` com `order_index: 4`, título "Palavras com Vogais"), `src/lib/exercises/generator.ts`, `supabase/seed.sql` (linha do exercício, mesmo formato das existentes), comentário do tipo em `supabase/migrations/20261102_initial_schema.sql:87`. Test `src/lib/exercises/__tests__/generator.test.ts`.

**Interfaces — Consumes:** `generateExerciseQuestions(exerciseType, count, availableCharacters)`. **Produces:** o mesmo retorno; para `'word'` as perguntas usam `type: 'char_to_romaji'` com `prompt` = kana da palavra e `options`/`correctAnswer` em romaji da palavra, ou `type: 'romaji_to_char'` alternando (índice par/ímpar); assim `SpeedrunRunner` e as rotas não mudam.

- [ ] **Step 1: Testes** — `generateExerciseQuestions('word', 5)` devolve 5 perguntas; cada `correctAnswer` está em `options`; sem opções duplicadas; todo `prompt` de `char_to_romaji` é uma das palavras de `WORDS`; `EXERCISES` contém `ex-hiragana-vowels-words` disponível.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/exercises` — FAIL.
- [ ] **Step 3: Implementar** os tipos, `WORDS`, a entrada em `EXERCISES`, o ramo `'word'` no gerador (reaproveitar `shuffleArray`; distratores = romaji/kana das outras palavras) e o `INSERT` no seed.
- [ ] **Step 4: Rodar** `npx vitest run src/lib/exercises && npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(exercicios): tipo word e palavras das vogais"`

### Task 3: Persistência e serviço de progresso

**Files:** Create `supabase/migrations/20261103_module_step_progress.sql` (`module_step_progress(user_id UUID REFERENCES users ON DELETE CASCADE, module_id VARCHAR(50), step VARCHAR(20), completed_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (user_id, module_id, step))` + RLS igual às outras tabelas); Modify `src/lib/db/index.ts` (+ `localDb.stepProgress: Set<string>` chave `userId|moduleId|step`); Create `src/lib/journey/service.ts`; Test `src/lib/journey/__tests__/service.test.ts`.

**Interfaces — Produces:**
```ts
// db/index.ts
export async function getStoredSteps(userId: string, moduleId: string): Promise<StepKey[]>; // só 'learn' | 'writing'
export async function storeStep(userId: string, moduleId: string, step: 'learn' | 'writing'): Promise<void>; // idempotente
// journey/service.ts
export async function getCompletedSteps(userId: string, moduleId: string): Promise<Set<StepKey>>; // stored ∪ passos de exercício com getUserExerciseBest != null
export async function completeStep(userId: string, moduleId: string, step: StepKey): Promise<{ ok: true } | { ok: false; reason: 'locked' | 'not_manual' }>;
```
`completeStep` só aceita `learn`/`writing` (`not_manual` para os demais) e recusa com `locked` se `!canComplete`.

- [ ] **Step 1: Testes** (memória, usuário via `createUser` como em `integration.test.ts`) — sem progresso: `getCompletedSteps` vazio; `completeStep(u,'hiragana-vogais','writing')` → `{ok:false, reason:'locked'}`; `completeStep(...,'learn')` → ok, e duas vezes também ok; `completeStep(...,'questions')` → `not_manual`; após `startExerciseAttempt`+`finishExerciseAttempt(…,5,0)` do exercício `ex-hiragana-vowels-char-to-romaji`, `getCompletedSteps` contém `questions`; com 1 erro **não** contém.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/journey` — FAIL.
- [ ] **Step 3: Implementar** as funções (Supabase com `upsert` ignorando conflito; memória com o `Set`), usando `cache` do React só em `getCompletedSteps` se não quebrar os testes.
- [ ] **Step 4: Rodar** `npx vitest run && npx tsc --noEmit` — PASS (30 testes antigos + novos).
- [ ] **Step 5: Commit** `git add -A supabase src && git commit -m "feat(jornada): progresso por etapa"`

### Task 4: API de conclusão

**Files:** Create `src/app/api/modules/[moduleId]/steps/[step]/complete/route.ts`.

**Interfaces — Consumes:** `completeStep`, `getCurrentUser`, `MODULES`. **Produces:** `POST` → 200 `{success:true}`; 401 sem sessão; 404 módulo inexistente/indisponível ou `step` inválido; 409 `{error}` quando `locked`; 400 quando `not_manual`.

- [ ] **Step 1:** implementar o handler fino (`params` é `Promise`), validando `step` contra `JOURNEY_STEPS`.
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npm run build` — sem erros; a rota aparece como `ƒ` no resumo.
- [ ] **Step 3: Commit** `git commit -am "feat(jornada): API de conclusão de etapa"`

### Task 5: Aprender conclui ao chegar no último cartão

**Files:** Modify `src/components/learn/LearnFlashcards.tsx`, `src/app/stage/[stageSlug]/learn/[moduleId]/page.tsx`.

**Interfaces:** `LearnFlashcards` ganha a prop `moduleId: string`; ao exibir o último cartão faz um único `fetch('/api/modules/${moduleId}/steps/learn/complete', { method: 'POST' })` (ignora falha); os links "voltar" (`:65`, `:81`) passam a apontar para `/stage/${stageSlug}/module/${moduleId}`.

- [ ] **Step 1:** implementar a chamada com `useRef` para disparar uma vez; passar `moduleId` na página.
- [ ] **Step 2: Verificar** `npx tsc --noEmit` — sem erros.
- [ ] **Step 3: Commit** `git commit -am "feat(jornada): flashcards concluem o nível Aprender"`

### Task 6: Tela da jornada

**Files:** Create `src/app/stage/[stageSlug]/module/[moduleId]/page.tsx`, `loading.tsx` (usar `PageSkeleton`), `src/components/journey/JourneyMap.tsx`; Modify `src/app/globals.css` (keyframes `march`, `halo`, `pulse` do design se ainda não existirem; respeitar `prefers-reduced-motion`).

**Interfaces — Consumes:** `getCurrentUser`, `getCompletedSteps`, `computeStepStates`, `JOURNEY_STEPS`, `MODULES`, `STAGES`, `getAllUserStats`, `Navbar`, `Petals`, `StageEmblem`. **Produces:**
```tsx
// JourneyMap.tsx ('use client' só se precisar de hover; preferir server)
export function JourneyMap(props: {
  stageSlug: string; moduleId: string;
  steps: Array<JourneyStep & { state: StepState; href: string }>;
}): JSX.Element;
```
`href` por passo: `learn` → `/stage/${s}/learn/${m}`; `writing` → `/stage/${s}/module/${m}/write`; passos com exercício → `/stage/${s}/exercise/${exerciseId}`.

Layout (copiar do design `Nihongo Roadmap.dc.html`, escalado por porcentagem/CSS grid em vez de pixels fixos): cartão à esquerda de 315px (voltar aos módulos, selo "Etapa 1 · Hiragana", círculo あ de 84px, título, "Módulo N de 12", descrição, as vogais, "Etapas concluídas X / 5", "Tempo estimado 15 min", "Melhor tempo" = menor `duration_ms` entre os exercícios do módulo ou "—"), título "Seu caminho", trilha tracejada animada com o trecho concluído em vermelho, nós de 88px (estados concluído/atual com halo/bloqueado), cartão de texto por nó, o cume desenhado sobre o Fuji do fundo, botão "Começar etapa N" com `animate-pulse-btn` + `animate-shine` levando ao `href` do passo atual (ou "Revisar" se tudo concluído), legenda "Bloqueado". Módulo inexistente/`!is_available` → `notFound()`. Sem usuário → `redirect('/login')`. Em largura < 1024px o mapa vira lista vertical.

- [ ] **Step 1:** implementar a página e o componente; trocar o `href` de "Continuar" em `stage/[stageSlug]/page.tsx` para `/stage/hiragana/module/${mod.id}`.
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npx eslint src/components/journey "src/app/stage"` — sem erros novos.
- [ ] **Step 3: Verificar no navegador** (1672×941): sem progresso só o nó 1 é o atual; comparar com o design; sem corte seco em brilhos.
- [ ] **Step 4: Commit** `git add -A src && git commit -m "feat(jornada): tela Seu caminho"`

### Task 7: Guardas e retorno à jornada nos exercícios

**Files:** Modify `src/app/stage/[stageSlug]/exercise/[exerciseId]/page.tsx`, `src/components/exercises/SpeedrunRunner.tsx` (prop opcional `backHref?: string`, padrão `/stage/${stageSlug}`, usada nos links de `:299` e `:317`).

**Interfaces — Consumes:** `JOURNEY_STEPS`, `getCompletedSteps`, `computeStepStates`. Se o exercício pertence a um passo da jornada e o estado do passo é `locked`, `redirect` para `/stage/${stageSlug}/module/${exercise.module_id}`; senão passa `backHref` da jornada ao runner.

- [ ] **Step 1:** implementar a guarda e o `backHref`.
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npx vitest run` — PASS; no navegador, abrir `/stage/hiragana/exercise/ex-hiragana-vowels-mixed` com conta nova redireciona para a jornada.
- [ ] **Step 3: Commit** `git commit -am "feat(jornada): guarda de passos bloqueados e retorno à jornada"`

### Task 8: Nível Escrita (requer o plano C concluído)

**Files:** Create `src/app/stage/[stageSlug]/module/[moduleId]/write/page.tsx`.

**Interfaces — Consumes (do plano C):** `WritingPractice({ characters: Character[]; onComplete: () => void })` em `src/components/writing/WritingPractice.tsx`. Página: guarda igual à da Task 7 para `writing`; um wrapper cliente chama `POST /api/modules/${moduleId}/steps/writing/complete` no `onComplete` e leva à jornada.

- [ ] **Step 1:** implementar a página e o wrapper.
- [ ] **Step 2: Verificar** no navegador: concluir Escrita acende o nó 3 e libera o 4. Se o C ainda não existir, **pular esta tarefa** e deixar o nó 3 com `href` apontando para a jornada e o texto "Em breve".
- [ ] **Step 3: Commit** `git commit -am "feat(jornada): nível Escrita"`

### Task 9: Documentação e verificação final

**Files:** Modify `docs/AI_CONTEXT.md` (mapa de código + estado), `docs/ROADMAP.md`, `docs/CHANGELOG.md`.

- [ ] **Step 1:** atualizar os três documentos (curto; AI_CONTEXT continua enxuto).
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npx vitest run && npm run build` — tudo passa.
- [ ] **Step 3: Verificar** o percurso inteiro no navegador com uma conta de teste: Aprender → Perguntas (0 erros) → Escrita → Romaji → Palavras → Cume; uma tentativa com erro não avança.
- [ ] **Step 4: Commit** `git commit -am "docs: jornada do módulo"`
