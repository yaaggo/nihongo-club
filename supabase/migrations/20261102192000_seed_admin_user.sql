-- ==============================================================================
-- NIHONGO CLUB — Usuário Administrador de Testes com Tudo Liberado
-- Credenciais:
--   Usuário: admin
--   Senha:   admin123 (ou admin)
-- ==============================================================================

INSERT INTO users (id, username, password_hash, internal_email) VALUES
('00000000-0000-0000-0000-000000000001', 'admin', 'a1b2c3d4e5f67890123456789abcdef0:af4c9f2ff5db7b36e6f3f373a33de35f76ef1c772dc2adc95858b90a7c7bd0e5168b6b88cc18639427ba568fcddc2a4674c178939ce4d8700647ffe152c0bb29', 'admin@nihongo.local')
ON CONFLICT (id) DO UPDATE SET
    password_hash = EXCLUDED.password_hash;

INSERT INTO profiles (id, username, display_name) VALUES
('00000000-0000-0000-0000-000000000001', 'admin', 'Admin (Tester)')
ON CONFLICT (id) DO UPDATE SET
    display_name = EXCLUDED.display_name;

-- 1. Passos manuais da jornada concluídos (Aprender e Escrita)
INSERT INTO module_step_progress (user_id, module_id, step) VALUES
('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'learn'),
('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'writing')
ON CONFLICT DO NOTHING;

-- 2. Tentativas perfeitas (0 erros) para que todos os speedruns e o Modo Tempo fiquem liberados
INSERT INTO exercise_attempts (id, user_id, exercise_id, duration_ms, correct_answers, incorrect_answers, is_completed, status) VALUES
('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'ex-hiragana-vowels-char-to-romaji', 4500, 8, 0, TRUE, 'completed'),
('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'ex-hiragana-vowels-romaji-to-char', 4200, 8, 0, TRUE, 'completed'),
('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'ex-hiragana-vowels-words', 6100, 10, 0, TRUE, 'completed'),
('a0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'ex-hiragana-vowels-mixed', 7800, 12, 0, TRUE, 'completed')
ON CONFLICT (id) DO NOTHING;
