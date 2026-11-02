# Nihongo Club — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, functional, minimalist gamified Japanese learning web platform ("Nihongo Club") featuring username-based authentication, Supabase persistence, individual timed speedrun exercises, and a 3-strikes stage challenge with dedicated leaderboards.

**Architecture:** Next.js App Router (React 19 / TypeScript / Tailwind CSS) with a clean dark-mode visual hierarchy, server-authoritative attempt tracking and timer verification, Supabase PostgreSQL storage with Row-Level Security, and Supabase Storage for profile avatars.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Better Auth / Secure Username Session Handler, Supabase (PostgreSQL + Storage), Vitest / React Testing Library.

**Spec:** User specification for Nihongo Club (Hiragana Vowels MVP + Speedrun Exercises & 3-Strikes Survival Challenge).

## Global Constraints

- 100% Free Tier compatible: Supabase Free, Vercel Hobby, zero paid APIs or subscriptions.
- Visual style: Minimalist dark mode (`#101114` background, `#191B20` surface, `#22252B` secondary surface, `#F1F1F1` primary text, `#9297A1` secondary text, `#A78BFA` accent). No exaggerated glow, glassmorphism or neon.
- Authentication: Username and password ONLY. No public email or social login. Internal deterministic email mapping (`username@nihongo.local`) for provider compatibility.
- Gamification pivot: No XP or level grind as core metric. Competitive system built on:
  1. Individual speedrun exercises (ranked by lowest valid duration in ms).
  2. 3-Strikes Stage Challenge (ranked by maximum correct answers before 3 errors).
- Server-authoritative: Timers, scores, and strikes are tracked and validated on the server to prevent client-side score forgery.
- Content scope for v1: Stage 1 (Hiragana), Module 1 (Vowels: あ, い, う, え, お). Subsequent modules locked/planned.

## Review Focus

1. **Anti-cheat timer manipulation**: Client sends forged completion time or tampers with question results; server must reject client-supplied duration and compute elapsed time via server timestamps and validate answers against server key.
2. **Username uniqueness and sanitize**: Registration with uppercase/lowercase collisions or malicious characters; server must normalize and enforce strict alphanumeric format `[a-zA-Z0-9_]{3,20}`.
3. **Stage Challenge termination on 3rd error**: When a player commits their 3rd error, the session must immediately terminate and prevent subsequent answers from being accepted.
4. **Leaderboard ranking tiebreakers**: Users with identical completion times or correct answer counts must be broken deterministically by error count and timestamp.
5. **Storage file security**: Avatar uploads must validate MIME type (PNG, JPEG, WebP) and size limit (< 2MB) before upload to Supabase Storage.

---

### Task 1: Scaffolding and Environment Configuration
- [ ] Initialize Next.js project with TypeScript, Tailwind CSS, ESLint, and App Router.
- [ ] Configure Tailwind theme tokens for `#101114`, `#191B20`, `#22252B`, `#F1F1F1`, `#9297A1`, `#A78BFA`.
- [ ] Setup Vitest testing framework for unit and integration testing.
- [ ] Create `.env.example` with Supabase and Auth environment variables.

### Task 2: Core Documentation Suite (`/docs`)
- [ ] Create `/docs/PROJECT_OVERVIEW.md`.
- [ ] Create `/docs/ARCHITECTURE.md`.
- [ ] Create `/docs/DATABASE.md`.
- [ ] Create `/docs/ROADMAP.md`.
- [ ] Create `/docs/CHANGELOG.md`.
- [ ] Create `/docs/AI_CONTEXT.md`.

### Task 3: Database Schema & Migration Scripts
- [ ] Create PostgreSQL schema: `users`, `profiles`, `stages`, `modules`, `characters`, `exercises`, `exercise_attempts`, `stage_challenges`, `stage_challenge_attempts`.
- [ ] Implement SQL views and queries for Individual Exercise Leaderboard (lowest `duration_ms` first) and Stage Challenge Leaderboard (highest `correct_answers` first).
- [ ] Implement seed data script for Stage 1 (Hiragana), Module 1 (Vowels あ, い, う, え, お), individual exercises, and the Stage Challenge.
- [ ] Create Supabase client library with local database fallback mock adapter for development/tests without external connection.

### Task 4: Authentication System (Username + Password)
- [ ] Implement username validation (length, character set, uniqueness).
- [ ] Implement secure password hashing (Argon2id / Scrypt / Bcrypt) and session cookie management (HTTP-only, SameSite, Secure).
- [ ] Implement API routes: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`.
- [ ] Implement Auth middleware to protect private routes (`/dashboard`, `/profile`, `/learn`, `/stage`).
- [ ] Unit test auth flow (registration, duplicate rejection, valid login, invalid login, logout).

### Task 5: User Profile & Avatar Storage
- [ ] Implement `/api/profile/update` (display name change).
- [ ] Implement `/api/profile/avatar` (upload avatar with type and size validation to Supabase Storage).
- [ ] Create Avatar UI component with fallback to initials.

### Task 6: Educational Content Architecture & Learn Mode
- [ ] Implement static/dynamic content loader for Stages, Modules, and Characters.
- [ ] Build "Modo Aprender" (Flashcard study viewer for あ, い, う, え, お) with romaji, audio/phonetic description, next/prev navigation, and progress tracker.

### Task 7: Individual Timed Speedrun Exercises & Leaderboard
- [ ] Implement Exercise Runner UI:
  - Exercise 1: Char to Romaji.
  - Exercise 2: Romaji to Char.
  - Exercise 3: Mixed.
- [ ] Implement Server-authoritative session APIs:
  - `POST /api/exercises/[id]/start` (creates attempt with server `started_at`).
  - `POST /api/exercises/[id]/finish` (computes server elapsed time `duration_ms`, validates answers, stores attempt).
- [ ] Implement Exercise Results modal (duration, personal record comparison, errors).
- [ ] Implement Individual Exercise Leaderboard UI (rank, avatar, username, best time, errors).

### Task 8: Stage Challenge (3-Strikes Survival) & Stage Leaderboard
- [ ] Implement Stage Challenge Runner UI:
  - Strikes tracker (3 hearts/indicators).
  - Score counter.
  - Dynamic question display.
- [ ] Implement Server-authoritative Challenge APIs:
  - `POST /api/challenges/[id]/start`.
  - `POST /api/challenges/[id]/answer` (validates answer, increments strikes; terminates automatically on 3rd error with server duration).
- [ ] Implement Challenge Results view (total correct, total duration, personal best).
- [ ] Implement Stage Challenge Leaderboard UI (rank, avatar, username, correct answers, duration).

### Task 9: Dashboard & Navigation UI
- [ ] Implement Dashboard with:
  - Top header: user avatar, display name, quick link to profile.
  - Overview cards: Stage 1 status, personal records summary, challenge best score.
  - Stage 1 Hiragana card (active) + Upcoming Stages (Katakana, Vocabulary, Grammar, Kanji - locked/planned).
  - Navigation between Study, Speedrun Exercises, Stage Challenge, and Global Leaderboards.
- [ ] Refine minimal, elegant dark theme aesthetics according to design guidelines.

### Task 10: Verification, Testing & Build
- [ ] Write integration and end-to-end tests for all core flows.
- [ ] Verify test suite passes (`npm test`).
- [ ] Verify production build (`npm run build`).
- [ ] Update documentation and prepare deploy guides.
