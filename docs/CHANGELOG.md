# CHANGELOG — Nihongo Club

Todas as alterações notáveis deste projeto são registradas neste arquivo.

## [1.1.0] - 2026-11-02
### Adicionado & Reformulado
- **Identidade Visual Japonesa Noturna**:
  - Nova paleta inspirada no cenário noturno japonês: Fundo principal `#0B0C0F`, superfícies `#171A20`, bordas discretas `#292D35` e acento carmesim `#B8323C` (lua de sangue e carimbo Hanko).
  - Background oficial na autenticação (`public/images/japanese-night-bg.png`): Monte Fuji, Torii em silhueta, lua vermelha e sakura, com overlay atmosférico translúcido preservando os elementos centrais.
  - Tipografia japonesa com `Noto Serif JP` para títulos e caracteres em destaque, combinada com `Noto Sans JP` e `Geist`.
  - Marca e carimbo Hanko tradicional (`日`) com a tagline "Aprenda japonês. Supere seus amigos."
- **Autenticação & UX**:
  - Botão de alternância para mostrar/ocultar senha (`Eye`/`EyeOff`) em login e cadastro.
- **Integridade Competitiva**:
  - Regra de Leaderboard Speedrun: Apenas tentativas sem erros (0 erros / 100% precisão) se qualificam para o ranking. Tentativas com erros registram feedback ao usuário sem poluir a tabela.
- **Otimização de Mídia**:
  - Compressão de fotos de perfil no cliente via Canvas API (`compressImageToFitLimit`) com redução de resolução e qualidade progressiva para respeitar rigorosamente o limite de 2MB do Supabase Storage.
- **Suíte de Testes**:
  - 30 testes unitários e de integração verdes cobrindo autenticação, sessões, compressão de imagens, geradores de exercício e banco de dados.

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
