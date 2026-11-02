# Pronúncia por Voz (Web Speech API) & Mnemônica Personalizada Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement native Japanese speech synthesis for characters and vocabulary words, and allow users to create and persist their own custom mnemonics ("Com o que se parece para você?") in Supabase and the local in-memory fallback.

**Architecture:** 
- A client-side audio utility leveraging the browser's native `window.speechSynthesis` configured with Japanese locale (`ja-JP`) and calibrated speech rate.
- A new `user_character_mnemonics` table in Supabase and `localDb` fallback store in `src/lib/db/index.ts`, coupled with an authenticated API endpoint (`/api/characters/[characterId]/mnemonic`).
- Interactive UI updates in `LearnFlashcards.tsx` (speaker button + editable mental hook with auto-save) and `WordsTutorial.tsx` (audio playback for vocabulary).

**Tech Stack:** Next.js 16 (App Router), React 19, Web Speech API (`SpeechSynthesisUtterance`), Supabase PostgreSQL / In-Memory Store, Vitest, Lucide React.

**Spec:** Documento aprovado na conversa: voz com Web Speech API nativa + mnemônica personalizada persistida por usuário.

## Global Constraints
- Must work reliably without external audio files.
- SSR safe (no access to `window` or `window.speechSynthesis` during server rendering).
- Speech synthesis must cancel any in-flight utterance when a new sound is triggered to avoid queued playback lag.
- Custom mnemonics must be tied to the authenticated user ID and persist across sessions.
- Default mnemonics in `src/lib/content/data.ts` remain as suggestions if the user has not written their own.
- All existing 100 tests must continue passing.

## Review Focus
- Browser without `window.speechSynthesis` support (graceful no-op, button disabled or silent fallback).
- Voice selection fallback: if `ja-JP` specific voice is absent, ensure `lang = 'ja-JP'` is still set so browser attempts OS-level phonetic mapping.
- Unauthenticated requests to mnemonic API return 401 Unauthorized.
- Empty or whitespace-only mnemonic resets or trims properly.
- Hot-reload and offline test mode works seamlessly via `globalThis.__nihongoDbStore`.

---

### Task 1: Web Speech API Audio Utility & Tests

**Files:**
- Create: `src/lib/audio/speech.ts`
- Test: `src/lib/audio/__tests__/speech.test.ts`

**Interfaces:**
- Produces:
  - `isSpeechSupported(): boolean`
  - `playJapaneseText(text: string, options?: { rate?: number; pitch?: number }): boolean`

- [ ] **Step 1: Write the failing tests for `isSpeechSupported` and `playJapaneseText`**
- [ ] **Step 2: Run test to verify it fails (`npm test src/lib/audio/__tests__/speech.test.ts`)**
- [ ] **Step 3: Implement `src/lib/audio/speech.ts` with `window.speechSynthesis`, `ja-JP` voice matching and cancellation**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit task**

---

### Task 2: Database Migration & Storage Layer for User Mnemonics

**Files:**
- Create: `supabase/migrations/20261102190500_user_character_mnemonics.sql`
- Modify: `src/lib/db/index.ts`
- Test: `src/lib/db/__tests__/mnemonics.test.ts`

**Interfaces:**
- Consumes: `users(id)`
- Produces in `src/lib/db/index.ts`:
  - `getUserCharacterMnemonics(userId: string, characterIds: string[]): Promise<Record<string, string>>`
  - `saveUserCharacterMnemonic(userId: string, characterId: string, mnemonic: string): Promise<void>`

- [ ] **Step 1: Create Supabase migration `20261102190500_user_character_mnemonics.sql`**
- [ ] **Step 2: Write tests in `src/lib/db/__tests__/mnemonics.test.ts` for saving and retrieving mnemonics in the local store and Supabase**
- [ ] **Step 3: Run test to verify it fails**
- [ ] **Step 4: Implement `getUserCharacterMnemonics` and `saveUserCharacterMnemonic` in `src/lib/db/index.ts`**
- [ ] **Step 5: Run test to verify it passes**
- [ ] **Step 6: Commit task**

---

### Task 3: API Endpoint for Character Mnemonics

**Files:**
- Create: `src/app/api/characters/[characterId]/mnemonic/route.ts`
- Test: `src/app/api/characters/[characterId]/mnemonic/__tests__/route.test.ts`

**Interfaces:**
- Consumes: `getCurrentUser()` from `@/lib/auth/get-user`, `saveUserCharacterMnemonic` from `@/lib/db`
- Produces: `PUT /api/characters/[characterId]/mnemonic` accepting `{ mnemonic: string }`

- [ ] **Step 1: Write tests for PUT endpoint (handling auth check, invalid payload, successful update)**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement route handler in `src/app/api/characters/[characterId]/mnemonic/route.ts`**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit task**

---

### Task 4: UI Integration in LearnFlashcards ("Com o que se parece?" & Áudio)

**Files:**
- Modify: `src/app/stage/[stageSlug]/learn/[moduleId]/page.tsx`
- Modify: `src/components/learn/LearnFlashcards.tsx`
- Test: `src/components/learn/__tests__/LearnFlashcards.test.tsx`

**Interfaces:**
- Consumes: `playJapaneseText` from `@/lib/audio/speech`, `getUserCharacterMnemonics` from `@/lib/db`

- [ ] **Step 1: Update page server component to fetch user's custom mnemonics and pass to `LearnFlashcards`**
- [ ] **Step 2: Add audio button with speaker icon (`Volume2`) on the flashcard and character grid**
- [ ] **Step 3: Replace static mnemonic display with editable "Com o que se parece para você?" card**
- [ ] **Step 4: Implement auto-save on blur with visual indicator ("Salvo" / "Salvando...") and button "Ver sugestão"**
- [ ] **Step 5: Write component tests checking audio trigger and mnemonic editing**
- [ ] **Step 6: Run tests to verify they pass**
- [ ] **Step 7: Commit task**

---

### Task 5: UI Integration in WordsTutorial (Audio for Vocabulary)

**Files:**
- Modify: `src/components/words/WordsTutorial.tsx`
- Test: `src/lib/words/__tests__/tutorial.test.ts`

**Interfaces:**
- Consumes: `playJapaneseText` from `@/lib/audio/speech`

- [ ] **Step 1: Add speaker button (`Volume2`) next to the word kana in `PresentCard` and `PracticeCard`**
- [ ] **Step 2: Trigger audio playback on speaker click**
- [ ] **Step 3: Verify existing word tutorial tests and component rendering**
- [ ] **Step 4: Commit task**

---

### Task 6: Push Database Migration to Remote Supabase & Full Verification

**Files:**
- Remote DB: Supabase (`usfxddwlsytfravzwyff`)

- [ ] **Step 1: Run `npm run db:push` to apply `20261102190500_user_character_mnemonics.sql` to remote Supabase**
- [ ] **Step 2: Run `npm run db:status` to verify migration is applied remotely**
- [ ] **Step 3: Run `npm test` across the entire test suite**
- [ ] **Step 4: Run `npm run build` to verify Next.js production build**
- [ ] **Step 5: Final commit**
