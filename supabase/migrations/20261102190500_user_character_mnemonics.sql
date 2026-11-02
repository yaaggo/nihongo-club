-- ==============================================================================
-- NIHONGO CLUB — Mnemônicas Personalizadas do Usuário ("Diga com o que se parece")
-- Permite que cada aluno salve sua própria associação mental para cada caractere.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS user_character_mnemonics (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    character_id VARCHAR(50) NOT NULL,
    mnemonic TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, character_id)
);

ALTER TABLE user_character_mnemonics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_user_character_mnemonics" ON user_character_mnemonics;
CREATE POLICY "service_role_all_user_character_mnemonics"
ON user_character_mnemonics FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "users_manage_own_mnemonics" ON user_character_mnemonics;
CREATE POLICY "users_manage_own_mnemonics"
ON user_character_mnemonics FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
