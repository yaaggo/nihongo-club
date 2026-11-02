-- Progresso manual da jornada do módulo (Aprender e Escrita).
-- Os níveis com exercício são derivados das tentativas já registradas.
CREATE TABLE IF NOT EXISTS module_step_progress (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_id VARCHAR(50) NOT NULL,
    step VARCHAR(20) NOT NULL,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, module_id, step)
);

ALTER TABLE module_step_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_module_step_progress" ON module_step_progress;
CREATE POLICY "service_role_all_module_step_progress"
ON module_step_progress FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
