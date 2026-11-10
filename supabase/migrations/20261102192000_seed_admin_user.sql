-- Bootstrap prerequisites for clean installs. Existing migrations are not replayed on upgrades.
-- The original migration assumed seed.sql had already run; all inserts preserve existing content.
-- ==============================================================================
-- NIHONGO CLUB — Seed Data Inicial
-- ==============================================================================

-- 1. ETAPAS
INSERT INTO stages (id, slug, title, description, order_index, is_available) VALUES
('hiragana', 'hiragana', 'Etapa 1 — Hiragana', 'O primeiro e mais fundamental sistema silábico japonês. Utilizado para palavras nativas, partículas e conjugações.', 1, TRUE),
('katakana', 'katakana', 'Etapa 2 — Katakana', 'Silabário utilizado primordialmente para palavras de origem estrangeira, nomes científicos e ênfase.', 2, FALSE),
('vocabulario', 'vocabulario', 'Etapa 3 — Vocabulário Básico', 'Palavras essenciais do cotidiano: saudações, números, cores, objetos e verbos elementares.', 3, FALSE),
('gramatica', 'gramatica', 'Etapa 4 — Gramática', 'Construção estrutural de frases, partículas fundamentais (wa, ga, o, ni, de) e tempos verbais.', 4, FALSE),
('kanji', 'kanji', 'Etapa 5 — Kanji', 'Ideogramas de origem chinesa. Radicais básicos e os primeiros caracteres essenciais do JLPT N5.', 5, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 2. MÓDULOS (Hiragana)
INSERT INTO modules (id, stage_id, slug, title, description, order_index, is_available) VALUES
('hiragana-vogais', 'hiragana', 'vogais', 'Módulo 1: Vogais', 'As 5 vogais fundamentais do japonês: あ (a), い (i), う (u), え (e), お (o).', 1, TRUE),
('hiragana-linha-k', 'hiragana', 'linha-k', 'Módulo 2: Linha K', 'Caracteres da consoante K: か (ka), き (ki), く (ku), け (ke), こ (ko).', 2, TRUE),
('hiragana-linha-s', 'hiragana', 'linha-s', 'Módulo 3: Linha S', 'Caracteres da consoante S: さ (sa), し (shi), す (su), せ (se), そ (so).', 3, FALSE),
('hiragana-linha-t', 'hiragana', 'linha-t', 'Módulo 4: Linha T', 'Caracteres da consoante T: た (ta), ち (chi), つ (tsu), て (te), と (to).', 4, FALSE),
('hiragana-linha-n', 'hiragana', 'linha-n', 'Módulo 5: Linha N', 'Caracteres da consoante nasal N: な (na), に (ni), ぬ (nu), ね (ne), の (no).', 5, FALSE),
('hiragana-linha-h', 'hiragana', 'linha-h', 'Módulo 6: Linha H', 'Caracteres da consoante aspirada H: は (ha), ひ (hi), ふ (fu), へ (he), ほ (ho).', 6, FALSE),
('hiragana-linha-m', 'hiragana', 'linha-m', 'Módulo 7: Linha M', 'Caracteres da consoante bilabial M: ま (ma), み (mi), む (mu), め (me), mo (mo).', 7, FALSE),
('hiragana-linha-y', 'hiragana', 'linha-y', 'Módulo 8: Linha Y', 'Caracteres da semivogal Y: や (ya), ゆ (yu), よ (yo).', 8, FALSE),
('hiragana-linha-r', 'hiragana', 'linha-r', 'Módulo 9: Linha R', 'Caracteres da consoante líquida R: ら (ra), り (ri), る (ru), れ (re), ろ (ro).', 9, FALSE),
('hiragana-linha-w-n', 'hiragana', 'linha-w-n', 'Módulo 10: Linha W e N', 'Caracteres finais do silabário: わ (wa), を (wo), ん (n).', 10, FALSE),
('hiragana-dakuten', 'hiragana', 'dakuten', 'Módulo 11: Dakuten e Handakuten', 'Modificadores sonoros do Hiragana: が, ざ, だ, ば e ぱ.', 11, FALSE),
('hiragana-combinacoes', 'hiragana', 'combinacoes', 'Módulo 12: Combinações', 'Sons contraídos (Yōon) com os pequenos や, ゆ, よ.', 12, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 3. CARACTERES (Vogais do Hiragana)
INSERT INTO characters (id, module_id, japanese_character, romaji, pronunciation, mnemonic, order_index) VALUES
('hiragana-a', 'hiragana-vogais', 'あ', 'a', 'Pronúncia clara e aberta como o "a" em "pai" ou "casa". Nunca anasalado.', 'Parece a letra "a" estilizada com uma espada cruzando.', 1),
('hiragana-i', 'hiragana-vogais', 'い', 'i', 'Pronúncia frontal como o "i" em "vida" ou "ilha". Curto e nítido.', 'Dois traços paralelos verticais, parece duas agulhas ou dois remos.', 2),
('hiragana-u', 'hiragana-vogais', 'う', 'u', 'Pronúncia comprimida sem arredondar os lábios excessivamente (diferente do "u" português).', 'Parece uma pessoa curvada levando um chute nas costas e dizendo "uh!".', 3),
('hiragana-e', 'hiragana-vogais', 'え', 'e', 'Pronúncia semiaberta como o "e" em "café" ou "pé".', 'Lembra um pássaro exótico voando ou alguém correndo com energia.', 4),
('hiragana-o', 'hiragana-vogais', 'お', 'o', 'Pronúncia média e arredondada como o "o" em "porta" ou "olho".', 'Lembra um golfinho saltando ou uma bola de boliche no ar.', 5)
ON CONFLICT (id) DO NOTHING;

-- 4. EXERCÍCIOS INDIVIDUAIS (Speedrun cronometrado)
INSERT INTO exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available) VALUES
('ex-hiragana-vowels-romaji-to-char', 'hiragana-vogais', 'identificacao-hiragana', 'Reconhecimento de Caracteres', 'Veja o Romaji e selecione o caractere Hiragana correspondente no menor tempo possível.', 'romaji_to_char', 8, 1, TRUE),
('ex-hiragana-vowels-char-to-romaji', 'hiragana-vogais', 'identificacao-romaji', 'Leitura em Romaji', 'Veja o caractere Hiragana e identifique a representação correta em Romaji com precisão e velocidade.', 'char_to_romaji', 8, 2, TRUE),
('ex-hiragana-vowels-mixed', 'hiragana-vogais', 'exercicio-misto', 'Desafio Misto de Vogais', 'Perguntas alternadas nos dois sentidos. Teste sua flexibilidade cognitiva instantânea.', 'mixed', 12, 3, TRUE),
('ex-hiragana-vowels-words', 'hiragana-vogais', 'palavras-vogais', 'Palavras com Vogais', 'Leia palavras formadas só com as cinco vogais e escolha a leitura correta em Romaji.', 'word', 10, 4, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. DESAFIO GERAL DA ETAPA (3 Erros / Sobrevivência)
INSERT INTO stage_challenges (id, stage_id, slug, title, description, max_errors, is_available) VALUES
('challenge-hiragana', 'hiragana', 'desafio-geral-hiragana', 'Desafio Geral — Hiragana', 'Responda o máximo de perguntas consecutivas que conseguir antes de cometer 3 erros. A cada módulo novo liberado, novos caracteres entram no sorteio.', 3, TRUE),
('challenge-vogais-tempo', 'hiragana', 'modo-tempo-vogais', 'Modo Tempo — Vogais', 'Responda o máximo que conseguir em 60 segundos, com todos os tipos de exercício. O primeiro erro encerra a partida.', 1, TRUE)
ON CONFLICT (id) DO NOTHING;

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
