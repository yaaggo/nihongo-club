# Visual Identity Overhaul Plan — Japanese Nocturnal Aesthetic

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul the entire visual identity of Nihongo Club to match the provided Japanese nocturnal aesthetic (dark night sky, crimson moon, Mount Fuji, Torii gate, sakura petals), applying the new color palette, typography, and cohesive minimalist atmosphere across all pages and components.

**Architecture:** Tailwind CSS v4 design tokens in `globals.css` with custom theme variables, Google Fonts (Geist, Noto Sans JP, Noto Serif JP), reusable UI components, and full page restyling while preserving all existing functionality and tests.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS v4, Lucide Icons, Vitest.

## Global Constraints

- New Color Palette:
  - Background principal: `#0B0C0F`
  - Background secundário: `#111318`
  - Superfícies: `#171A20`
  - Superfícies elevadas: `#1E222A`
  - Bordas discretas: `#292D35`
  - Texto principal: `#F1F0ED`
  - Texto secundário: `#A1A3AA`
  - Texto desabilitado: `#666A73`
  - Vermelho principal (Crimson): `#B8323C`
  - Vermelho escuro: `#81242D`
  - Vermelho suave: `#D15A61`
  - Sucesso: `#6F9B80`
  - Aviso: `#C49A5A`
- Background image: `public/images/japanese-night-bg.png` prominently featured on Login and Register with an atmospheric dark overlay.
- Tone: Minimalist, serene, elegant, and disciplined. Zero neon, zero bloom, zero glowing borders, zero exaggerated glassmorphism.
- Functional integrity: 100% preservation of auth, anti-cheat duration logic, 3-strikes challenge, 0-errors leaderboard qualification, and client image compression.

---

### Task 1: Design Tokens, Typography & Global Layout
- [ ] Configure `src/app/globals.css` with the exact new palette variables and theme tokens.
- [ ] Configure `src/app/layout.tsx` to include `Noto_Serif_JP` and `Noto_Sans_JP` alongside Geist.

### Task 2: Authentication Pages (Login & Register)
- [ ] Update `src/components/auth/LoginForm.tsx`:
  - Password visibility toggle button.
  - Brand `日` with crimson hanko accent.
  - Tagline: "Aprenda japonês. Supere seus amigos."
  - Primary button in crimson `#B8323C`.
- [ ] Update `src/components/auth/RegisterForm.tsx` matching the same visual language.
- [ ] Update `src/app/login/page.tsx` and `src/app/register/page.tsx` with full-screen `japanese-night-bg.png` and subtle dark overlay.

### Task 3: Global Navigation & UI Components
- [ ] Update `src/components/ui/Navbar.tsx`:
  - Brand logo with red Japanese stamp styling.
  - Clean active indicators with crimson accent `#B8323C`.
  - Refined dropdown / user avatar pill.
- [ ] Update `src/components/ui/Avatar.tsx` to match the `#171A20` / `#1E222A` surface palette.

### Task 4: Dashboard Redesign
- [ ] Update `src/app/dashboard/page.tsx`:
  - Japanese welcome: "おかえりなさい" (Bem-vindo de volta).
  - Crimson highlight cards for Personal Bests.
  - Stage 1 Hiragana hero card with subtle Japanese motifs.
  - Locked stages cards with elegant editorial typography.

### Task 5: Learning Mode & Flashcards
- [ ] Update `src/components/learn/LearnFlashcards.tsx`:
  - Prominent Japanese character styling with `Noto Serif JP` / `Noto Sans JP`.
  - Clean card surface `#171A20` with `#292D35` border.
  - Serene navigation controls and completion summary.

### Task 6: Speedrun & Challenge Runners
- [ ] Update `src/components/exercises/SpeedrunRunner.tsx`:
  - Live timer with crimson accent.
  - Option selection buttons with subtle crimson hover and clean active feedback.
  - Results modal with 100% precision badge.
- [ ] Update `src/components/challenge/ChallengeRunner.tsx`:
  - 3 Strikes / Lives indicator in crimson.
  - Smooth score counter and immediate elimination feedback.

### Task 7: Leaderboards Redesign
- [ ] Update `src/components/leaderboard/LeaderboardTable.tsx`:
  - Top 3 discrete ranking badges (crimson for #1).
  - Clean editorial divider lines and monospace time/error values.
- [ ] Update `src/app/leaderboard/page.tsx` tab switchers and copy.

### Task 8: Profile Page & Editor
- [ ] Update `src/components/profile/ProfileEditor.tsx` and `src/app/profile/page.tsx`:
  - Seamless surface styling, camera icon, and record summaries.

### Task 9: Verification & Build
- [ ] Run test suite (`npm test`) to ensure all 30 tests pass.
- [ ] Run production build (`npm run build`) to ensure 0 compile errors.
- [ ] Update documentation in `/docs`.
- [ ] Commit and push to GitHub.
