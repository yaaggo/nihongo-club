# Escrita com pincel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nível Escrita da jornada: desenhar caracteres com pincel de caligrafia, apagar/desfazer/refazer, guardar SVG leve no navegador e no banco.

**Architecture:** Lógica pura e testável em `src/lib/writing/` (brush, histórico, colisão, SVG). Persistência em `writing_drawings` (Supabase ou memória) com sanitização no servidor. Um componente cliente `WritingPractice` usa Pointer Events sobre um `<svg>`.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, `perfect-freehand`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-02-escrita-pincel-design.md`

## Global Constraints

- SVG guardado: `viewBox="0 0 300 300"`, só `<path d>`; máx. 24 KB e 40 traços; coordenadas com 1 casa decimal.
- Traços esperados: あ 3, い 2, う 2, え 2, お 3.
- Atalhos: `Ctrl+Z` desfaz; `Ctrl+Y` e `Ctrl+Shift+Z` refazem (aceitar `Cmd` no Mac).
- RLS da tabela nova só para `service_role`, como as demais.
- Next.js 16 tem mudanças: `params` é `Promise`; consulte `node_modules/next/dist/docs/` antes de usar API nova.
- UI em português; visual escuro como o resto (fundo `/images/japanese-night-bg.webp`, sem brilhos recortados).

## Review Focus

- SVG hostil (`<script>`, `onload`, `d` com texto) nunca chega ao banco nem é renderizado como HTML.
- Desenho vazio ou com 1 ponto (toque sem arrastar) não cria traço quebrado.
- Desfazer/refazer com histórico vazio não dá erro; um novo traço depois de desfazer descarta o "refazer".
- Concluir o nível sem todos os caracteres, ou com traços a menos, é recusado pelo servidor.
- Recarregar a página restaura os desenhos já salvos.

## Mapa de arquivos

- Create `src/lib/writing/{brush,history,hit,svg}.ts` (+ `__tests__/`).
- Modify `src/types/index.ts` (`Character.stroke_count?`), `src/lib/content/data.ts`, `src/lib/db/index.ts`, `src/lib/journey/service.ts`.
- Create `supabase/migrations/20261104_writing_drawings.sql`.
- Create `src/app/api/modules/[moduleId]/writing/route.ts` (GET) e `src/app/api/modules/[moduleId]/writing/[characterId]/route.ts` (PUT).
- Create `src/components/writing/WritingPractice.tsx`, `src/app/stage/[stageSlug]/module/[moduleId]/write/{page,loading}.tsx`.

---

### Task 1: Pincel

**Files:** Create `src/lib/writing/brush.ts`; Test `src/lib/writing/__tests__/brush.test.ts`; `npm i perfect-freehand`.

**Interfaces — Produces:**
```ts
export interface Point { x: number; y: number; pressure?: number }
export function strokeToPath(points: Point[]): string; // '' se < 2 pontos distintos; senão 'M…Z' com 1 casa decimal
```
Opções do pincel: `size: 14, thinning: 0.65, smoothing: 0.6, streamline: 0.5, simulatePressure: true, start/end taper: 14`, `last: true`.

- [ ] **Step 1: Testes** — `[]` e um único ponto → `''`; três pontos em linha → string que começa com `M`, termina com `Z`, sem `NaN`; nenhum número tem mais de 1 casa decimal (regex `/\d+\.\d{2,}/` não casa); um traço de 60 pontos tem menos de 1500 caracteres.
- [ ] **Step 2:** `npx vitest run src/lib/writing` — FAIL.
- [ ] **Step 3:** instalar a lib e implementar `strokeToPath` com `getStroke` e conversão do contorno em path (curvas quadráticas entre pontos médios).
- [ ] **Step 4:** mesmo comando — PASS.
- [ ] **Step 5: Commit** `git add -A package.json package-lock.json src/lib/writing && git commit -m "feat(escrita): pincel de caligrafia"`

### Task 2: Histórico e apagador

**Files:** Create `src/lib/writing/history.ts`, `src/lib/writing/hit.ts`; Tests `history.test.ts`, `hit.test.ts`.

**Interfaces — Produces:**
```ts
import { Point } from './brush';
export interface Stroke { id: string; points: Point[] }
export interface History { strokes: Stroke[]; undone: Stroke[][]; past: Stroke[][] }
export function createHistory(): History;
export function addStroke(h: History, s: Stroke): History;   // limpa o "refazer"
export function eraseStroke(h: History, id: string): History; // no-op se não existe
export function clearAll(h: History): History;                 // no-op se vazio
export function undo(h: History): History;                     // no-op se sem passado
export function redo(h: History): History;                     // no-op se sem futuro
export function strokeHitsPoint(points: Point[], p: Point, radius: number): boolean; // distância ao polígono-linha
```
Modelo: `past` guarda estados anteriores de `strokes`; `undone` guarda estados desfeitos.

- [ ] **Step 1: Testes** — adicionar 2 traços, `undo` deixa 1, `redo` volta 2; `undo` em vazio devolve o mesmo histórico; `addStroke` após `undo` zera `redo` (o `redo` seguinte é no-op); `eraseStroke` remove só o traço pedido e é desfazível; `clearAll` é desfazível; `strokeHitsPoint` verdadeiro a 3 px de um segmento com raio 8, falso a 30 px, e funciona com um único ponto.
- [ ] **Step 2:** `npx vitest run src/lib/writing` — FAIL.
- [ ] **Step 3:** implementar como funções puras e imutáveis.
- [ ] **Step 4:** mesmo comando — PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(escrita): historico e apagador"`

### Task 3: SVG seguro

**Files:** Create `src/lib/writing/svg.ts`; Test `src/lib/writing/__tests__/svg.test.ts`.

**Interfaces — Produces:**
```ts
export const SVG_SIZE = 300;
export const MAX_SVG_BYTES = 24 * 1024;
export const MAX_STROKES = 40;
export function buildSvg(paths: string[]): string; // <svg viewBox="0 0 300 300" xmlns=…> + <path d="…" fill="currentColor"/> por traço
export function extractPaths(input: string): string[] | null; // só atributos d válidos; null se inválido/grande/muitos traços
```
`d` válido: apenas `[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]`.

- [ ] **Step 1: Testes** — `extractPaths(buildSvg(['M0 0L1 1Z']))` devolve `['M0 0L1 1Z']`; entrada com `<script>` ou `onload=` devolve só os `d` limpos e nada mais após reconstruir (`buildSvg(extractPaths(x)!)` não contém `script` nem `onload`); `d` com letras fora do conjunto (`M0 0 alert(1)`) → `null`; mais de 40 traços → `null`; string > 24 KB → `null`; string vazia → `[]`.
- [ ] **Step 2:** `npx vitest run src/lib/writing` — FAIL.
- [ ] **Step 3:** implementar com regex sobre `<path … d="…"`; nunca usar `innerHTML`.
- [ ] **Step 4:** mesmo comando — PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(escrita): svg seguro"`

### Task 4: Persistência e regra de conclusão

**Files:** Modify `src/types/index.ts` (`stroke_count?: number` em `Character`), `src/lib/content/data.ts` (vogais: 3,2,2,2,3), `src/lib/db/index.ts`, `src/lib/journey/service.ts`; Create `supabase/migrations/20261104_writing_drawings.sql`; Test `src/lib/journey/__tests__/service.test.ts` (acrescentar).

**Interfaces — Produces:**
```ts
// db/index.ts
export interface WritingDrawing { character_id: string; svg: string; stroke_count: number }
export async function getWritingDrawings(userId: string, moduleId: string): Promise<WritingDrawing[]>;
export async function saveWritingDrawing(userId: string, moduleId: string, d: WritingDrawing): Promise<void>; // upsert
```
Em `completeStep(…, 'writing')`: além de `canComplete`, exigir que `getWritingDrawings` cubra todos os `CHARACTERS` do módulo com `stroke_count >= character.stroke_count`; senão `{ ok:false, reason:'incomplete' }` (estender `CompleteResult`; a rota responde 409 com "Faltam desenhos.").

- [ ] **Step 1: Testes** (usuário com `learn`, `questions` concluídos via tentativa 0 erros como nos testes existentes) — `completeStep('writing')` sem desenhos → `incomplete`; com 4 de 5 → `incomplete`; com 5 mas um com traços a menos → `incomplete`; com 5 válidos → `{ ok:true }`; `saveWritingDrawing` duas vezes para o mesmo caractere substitui (um registro).
- [ ] **Step 2:** `npx vitest run src/lib/journey` — FAIL.
- [ ] **Step 3:** implementar tipos, dados, funções do banco (memória: `Map` em `localDb`; Supabase: `upsert` em `writing_drawings`), migração (tabela + RLS `service_role`) e a regra.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `git add -A src supabase && git commit -m "feat(escrita): persistencia dos desenhos e regra de conclusao"`

### Task 5: API dos desenhos

**Files:** Create `src/app/api/modules/[moduleId]/writing/route.ts`, `…/writing/[characterId]/route.ts`; modify `…/steps/[step]/complete/route.ts` (409 para `incomplete`).

**Interfaces — Consumes:** `getWritingDrawings`, `saveWritingDrawing`, `extractPaths`, `buildSvg`, `CHARACTERS`. **Produces:** `GET` → `{ drawings: WritingDrawing[] }`; `PUT` com `{ svg: string }` → `{ success:true, stroke_count }`; 401 sem sessão; 404 módulo/caractere desconhecido; 400 SVG inválido. O servidor guarda `buildSvg(extractPaths(svg))` e `stroke_count = paths.length`.

- [ ] **Step 1:** implementar os handlers (`params` é `Promise`).
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npm run build` — sem erros.
- [ ] **Step 3: Commit** `git commit -am "feat(escrita): API de desenhos"`

### Task 6: Componente `WritingPractice`

**Files:** Create `src/components/writing/WritingPractice.tsx`.

**Interfaces — Consumes:** Tasks 1–3, `Character`. **Produces:**
```tsx
export function WritingPractice(props: {
  moduleId: string; stageSlug: string; characters: Character[];
  initial: WritingDrawing[];   // desenhos já salvos
}): JSX.Element; // 'use client'
```
Comportamento: `<svg viewBox="0 0 300 300">` com `touch-action: none` e Pointer Events (captura do ponteiro); traço em andamento renderizado ao vivo; guia do caractere em fonte serifada japonesa com opacidade baixa e botão liga/desliga; ferramentas Pincel, Apagar traço (usa `strokeHitsPoint`, raio 10), Limpar, Desfazer, Refazer (desabilitados quando sem efeito); atalhos globais conforme Constraints; seletor com marca nos confirmados; "Confirmar caractere" desabilitado até haver traços suficientes e ao confirmar faz `PUT` do SVG; rascunho em `localStorage` (try/catch) por `moduleId:characterId`; ao confirmar o último, `POST …/steps/writing/complete` e `router.push` para a jornada; erros da API mostrados em texto.

- [ ] **Step 1:** implementar o componente usando `createHistory` & cia. em `useReducer`.
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npx eslint src/components/writing` — sem erros novos.
- [ ] **Step 3: Commit** `git commit -am "feat(escrita): componente de pratica com pincel"`

### Task 7: Página `/write`

**Files:** Create `src/app/stage/[stageSlug]/module/[moduleId]/write/page.tsx`, `loading.tsx`.

Server component: `redirect('/login')` sem usuário; `notFound()` para módulo inexistente; guarda — se o estado de `writing` em `computeStepStates(await getCompletedSteps(...))` for `locked`, `redirect` à jornada; carrega `getWritingDrawings` e renderiza Navbar + `WritingPractice` com fundo igual ao da jornada.

- [ ] **Step 1:** implementar página e `loading.tsx` (`PageSkeleton`).
- [ ] **Step 2: Verificar no navegador** com conta nova: a URL redireciona à jornada; após concluir Aprender e Perguntas, abre; desenhar, apagar, `Ctrl+Z`/`Ctrl+Y`, recarregar (desenhos voltam), confirmar os 5 → volta à jornada com o nível 3 concluído e o 4 liberado.
- [ ] **Step 3: Commit** `git commit -am "feat(escrita): pagina do nivel Escrita"`

### Task 8: Documentação e verificação final

**Files:** Modify `docs/AI_CONTEXT.md` (remover o PENDENTE do nível Escrita, mapa de código), `docs/CHANGELOG.md`.

- [ ] **Step 1:** atualizar os dois documentos.
- [ ] **Step 2: Verificar** `npx tsc --noEmit && npx vitest run && npm run build` — tudo passa.
- [ ] **Step 3: Commit** `git commit -am "docs: nivel Escrita"`
