-- ==============================================================================
-- NIHONGO CLUB — Migração Inicial de Banco de Dados
-- PostgreSQL / Supabase (com Row Level Security - RLS)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. TABELA DE USUÁRIOS (Autenticação Segura)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    internal_email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users (LOWER(username));

-- ------------------------------------------------------------------------------
-- 2. TABELA DE PERFIS PÚBLICOS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles (LOWER(username));

-- ------------------------------------------------------------------------------
-- 3. TABELA DE ETAPAS (Hiragana, Katakana, Kanji...)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stages (
    id VARCHAR(50) PRIMARY KEY,
    slug VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    order_index INTEGER NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT FALSE
);

-- ------------------------------------------------------------------------------
-- 4. TABELA DE MÓDULOS (Vogais, Linha K, Linha S...)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS modules (
    id VARCHAR(50) PRIMARY KEY,
    stage_id VARCHAR(50) NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    slug VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    order_index INTEGER NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_modules_stage_id ON modules(stage_id);

-- ------------------------------------------------------------------------------
-- 5. TABELA DE CARACTERES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS characters (
    id VARCHAR(50) PRIMARY KEY,
    module_id VARCHAR(50) NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    japanese_character VARCHAR(10) NOT NULL,
    romaji VARCHAR(20) NOT NULL,
    pronunciation TEXT NOT NULL,
    mnemonic TEXT,
    order_index INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_characters_module_id ON characters(module_id);

-- ------------------------------------------------------------------------------
-- 6. TABELA DE EXERCÍCIOS INDIVIDUAIS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exercises (
    id VARCHAR(50) PRIMARY KEY,
    module_id VARCHAR(50) NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    slug VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    exercise_type VARCHAR(50) NOT NULL, -- 'char_to_romaji' | 'romaji_to_char' | 'mixed' | 'word'
    question_count INTEGER NOT NULL,
    order_index INTEGER NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_exercises_module_id ON exercises(module_id);

-- ------------------------------------------------------------------------------
-- 7. TABELA DE TENTATIVAS DE EXERCÍCIOS (Speedrun com Recorde de Tempo)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exercise_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    exercise_id VARCHAR(50) NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_ms INTEGER,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    incorrect_answers INTEGER NOT NULL DEFAULT 0,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'in_progress'
);

CREATE INDEX IF NOT EXISTS idx_exercise_attempts_user_ex ON exercise_attempts(user_id, exercise_id);
CREATE INDEX IF NOT EXISTS idx_exercise_attempts_ranking ON exercise_attempts(exercise_id, is_completed, duration_ms ASC, incorrect_answers ASC);

-- ------------------------------------------------------------------------------
-- 8. TABELA DE DESAFIOS GERAIS DE ETAPA (Modo 3 Erros)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stage_challenges (
    id VARCHAR(50) PRIMARY KEY,
    stage_id VARCHAR(50) NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    slug VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    max_errors INTEGER NOT NULL DEFAULT 3,
    is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_stage_challenges_stage ON stage_challenges(stage_id);

-- ------------------------------------------------------------------------------
-- 9. TABELA DE TENTATIVAS DO DESAFIO GERAL (Mais Acertos até 3 Erros)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stage_challenge_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    challenge_id VARCHAR(50) NOT NULL REFERENCES stage_challenges(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_ms INTEGER,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    incorrect_answers INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'in_progress'
);

CREATE INDEX IF NOT EXISTS idx_challenge_attempts_user ON stage_challenge_attempts(user_id, challenge_id);
CREATE INDEX IF NOT EXISTS idx_challenge_attempts_ranking ON stage_challenge_attempts(challenge_id, correct_answers DESC, duration_ms ASC);

-- ------------------------------------------------------------------------------
-- 10. VIEWS DE LEADERBOARD (Cálculo Dinâmico sem redundância)
-- ------------------------------------------------------------------------------

-- Leaderboard de Exercício Individual: Menor tempo primeiro (apenas tentativas sem erros)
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
            ORDER BY ea.duration_ms ASC, ea.completed_at ASC
        ) as rn
    FROM exercise_attempts ea
    JOIN profiles p ON p.id = ea.user_id
    WHERE ea.is_completed = true 
      AND ea.duration_ms IS NOT NULL 
      AND ea.incorrect_answers = 0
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
        ORDER BY duration_ms ASC, completed_at ASC
    ) as rank_position
FROM ranked_attempts
WHERE rn = 1;

-- Leaderboard de Desafio Geral da Etapa: Maior número de acertos primeiro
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

-- ------------------------------------------------------------------------------
-- 11. HABILITAR ROW LEVEL SECURITY (RLS) & POLÍTICAS DE ACESSO
-- ------------------------------------------------------------------------------

-- 11.1. users (Protegida: apenas a role do backend 'service_role' pode acessar)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_users" ON users;
CREATE POLICY "service_role_all_users"
ON users FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.2. profiles (Leitura pública para leaderboard; mutações via service_role)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_profiles" ON profiles;
CREATE POLICY "public_read_profiles"
ON profiles FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_profiles" ON profiles;
CREATE POLICY "service_role_all_profiles"
ON profiles FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.3. stages (Leitura pública das etapas; mutações via service_role)
ALTER TABLE stages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_stages" ON stages;
CREATE POLICY "public_read_stages"
ON stages FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_stages" ON stages;
CREATE POLICY "service_role_all_stages"
ON stages FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.4. modules (Leitura pública dos módulos; mutações via service_role)
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_modules" ON modules;
CREATE POLICY "public_read_modules"
ON modules FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_modules" ON modules;
CREATE POLICY "service_role_all_modules"
ON modules FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.5. characters (Leitura pública dos caracteres; mutações via service_role)
ALTER TABLE characters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_characters" ON characters;
CREATE POLICY "public_read_characters"
ON characters FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_characters" ON characters;
CREATE POLICY "service_role_all_characters"
ON characters FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.6. exercises (Leitura pública dos exercícios; mutações via service_role)
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_exercises" ON exercises;
CREATE POLICY "public_read_exercises"
ON exercises FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_exercises" ON exercises;
CREATE POLICY "service_role_all_exercises"
ON exercises FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.7. stage_challenges (Leitura pública dos desafios; mutações via service_role)
ALTER TABLE stage_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_stage_challenges" ON stage_challenges;
CREATE POLICY "public_read_stage_challenges"
ON stage_challenges FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_stage_challenges" ON stage_challenges;
CREATE POLICY "service_role_all_stage_challenges"
ON stage_challenges FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.8. exercise_attempts (Leitura para leaderboards; escrita estrita via service_role)
-- Impede que usuários manipulem tempos ou insiram recordes falsos diretamente com a chave anon
ALTER TABLE exercise_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_exercise_attempts" ON exercise_attempts;
CREATE POLICY "public_read_exercise_attempts"
ON exercise_attempts FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_exercise_attempts" ON exercise_attempts;
CREATE POLICY "service_role_all_exercise_attempts"
ON exercise_attempts FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 11.9. stage_challenge_attempts (Leitura para rankings; escrita estrita via service_role)
-- Impede que clientes alterem quantidade de acertos ou strikes diretamente
ALTER TABLE stage_challenge_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_stage_challenge_attempts" ON stage_challenge_attempts;
CREATE POLICY "public_read_stage_challenge_attempts"
ON stage_challenge_attempts FOR SELECT
TO anon, authenticated, service_role
USING (true);

DROP POLICY IF EXISTS "service_role_all_stage_challenge_attempts" ON stage_challenge_attempts;
CREATE POLICY "service_role_all_stage_challenge_attempts"
ON stage_challenge_attempts FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
