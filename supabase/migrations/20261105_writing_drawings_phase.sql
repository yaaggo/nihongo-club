-- Escrita em 3 fases por caractere: trace (siga o traço), copy (copie) e memory (de cabeça).
-- Desenhos já salvos antes desta migração contam como a fase "trace".
ALTER TABLE writing_drawings
    ADD COLUMN IF NOT EXISTS phase VARCHAR(10) NOT NULL DEFAULT 'trace';

ALTER TABLE writing_drawings DROP CONSTRAINT IF EXISTS writing_drawings_pkey;
ALTER TABLE writing_drawings
    ADD PRIMARY KEY (user_id, module_id, character_id, phase);
