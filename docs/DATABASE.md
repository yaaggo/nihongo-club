# DATABASE — NihongoClimb

## Atualização de segurança de 10/11/2026

O esquema é definido pelas migrações, e a descrição abaixo do modelo inicial não enumera todas as extensões atuais. O banco usa login próprio em `public.users`, não Supabase Auth. A autorização privada passa pelo servidor com service role; cookies do app não preenchem `auth.uid()` automaticamente.

As novas migrações locais acrescentam:

- `users.username_normalized`: identidade literal normalizada e única.
- `auth_sessions` e `auth_rate_limits`: sessões revogáveis e limites atômicos compartilhados.
- `exercise_completion_receipts`: resultado oficial idempotente vinculado à tentativa.
- `flashcard_review_receipts`: revisão contabilizada uma vez por UUID, conta e palavra.
- `boards.access_version/content_version/content_key` e `board_revisions`: acesso Realtime por versão e dez salvamentos recuperáveis.
- RPCs privadas para cadastro, sessão, senha, resposta competitiva, conclusão, revisão, sala, moderação, revisão do quadro, agregados de ranking e manutenção limitada.
- Políticas de Broadcast em `realtime.messages` com helper em `app_private`, vinculado ao JWT de sala e à sessão ativa.

Tabelas e views privadas tiveram privilégios de `anon`/`authenticated` revogados. Conteúdo publicado continua legível por chave pública. O servidor deve continuar autorizando cada operação: service role ignora RLS. O teste `all-migrations.test.ts` reproduz a instalação, verifica o bloqueio público e restaura um snapshot sintético.

> **Atualização (13/11/2026):** as 50 migrações de `supabase/migrations` constam no histórico do Supabase vinculado (conferido em 13/11/2026), incluindo as sete desta entrega. As frases sobre migrações ainda não aplicadas descrevem o estado de 10/11. A publicação do app, a troca da senha administrativa e os ensaios operacionais não foram conferidos nesta data.

As migrações desta entrega não foram aplicadas no projeto hospedado. Consulte [DEPLOYMENT.md](DEPLOYMENT.md) para a janela de atualização, buckets, backups e configuração obrigatória de canais privados; consulte [ARCHITECTURE.md](ARCHITECTURE.md) para os contratos atuais.

## 1. Visão Geral
O banco de dados do **NihongoClimb** utiliza PostgreSQL hospedado no Supabase. O modelo foi desenhado para normalização, integridade referencial estrita, performance em consultas analíticas de leaderboard e proteção de dados via Row Level Security (RLS).

## 2. Tabelas e Relacionamentos

### 2.1. `users` (Login próprio do aplicativo)
Tabela de autenticação que guarda as credenciais seguras:
- `id` (UUID, Primary Key)
- `username` (VARCHAR(50), Unique, Not Null)
- `password_hash` (TEXT, Not Null)
- `internal_email` (VARCHAR(255), Unique, Not Null)
- `created_at` (TIMESTAMPTZ, Default NOW())
- `updated_at` (TIMESTAMPTZ, Default NOW())

### 2.2. `profiles`
Informações de exibição e identidade pública dos amigos:
- `id` (UUID, Primary Key, Foreign Key -> `users(id)` ON DELETE CASCADE)
- `username` (VARCHAR(50), Unique, Not Null)
- `display_name` (VARCHAR(100), Not Null)
- `avatar_url` (TEXT, Nullable)
- `created_at` (TIMESTAMPTZ, Default NOW())
- `updated_at` (TIMESTAMPTZ, Default NOW())

### 2.3. `stages`
Etapas macro da evolução no idioma japonês (Hiragana, Katakana, Vocabulário, Gramática, Kanji):
- `id` (VARCHAR(50), Primary Key) — ex: `'hiragana'`
- `slug` (VARCHAR(50), Unique, Not Null)
- `title` (VARCHAR(150), Not Null) — ex: `'Etapa 1 — Hiragana'`
- `description` (TEXT)
- `order_index` (INTEGER, Not Null)
- `is_available` (BOOLEAN, Default FALSE)

### 2.4. `modules`
Módulos de aprendizagem pertencentes a uma etapa:
- `id` (VARCHAR(50), Primary Key) — ex: `'hiragana-vogais'`
- `stage_id` (VARCHAR(50), Foreign Key -> `stages(id)` ON DELETE CASCADE)
- `slug` (VARCHAR(50), Not Null)
- `title` (VARCHAR(150), Not Null) — ex: `'Módulo 1: Vogais'`
- `description` (TEXT)
- `order_index` (INTEGER, Not Null)
- `is_available` (BOOLEAN, Default FALSE)

### 2.5. `characters`
Caracteres japoneses e metadados fonéticos:
- `id` (VARCHAR(50), Primary Key) — ex: `'hiragana-a'`
- `module_id` (VARCHAR(50), Foreign Key -> `modules(id)` ON DELETE CASCADE)
- `japanese_character` (VARCHAR(10), Not Null) — ex: `'あ'`
- `romaji` (VARCHAR(20), Not Null) — ex: `'a'`
- `pronunciation` (TEXT, Not Null) — ex: `'Som de "a" aberto em português'`
- `mnemonic` (TEXT, Nullable)
- `order_index` (INTEGER, Not Null)

### 2.6. `exercises`
Exercícios individuais cronometrados associados a módulos:
- `id` (VARCHAR(50), Primary Key) — ex: `'ex-hiragana-vowels-char-to-romaji'`
- `module_id` (VARCHAR(50), Foreign Key -> `modules(id)` ON DELETE CASCADE)
- `slug` (VARCHAR(50), Not Null)
- `title` (VARCHAR(150), Not Null)
- `description` (TEXT)
- `exercise_type` (VARCHAR(50), Not Null) — `'char_to_romaji' | 'romaji_to_char' | 'mixed'`
- `question_count` (INTEGER, Not Null)
- `order_index` (INTEGER, Not Null)
- `is_available` (BOOLEAN, Default TRUE)

### 2.7. `exercise_attempts`
Histórico de tentativas individuais cronometradas:
- `id` (UUID, Primary Key, Default gen_random_uuid())
- `user_id` (UUID, Foreign Key -> `profiles(id)` ON DELETE CASCADE)
- `exercise_id` (VARCHAR(50), Foreign Key -> `exercises(id)` ON DELETE CASCADE)
- `started_at` (TIMESTAMPTZ, Not Null, Default NOW())
- `completed_at` (TIMESTAMPTZ, Nullable)
- `duration_ms` (INTEGER, Nullable) — Tempo oficial calculado pelo servidor
- `correct_answers` (INTEGER, Default 0)
- `incorrect_answers` (INTEGER, Default 0)
- `is_completed` (BOOLEAN, Default FALSE)
- `status` (VARCHAR(30), Default 'in_progress') — `'in_progress' | 'completed' | 'abandoned'`

*Índices*:
- `idx_exercise_attempts_user_ex`: `(user_id, exercise_id)`
- `idx_exercise_attempts_ranking`: `(exercise_id, is_completed, duration_ms ASC, incorrect_answers ASC)`

### 2.8. `stage_challenges`
Desafios gerais com regra de eliminação por 3 erros:
- `id` (VARCHAR(50), Primary Key) — ex: `'challenge-hiragana'`
- `stage_id` (VARCHAR(50), Foreign Key -> `stages(id)` ON DELETE CASCADE)
- `slug` (VARCHAR(50), Not Null)
- `title` (VARCHAR(150), Not Null) — ex: `'Desafio Geral — Hiragana'`
- `description` (TEXT)
- `max_errors` (INTEGER, Default 3)
- `is_available` (BOOLEAN, Default TRUE)

### 2.9. `stage_challenge_attempts`
Histórico de tentativas do desafio de eliminação:
- `id` (UUID, Primary Key, Default gen_random_uuid())
- `user_id` (UUID, Foreign Key -> `profiles(id)` ON DELETE CASCADE)
- `challenge_id` (VARCHAR(50), Foreign Key -> `stage_challenges(id)` ON DELETE CASCADE)
- `started_at` (TIMESTAMPTZ, Not Null, Default NOW())
- `completed_at` (TIMESTAMPTZ, Nullable)
- `duration_ms` (INTEGER, Nullable)
- `correct_answers` (INTEGER, Default 0)
- `incorrect_answers` (INTEGER, Default 0)
- `status` (VARCHAR(30), Default 'in_progress') — `'in_progress' | 'completed'`

*Índices*:
- `idx_challenge_attempts_user`: `(user_id, challenge_id)`
- `idx_challenge_attempts_ranking`: `(challenge_id, correct_answers DESC, duration_ms ASC)`

---

## 3. Views de Leaderboard

As classificações nunca são salvas como números estáticos; elas são calculadas em tempo real com base no melhor desempenho de cada jogador.

### 3.1. `view_exercise_leaderboard`
Calcula o recorde pessoal de cada usuário para cada exercício:
```sql
CREATE OR REPLACE VIEW view_exercise_leaderboard AS
WITH ranked_attempts AS (
    SELECT
        ea.exercise_id,
        ea.user_id,
        p.username,
        p.display_name,
        p.avatar_url,
        ea.duration_ms,
        ea.correct_answers,
        ea.incorrect_answers,
        ea.completed_at,
        ROW_NUMBER() OVER (
            PARTITION BY ea.exercise_id, ea.user_id
            ORDER BY ea.duration_ms ASC, ea.incorrect_answers ASC, ea.completed_at ASC
        ) as rn
    FROM exercise_attempts ea
    JOIN profiles p ON p.id = ea.user_id
    WHERE ea.is_completed = true
)
SELECT
    exercise_id,
    user_id,
    username,
    display_name,
    avatar_url,
    duration_ms,
    correct_answers,
    incorrect_answers,
    completed_at,
    DENSE_RANK() OVER (
        PARTITION BY exercise_id
        ORDER BY duration_ms ASC, incorrect_answers ASC, completed_at ASC
    ) as rank_position
FROM ranked_attempts
WHERE rn = 1;
```

### 3.2. `view_stage_challenge_leaderboard`
Calcula o recorde no desafio geral (mais acertos):
```sql
CREATE OR REPLACE VIEW view_stage_challenge_leaderboard AS
WITH ranked_challenges AS (
    SELECT
        sca.challenge_id,
        sca.user_id,
        p.username,
        p.display_name,
        p.avatar_url,
        sca.correct_answers,
        sca.incorrect_answers,
        sca.duration_ms,
        sca.completed_at,
        ROW_NUMBER() OVER (
            PARTITION BY sca.challenge_id, sca.user_id
            ORDER BY sca.correct_answers DESC, sca.duration_ms ASC, sca.completed_at ASC
        ) as rn
    FROM stage_challenge_attempts sca
    JOIN profiles p ON p.id = sca.user_id
    WHERE sca.status = 'completed'
)
SELECT
    challenge_id,
    user_id,
    username,
    display_name,
    avatar_url,
    correct_answers,
    incorrect_answers,
    duration_ms,
    completed_at,
    DENSE_RANK() OVER (
        PARTITION BY challenge_id
        ORDER BY correct_answers DESC, duration_ms ASC, completed_at ASC
    ) as rank_position
FROM ranked_challenges
WHERE rn = 1;
```

---

## 4. Políticas de Segurança (Row-Level Security - RLS)

Todas as tabelas possuem `ENABLE ROW LEVEL SECURITY;` ativado:

- `users`:
  - RLS ativado.
  - Apenas `service_role` (usado internamente pelas API Routes do Next.js) possui acesso de leitura e escrita. Clientes com a chave pública `anon` não podem ler senhas ou e-mails internos.
- `profiles`:
  - RLS ativado.
  - `SELECT`: Permitido para `anon`, `authenticated` e `service_role` (necessário para exibição pública de rankings).
  - Mutações: Exclusivas via `service_role`.
- `stages`, `modules`, `characters`, `exercises`, `stage_challenges`:
  - RLS ativado.
  - `SELECT`: Público para consulta do catálogo de aprendizado.
  - Mutações: Exclusivas via `service_role`.
- `exercise_attempts` e `stage_challenge_attempts`:
  - RLS ativado.
  - `SELECT`: Leitura permitida para cálculo das views de ranking.
  - `INSERT` / `UPDATE`: Restrito estritamente a `service_role`. Isso impede que qualquer cliente manipule cronômetros ou forje pontuações diretamente no Supabase.

---

## 5. Storage (Supabase Storage)

- **Bucket**: `avatars` (Público com permissões de upload restritas a usuários autenticados).
- **Restrições**:
  - Tamanho máximo: 2MB.
  - Tipos MIME aceitos: `image/png`, `image/jpeg`, `image/webp`.
  - Nomenclatura no bucket: `{user_id}/{timestamp}.{ext}`.

---

## 6. Migrações e Supabase CLI

O projeto é configurado nativamente com o **Supabase CLI**. Todas as alterações de banco ficam versionadas em `supabase/migrations/` no padrão de 14 dígitos (`YYYYMMDDHHMMSS_<nome>.sql`).

### Comandos Disponíveis via `npm`:
- `npm run db:link -- --project-ref <id>`: Vincula o repositório local ao projeto Supabase remoto.
- `npm run db:push`: Aplica todas as migrações pendentes e executa o seed (`supabase/seed.sql`) no banco remoto.
- `npm run db:push:dry`: Simula a aplicação das migrações sem alterar o banco de dados.
- `npm run db:status`: Exibe a lista de migrações locais vs remotas.
- `npm run db:new <nome>`: Cria um novo arquivo de migração vazio com timestamp automático de 14 dígitos.
- `npm run db:pull`: Gera arquivo de migração comparando o schema remoto com o local.
- `npm run db:reset`: Restaura o banco de dados local executando todas as migrações e o seed.

### Deploy Automático (CI/CD):
As migrações são aplicadas manualmente pela CLI (`npm run db:push:dry` e `npx supabase db push --remote --yes`), antes do push do código; não há workflow no GitHub.
