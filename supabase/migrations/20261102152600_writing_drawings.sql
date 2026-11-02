-- Desenhos do nível Escrita: um SVG leve (só traços) por usuário, módulo e caractere.
CREATE TABLE IF NOT EXISTS writing_drawings (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_id VARCHAR(50) NOT NULL,
    character_id VARCHAR(50) NOT NULL,
    svg TEXT NOT NULL,
    stroke_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, module_id, character_id)
);

ALTER TABLE writing_drawings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_writing_drawings" ON writing_drawings;
CREATE POLICY "service_role_all_writing_drawings"
ON writing_drawings FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
