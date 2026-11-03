# Módulo 2: Linha K (か, き, く, け, こ) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o Módulo 2 completo (Linha K: か, き, く, け, こ) da Etapa 1 Hiragana, com regra de aprendizado cumulativo (Vogais + Linha K), 10 palavras (incluindo palavras de 3 e 4 hiraganas), volume expandido de exercícios e integração total com a jornada no Monte Fuji com Portão Torii e Modo Tempo 60s.

**Architecture:** O sistema adota uma arquitetura orientada a dados (`src/lib/content/data.ts`) e funções puras de gerador (`src/lib/exercises/generator.ts`) onde o conteúdo acumulado é derivado da ordem do módulo atual (`order_index <= current.order_index`). As rotas de exercícios e jornada herdam automaticamente a regra cumulativa sem duplicação de lógica.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-03-modulo-2-linha-k-design.md`

## Global Constraints
- Sem regressões nos 115 testes existentes.
- Padrão oficial do Portão Torii no Cume (`summit`) mantido inalterado com seletor flutuante minimalista e hover sutil.
- Responsividade total garantida para palavras de 3 a 4 caracteres em telas mobile (>= 360px).
- Modos e exercícios acumulativos nunca introduzem caracteres além do conjunto aprendido até o módulo (`{あ, い, う, え, お, か, き, く, け, こ}`).

## Review Focus
1. Montagem de palavras de 4 hiraganas (ex: `おおきい`) no teclado virtual com repetições do caractere `お` e `い`.
2. Acesso à rota `/stage/hiragana/module/hiragana-linha-k` liberado quando o Módulo 1 estiver concluído ou para o admin.
3. Gerador de exercícios sorteando palavras e caracteres acumulados para o Módulo 2 sem vazar caracteres de módulos futuros.
4. Desafio Final no Portão Torii do Módulo 2 validando a conclusão do módulo e liberando o Modo Tempo Linha K (`challenge-linha-k-tempo`).
5. Responsividade dos cards e tiles de palavras com 3 e 4 caracteres sem transbordamento visual.

---

### Task 1: Banco de Dados de Conteúdo (Caracteres, Palavras, Exercícios e Desafio da Linha K)

**Files:**
- Modify: `src/lib/content/data.ts`
- Test: `src/lib/content/__tests__/linha-k-content.test.ts`

**Interfaces:**
- Produces:
  - `MODULES`: `hiragana-linha-k` com `is_available: true`.
  - `CHARACTERS`: 5 caracteres `hiragana-ka`, `hiragana-ki`, `hiragana-ku`, `hiragana-ke`, `hiragana-ko`.
  - `WORDS`: 10 palavras `word-k-*` (`kao`, `eki`, `aki`, `ike`, `koe`, `akai`, `kioku`, `keiko`, `kikai`, `ookii`).
  - `EXERCISES`: 4 exercícios `ex-hiragana-k-*` (`char_to_romaji`, `romaji_to_char`, `word`, `mixed`).
  - `STAGE_CHALLENGES`: `challenge-linha-k-tempo` com `time_limit_ms: 60000`.

- [ ] **Step 1: Escrever teste unitário para o conteúdo do Módulo 2**
Criar `src/lib/content/__tests__/linha-k-content.test.ts` verificando:
- Módulo `hiragana-linha-k` ativo (`is_available === true`).
- 5 caracteres da Linha K cadastrados com ordem, mnemônica e `stroke_count`.
- 10 palavras cadastradas para o módulo, validando que todas usam apenas caracteres de `{あ, い, う, え, お, か, き, く, け, こ}` e que existem palavras com 3 e 4 caracteres (`akai`, `kioku`, `keiko`, `kikai`, `ookii`).
- 4 exercícios vinculados a `hiragana-linha-k` com `question_count` aumentados (10, 10, 14, 16).
- Desafio de tempo `challenge-linha-k-tempo`.

- [ ] **Step 2: Executar teste para confirmar falha inicial**
Run: `npx vitest run src/lib/content/__tests__/linha-k-content.test.ts`
Expected: FAIL (conteúdo ainda não cadastrado).

- [ ] **Step 3: Cadastrar dados em `src/lib/content/data.ts`**
Atualizar `INITIAL_MODULES`, `INITIAL_CHARACTERS`, `INITIAL_WORDS`, `INITIAL_EXERCISES` e `INITIAL_STAGE_CHALLENGES` com todos os dados especificados.

- [ ] **Step 4: Executar teste para confirmar aprovação**
Run: `npx vitest run src/lib/content/__tests__/linha-k-content.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
`git add src/lib/content/data.ts src/lib/content/__tests__/linha-k-content.test.ts`
`git commit -m "feat(content): cadastrar caracteres, palavras e exercicios do modulo 2 linha k"`

---

### Task 2: Regra de Aprendizado Cumulativo no Gerador de Exercícios

**Files:**
- Modify: `src/lib/exercises/generator.ts`
- Modify: `src/app/api/exercises/[id]/start/route.ts`
- Test: `src/lib/exercises/__tests__/cumulative-generator.test.ts`

**Interfaces:**
- Consumes: `CHARACTERS`, `WORDS`, `MODULES`, `EXERCISES` de `src/lib/content/data.ts`.
- Produces:
  - `getCumulativeCharacters(moduleId: string): Character[]`
  - `getCumulativeWords(moduleId: string): Word[]`
  - `generateExerciseQuestions(exerciseType: ExerciseType, count?: number, availableCharacters?: Character[], availableWords?: Word[]): GeneratedQuestion[]`

- [ ] **Step 1: Escrever teste de regra cumulativa**
Criar `src/lib/exercises/__tests__/cumulative-generator.test.ts`:
- Para `hiragana-vogais`, `getCumulativeCharacters` retorna exatamente 5 caracteres.
- Para `hiragana-linha-k`, `getCumulativeCharacters` retorna 10 caracteres (vogais + linha K).
- Para `hiragana-linha-k`, `getCumulativeWords` retorna 18 palavras (8 vogais + 10 linha K).
- `tilesFor` gera peças de montagem com repetição suficiente para palavras com caracteres duplicados como `おおきい`.
- Questões geradas para o Módulo 2 contêm palavras e caracteres acumulados.

- [ ] **Step 2: Executar teste para confirmar falha**
Run: `npx vitest run src/lib/exercises/__tests__/cumulative-generator.test.ts`
Expected: FAIL (funções cumulativas ainda não implementadas).

- [ ] **Step 3: Implementar lógica cumulativa em `generator.ts` e injetar em `start/route.ts`**
- Adicionar `getCumulativeCharacters` e `getCumulativeWords` em `generator.ts`.
- Atualizar `generateExerciseQuestions` para receber `availableWords?: Word[]`.
- No endpoint `POST /api/exercises/[id]/start`, resolver os caracteres e palavras cumulativos do `exercise.module_id` antes de chamar `generateExerciseQuestions`.

- [ ] **Step 4: Executar testes de gerador para confirmar aprovação**
Run: `npx vitest run src/lib/exercises/__tests__/`
Expected: PASS (todos os testes de gerador passando).

- [ ] **Step 5: Commit**
`git add src/lib/exercises/generator.ts src/app/api/exercises/[id]/start/route.ts src/lib/exercises/__tests__/cumulative-generator.test.ts`
`git commit -m "feat(exercises): implementar regra de aprendizado cumulativo no gerador de questoes"`

---

### Task 3: Jornada no Monte Fuji e Desbloqueio do Módulo 2

**Files:**
- Modify: `src/lib/journey/steps.ts`
- Modify: `src/lib/journey/service.ts`
- Modify: `src/app/stage/[stageSlug]/page.tsx`
- Test: `src/lib/journey/__tests__/linha-k-journey.test.ts`

**Interfaces:**
- Consumes: Módulos e exercícios do Módulo 2.
- Produces:
  - `exerciseIdForStep(step: StepKey, moduleId?: string): string`
  - Desbloqueio dinâmico do Módulo 2 na tela `/stage/hiragana` baseado no status de conclusão do Módulo 1.

- [ ] **Step 1: Escrever teste de jornada para o Módulo 2**
Criar `src/lib/journey/__tests__/linha-k-journey.test.ts`:
- `exerciseIdForStep` com `moduleId = 'hiragana-linha-k'` retorna os IDs corretos (`ex-hiragana-k-*`).
- `challenge-linha-k-tempo` mapeado corretamente para `hiragana-linha-k`.
- Passos da jornada do Módulo 2 desbloqueiam na ordem correta até o cume do Portão Torii.

- [ ] **Step 2: Executar teste para confirmar falha**
Run: `npx vitest run src/lib/journey/__tests__/linha-k-journey.test.ts`
Expected: FAIL.

- [ ] **Step 3: Atualizar `steps.ts`, `service.ts` e `stage/[stageSlug]/page.tsx`**
- Em `steps.ts`: atualizar `exerciseIdForStep` para aceitar `moduleId` e retornar os IDs dos exercícios do Módulo 2.
- Em `service.ts`: registrar `challenge-linha-k-tempo` em `CHALLENGE_MAP`.
- Em `stage/[stageSlug]/page.tsx`: calcular `isUnlocked` do card `hiragana-linha-k` dinamicamente (ativo se o Módulo 1 estiver concluído ou se for admin).

- [ ] **Step 4: Executar testes de jornada para confirmar aprovação**
Run: `npx vitest run src/lib/journey/__tests__/`
Expected: PASS.

- [ ] **Step 5: Commit**
`git add src/lib/journey/steps.ts src/lib/journey/service.ts src/app/stage/[stageSlug]/page.tsx src/lib/journey/__tests__/linha-k-journey.test.ts`
`git commit -m "feat(journey): integrar jornada no monte fuji e desbloqueio dinamico do modulo 2"`

---

### Task 4: UI Responsiva para Palavras de 3 a 4 Caracteres no Tutorial e Exercícios

**Files:**
- Modify: `src/components/words/WordsTutorial.tsx`
- Modify: `src/components/exercise/ExerciseRunner.tsx`
- Test: `src/components/words/__tests__/WordsTutorial.test.tsx`

**Interfaces:**
- Consumes: Lista de palavras de 10 itens com palavras de 2, 3 e 4 hiraganas.
- Produces:
  - Renderização fluida de palavras maiores sem quebra ou overflow visual.
  - Teclado de montagem de *tiles* com suporte a `flex-wrap` e espaçamento adaptativo.

- [ ] **Step 1: Atualizar testes do WordsTutorial para suportar palavras de 3 e 4 caracteres**
Em `src/components/words/__tests__/WordsTutorial.test.tsx`, adicionar teste com palavra de 4 caracteres (`おおきい`) verificando a montagem completa e responsividade.

- [ ] **Step 2: Executar teste de componente**
Run: `npx vitest run src/components/words/__tests__/WordsTutorial.test.tsx`
Expected: PASS ou ajustes necessários de montagem.

- [ ] **Step 3: Refinar estilos de layout responsivo em `WordsTutorial.tsx` e `ExerciseRunner.tsx`**
- Ajustar área dos blocos selecionados: `flex flex-wrap gap-2 sm:gap-3 justify-center min-h-[56px]`.
- Ajustar tamanho da tipografia japonesa: `text-3xl sm:text-4xl md:text-5xl` com redimensionamento proporcional dependendo do tamanho da palavra.

- [ ] **Step 4: Executar testes completos da suíte**
Run: `npx vitest run`
Expected: PASS (todos os testes verdes).

- [ ] **Step 5: Commit**
`git add src/components/words/WordsTutorial.tsx src/components/exercise/ExerciseRunner.tsx src/components/words/__tests__/WordsTutorial.test.tsx`
`git commit -m "feat(ui): garantir responsividade fluida para palavras de 3 a 4 hiraganas no tutorial e exercicios"`

---

### Task 5: Verificação Completa de Sistema, Build e Deploy

**Files:**
- Verify: Todas as rotas de ponta a ponta (`/stage/hiragana`, `/stage/hiragana/module/hiragana-linha-k`, `/write`, `/words`, `/exercise`, `/challenge`)

- [ ] **Step 1: Executar verificação de tipagem TypeScript**
Run: `npx tsc --noEmit`
Expected: 0 erros.

- [ ] **Step 2: Executar suíte completa de testes unitários e de integração**
Run: `npx vitest run`
Expected: 100% de testes passando.

- [ ] **Step 3: Executar build de produção do Next.js**
Run: `npm run build`
Expected: Compilação bem-sucedida de todas as rotas estáticas e dinâmicas.

- [ ] **Step 4: Commit e Push para Deploy na Vercel**
`git push origin main`
Expected: Deploy automatizado na Vercel atualizado com o Módulo 2 ativo.
