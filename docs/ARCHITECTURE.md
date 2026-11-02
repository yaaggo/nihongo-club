# ARCHITECTURE — Nihongo Club

## 1. Visão Arquitetural

A arquitetura do **Nihongo Club** segue os princípios de separação de responsabilidades, previsibilidade e autoridade do servidor (*server-authoritative design*).

```
┌─────────────────────────────────────────────────────────────┐
│                       Client (Browser)                      │
│   Next.js App Router UI (React Components / Tailwind CSS)    │
│   - Minimalist Dark UI (#101114, #191B20, #22252B, #A78BFA) │
│   - Exercise Runner (Local Timer Display, Instant Feedback) │
│   - Challenge Runner (Hearts/Strikes UI, Realtime Counter)  │
└──────────────┬──────────────────────────────▲───────────────┘
               │ HTTP Requests                │ Responses
               ▼                              │
┌─────────────────────────────────────────────────────────────┐
│                 Next.js Server (App Router)                 │
│  ┌───────────────────────┐      ┌────────────────────────┐  │
│  │   Auth & Middleware   │      │   Anti-Cheat Session   │  │
│  │   (Session Cookies)   │      │   Attempt Validation   │  │
│  └───────────┬───────────┘      └───────────┬────────────┘  │
│              │                              │               │
│  ┌───────────▼───────────┐      ┌───────────▼────────────┐  │
│  │ Educational Content   │      │ Storage Service        │  │
│  │ Data-driven registry  │      │ (Supabase Avatars)     │  │
│  └───────────┬───────────┘      └───────────┬────────────┘  │
└──────────────┼──────────────────────────────┼───────────────┘
               │ Database Queries             │ S3 Storage API
               ▼                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Supabase Infrastructure                 │
│  - PostgreSQL Database (Tables, Constraints, Indexes)       │
│  - Leaderboard Views (Window functions for top records)     │
│  - Row Level Security (RLS) policies                        │
│  - Storage Bucket ("avatars" with MIME & size restrictions) │
└─────────────────────────────────────────────────────────────┘
```

## 2. Estrutura de Pastas

```
├── .env.example              # Modelo de variáveis de ambiente
├── docs/                     # Documentação viva do sistema
│   ├── AI_CONTEXT.md
│   ├── ARCHITECTURE.md
│   ├── CHANGELOG.md
│   ├── DATABASE.md
│   ├── PROJECT_OVERVIEW.md
│   ├── ROADMAP.md
│   └── superpowers/plans/
├── public/                   # Recursos estáticos
├── src/
│   ├── app/                  # Next.js App Router
│   │   ├── (auth)/           # Rotas de login e cadastro
│   │   │   ├── login/
│   │   │   └── register/
│   │   ├── (dashboard)/      # Rotas autenticadas
│   │   │   ├── dashboard/
│   │   │   ├── profile/
│   │   │   ├── stage/
│   │   │   │   └── [stageSlug]/
│   │   │   │       ├── exercise/[exerciseId]/
│   │   │   │       ├── challenge/[challengeId]/
│   │   │   │       └── learn/[moduleId]/
│   │   │   └── leaderboard/
│   │   ├── api/              # Endpoints da API REST
│   │   │   ├── auth/         # Register, Login, Logout, Me
│   │   │   ├── profile/      # Update, Avatar
│   │   │   ├── exercises/    # Start, Finish, Leaderboards
│   │   │   └── challenges/   # Start, Answer, Finish, Leaderboards
│   │   ├── layout.tsx        # Layout raiz dark mode
│   │   └── page.tsx          # Redirecionamento inteligente
│   ├── components/           # Componentes modulares
│   │   ├── ui/               # Botões, inputs, cards, modais
│   │   ├── auth/             # Formulários de auth
│   │   ├── dashboard/        # Cards de progresso, status de etapas
│   │   ├── exercises/        # Runner cronometrado, tela de resultados
│   │   ├── challenge/        # Runner com 3 erros, contador de acertos
│   │   └── leaderboard/      # Tabelas de ranking formatadas
│   ├── lib/                  # Utilitários e serviços
│   │   ├── auth/             # Lógica de sessões, hashing, validação
│   │   ├── content/          # Registro estático/dinâmico de etapas e módulos
│   │   ├── db/               # Cliente Supabase e queries
│   │   └── storage/          # Upload e manipulação de avatares
│   └── types/                # Definições TypeScript globais
```

## 3. Decisões Arquiteturais Relevantes

### 3.1. Autoridade do Servidor e Integridade Competitiva (Anti-Cheat)
- **Exercícios Cronometrados**:
  1. O cliente chama `POST /api/exercises/[id]/start`. O servidor cria a tentativa no banco e registra `started_at = NOW()`.
  2. O cliente joga com cronômetro visual em tempo real no browser para fluidez perfeita.
  3. Ao finalizar, o cliente envia as respostas via `POST /api/exercises/[id]/finish`.
  4. O servidor valida a integridade: confere o gabarito de cada resposta, calcula `duration_ms = NOW() - started_at` diretamente no servidor, e armazena o resultado oficial. Qualquer tentativa de enviar tempo falsificado pelo frontend é rejeitada.
- **Desafio Geral (3 Erros)**:
  1. O servidor mantém o estado da tentativa. A cada resposta enviada via `POST /api/challenges/[id]/answer`, o servidor valida se o caractere confere e incrementa os erros ou acertos.
  2. Ao atingir o 3º erro, o servidor encerra a sessão imediatamente, marca o timestamp de encerramento e não aceita mais respostas para aquele `attempt_id`.

### 3.2. Separação de Conteúdo e Regras de Negócio
- Todo o conteúdo pedagógico é modelado como dados puros (`Stage`, `Module`, `Character`, `Exercise`).
- A adição de novos módulos (ex: Linha K) é feita adicionando os caracteres e exercícios à tabela ou arquivo de registro, sem alterar as páginas de renderização ou as rotas da aplicação.

### 3.3. Autenticação Simples com Username
- Usuários autenticam-se com `username` e `password`.
- Para integrações e provedores que exigem sintaxe de e-mail válida internamente, utilizamos o formato determinístico `[username]@nihongo.local`. O e-mail nunca é exposto na interface do usuário nem solicitado durante o cadastro.

### 3.4. Sistema de Design Japonês Noturno
- **Tokens de Cor**:
  - Fundo principal: `#0B0C0F`
  - Fundo secundário: `#111318`
  - Superfícies: `#171A20`
  - Superfícies elevadas: `#1E222A`
  - Bordas discretas: `#292D35`
  - Texto principal: `#F1F0ED`
  - Texto secundário: `#A1A3AA`
  - Texto desabilitado: `#666A73`
  - Vermelho destaque (lua/carimbo Hanko): `#B8323C` (Hover: `#D15A61`, Active: `#81242D`)
  - Sucesso: `#6F9B80`
  - Aviso / Medalha 3: `#C49A5A`
- **Tipografia**:
  - `Noto Serif JP`: Utilizada para títulos e destaque dos caracteres japoneses nos cartões de estudo e desafios.
  - `Geist` / `Noto Sans JP`: Interface geral, formulários, botões e texto auxiliar.
- **Identidade de Entrada**:
  - Fundo noturno japonês (`japanese-night-bg.png` em `public/images/`) com overlay gradiente atmosférico nas páginas de Login e Cadastro, preservando a visão de Monte Fuji, Torii e lua vermelha.
  - Símbolo Hanko vermelho (`日`) com tipografia nítida e tagline "Aprenda japonês. Supere seus amigos."
