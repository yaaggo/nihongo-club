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
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_available = EXCLUDED.is_available;

-- 2. MÓDULOS (Hiragana)
INSERT INTO modules (id, stage_id, slug, title, description, order_index, is_available) VALUES
('hiragana-vogais', 'hiragana', 'vogais', 'Módulo 1: Vogais (a, i, u, e, o)', 'As cinco vogais fundamentais que formam a base de quase todos os sons da língua japonesa.', 1, TRUE),
('hiragana-linha-k', 'hiragana', 'linha-k', 'Módulo 2: Linha K (ka, ki, ku, ke, ko)', 'Consoante K combinada com as 5 vogais.', 2, FALSE),
('hiragana-linha-s', 'hiragana', 'linha-s', 'Módulo 3: Linha S (sa, shi, su, se, so)', 'Consoante S com o som especial "shi".', 3, FALSE),
('hiragana-linha-t', 'hiragana', 'linha-t', 'Módulo 4: Linha T (ta, chi, tsu, te, to)', 'Consoante T com os sons especiais "chi" e "tsu".', 4, FALSE),
('hiragana-linha-n', 'hiragana', 'linha-n', 'Módulo 5: Linha N (na, ni, nu, ne, no)', 'Consoante nasal N combinada com as vogais.', 5, FALSE),
('hiragana-linha-h', 'hiragana', 'linha-h', 'Módulo 6: Linha H (ha, hi, fu, he, ho)', 'Consoante aspirada H com o som suave "fu".', 6, FALSE),
('hiragana-linha-m', 'hiragana', 'linha-m', 'Módulo 7: Linha M (ma, mi, mu, me, mo)', 'Sons bilabiais suaves com M.', 7, FALSE),
('hiragana-linha-y', 'hiragana', 'linha-y', 'Módulo 8: Linha Y (ya, yu, yo)', 'Semivogais combinadas com a, u, o.', 8, FALSE),
('hiragana-linha-r', 'hiragana', 'linha-r', 'Módulo 9: Linha R (ra, ri, ru, re, ro)', 'Líquida alveolar suave japonesa (semelhante ao "r" brando em "caro").', 9, FALSE),
('hiragana-linha-w-n', 'hiragana', 'linha-w-n', 'Módulo 10: Linha W e ん (wa, o/wo, n)', 'Semivogais finais e a única consoante isolada "n".', 10, FALSE),
('hiragana-dakuten', 'hiragana', 'dakuten', 'Módulo 11: Dakuten e Handakuten', 'Modificadores sonoros (g, z, d, b, p).', 11, FALSE),
('hiragana-combinacoes', 'hiragana', 'combinacoes', 'Módulo 12: Combinações (Yōon)', 'Sons contraídos como kya, shu, cho.', 12, FALSE)
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_available = EXCLUDED.is_available;

-- 3. CARACTERES (Vogais do Hiragana)
INSERT INTO characters (id, module_id, japanese_character, romaji, pronunciation, mnemonic, order_index) VALUES
('hiragana-a', 'hiragana-vogais', 'あ', 'a', 'Pronúncia clara e aberta como o "a" em "pai" ou "casa". Nunca anasalado.', 'Parece a letra "a" estilizada com uma espada cruzando.', 1),
('hiragana-i', 'hiragana-vogais', 'い', 'i', 'Pronúncia frontal como o "i" em "vida" ou "ilha". Curto e nítido.', 'Dois traços paralelos verticais, parece duas agulhas ou dois remos.', 2),
('hiragana-u', 'hiragana-vogais', 'う', 'u', 'Pronúncia comprimida sem arredondar os lábios excessivamente (diferente do "u" português).', 'Parece uma pessoa curvada levando um chute nas costas e dizendo "uh!".', 3),
('hiragana-e', 'hiragana-vogais', 'え', 'e', 'Pronúncia semiaberta como o "e" em "café" ou "pé".', 'Lembra um pássaro exótico voando ou alguém correndo com energia.', 4),
('hiragana-o', 'hiragana-vogais', 'お', 'o', 'Pronúncia média e arredondada como o "o" em "porta" ou "olho".', 'Lembra um golfinho saltando ou uma bola de boliche no ar.', 5)
ON CONFLICT (id) DO UPDATE SET 
    japanese_character = EXCLUDED.japanese_character,
    romaji = EXCLUDED.romaji,
    pronunciation = EXCLUDED.pronunciation,
    mnemonic = EXCLUDED.mnemonic;

-- 4. EXERCÍCIOS INDIVIDUAIS (Speedrun cronometrado)
INSERT INTO exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available) VALUES
('ex-hiragana-vowels-romaji-to-char', 'hiragana-vogais', 'identificacao-hiragana', 'Reconhecimento de Caracteres', 'Veja o Romaji e selecione o caractere Hiragana correspondente no menor tempo possível.', 'romaji_to_char', 8, 1, TRUE),
('ex-hiragana-vowels-char-to-romaji', 'hiragana-vogais', 'identificacao-romaji', 'Leitura em Romaji', 'Veja o caractere Hiragana e identifique a representação correta em Romaji com precisão e velocidade.', 'char_to_romaji', 8, 2, TRUE),
('ex-hiragana-vowels-mixed', 'hiragana-vogais', 'exercicio-misto', 'Desafio Misto de Vogais', 'Perguntas alternadas nos dois sentidos. Teste sua flexibilidade cognitiva instantânea.', 'mixed', 12, 3, TRUE),
('ex-hiragana-vowels-words', 'hiragana-vogais', 'palavras-vogais', 'Palavras com Vogais', 'Leia palavras formadas só com as cinco vogais e escolha a leitura correta em Romaji.', 'word', 10, 4, TRUE)
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_available = EXCLUDED.is_available;

-- 5. DESAFIO GERAL DA ETAPA (3 Erros / Sobrevivência)
INSERT INTO stage_challenges (id, stage_id, slug, title, description, max_errors, is_available) VALUES
('challenge-hiragana', 'hiragana', 'desafio-geral-hiragana', 'Desafio Geral — Hiragana', 'Responda o máximo de perguntas consecutivas que conseguir antes de cometer 3 erros. A cada módulo novo liberado, novos caracteres entram no sorteio.', 3, TRUE),
('challenge-vogais-tempo', 'hiragana', 'modo-tempo-vogais', 'Modo Tempo — Vogais', 'Responda o máximo que conseguir em 60 segundos, com todos os tipos de exercício. O primeiro erro encerra a partida.', 1, TRUE)
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    max_errors = EXCLUDED.max_errors,
    is_available = EXCLUDED.is_available;
