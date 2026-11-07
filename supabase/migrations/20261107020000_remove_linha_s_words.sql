-- Linha S: remove as palavras "shiso" (しそ) e "suso" (すそ), que não faziam sentido para o curso.
-- As estatísticas de flashcards dessas palavras saem junto (on delete cascade).
delete from public.words where id in ('word-s-shiso', 'word-s-suso');
