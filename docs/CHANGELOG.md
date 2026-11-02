# CHANGELOG — Nihongo Club

Todas as alterações notáveis deste projeto são registradas neste arquivo.

## [1.0.0] - 2026-11-02
### Adicionado
- **Arquitetura Base**: Next.js 16 (App Router), React 19, TypeScript e Tailwind CSS com tema Dark Mode minimalista (`#101114`, `#191B20`, `#22252B`, `#A78BFA`).
- **Autenticação Segura por Username**:
  - Cadastro e login utilizando apenas `username` e `password`.
  - Hashing seguro via `scrypt` com salt aleatório e proteção contra timing attacks.
  - Sessões criptografadas com cookies HTTP-only e identificador determinístico interno `username@nihongo.local`.
- **Persistência de Dados & Storage**:
  - Suporte completo ao Supabase PostgreSQL com migrações em `supabase/migrations/20261102_initial_schema.sql` e seed em `supabase/seed.sql`.
  - Views otimizadas de Leaderboard (`view_exercise_leaderboard` e `view_stage_challenge_leaderboard`).
  - Storage para avatares com validação de formato (PNG, JPEG, WebP) e tamanho máximo de 2MB.
  - Adaptador de fallback local para desenvolvimento offline e execução imediata de testes.
- **Conteúdo Educacional (Etapa 1 — Hiragana)**:
  - Módulo 1 (Vogais: `あ`, `い`, `う`, `え`, `お`) com pronúncia autêntica e mnemônicas.
  - Modo Aprender (Flashcards visuais com navegação fluida e indicador de progresso).
  - Próximos módulos (Linhas K, S, T... e etapas Katakana/Kanji) cadastrados como bloqueados/planejados.
- **Competição Tipo 1 — Speedruns Individuais**:
  - Exercício 1: Reconhecimento de Caracteres (Romaji -> Hiragana).
  - Exercício 2: Leitura em Romaji (Hiragana -> Romaji).
  - Exercício 3: Desafio Misto (ambos os sentidos alternados).
  - Cronômetro no frontend e validação server-authoritative com cálculo de duração oficial pelo servidor.
  - Leaderboards individuais ordenadas pelo menor tempo em milissegundos.
- **Competição Tipo 2 — Desafio Geral da Etapa (3 Erros)**:
  - Modo sobrevivência com 3 vidas (*hearts/strikes*).
  - Encerramento automático no 3º erro.
  - Leaderboard geral da etapa ordenada pelo maior número de acertos.
- **Dashboard & Perfil**:
  - Visão geral dos recordes pessoais e etapas disponíveis.
  - Edição de nome de exibição e upload de fotos de perfil.
- **Testes & Deploy**:
  - 27 testes unitários e de integração passando com Vitest.
  - Build de produção verificado com sucesso (`next build`).
  - Guia completo de deploy gratuito na Vercel e Supabase em `docs/DEPLOYMENT.md`.
