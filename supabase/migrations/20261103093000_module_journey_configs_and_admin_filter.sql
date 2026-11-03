-- ==============================================================================
-- 1. TABELA DE CONFIGURAÇÃO PERSISTENTE DA TRILHA DE CADA MÓDULO (Nodos, Posições e Card)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS module_journey_configs (
    module_id TEXT PRIMARY KEY,
    steps JSONB NOT NULL,
    bonus_coords JSONB NOT NULL DEFAULT '[1318, 205]'::jsonb,
    module_updates JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE module_journey_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to module_journey_configs"
    ON module_journey_configs FOR SELECT
    USING (true);

CREATE POLICY "Allow write access to module_journey_configs"
    ON module_journey_configs FOR ALL
    USING (true)
    WITH CHECK (true);

-- ==============================================================================
-- 2. ATUALIZAR VIEWS DE LEADERBOARD PARA EXCLUIR O ADMINISTRADOR
-- ==============================================================================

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
      AND LOWER(p.username) != 'admin'
      AND p.id != '00000000-0000-0000-0000-000000000001'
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
      AND LOWER(p.username) != 'admin'
      AND p.id != '00000000-0000-0000-0000-000000000001'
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
