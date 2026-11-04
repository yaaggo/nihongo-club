-- Words composed exclusively of Linha K characters for pure line practice
insert into public.words (id, module_id, kana, romaji, meaning, aliases)
values
  ('word-k-kiku', 'hiragana-linha-k', 'きく', 'kiku', 'ouvir', ARRAY['escutar', 'ouvir/escutar']::text[]),
  ('word-k-koko', 'hiragana-linha-k', 'ここ', 'koko', 'aqui', ARRAY['este lugar', 'aqui mesmo']::text[]),
  ('word-k-kaku', 'hiragana-linha-k', 'かく', 'kaku', 'escrever', ARRAY['desenhar', 'redigir']::text[]),
  ('word-k-koke', 'hiragana-linha-k', 'こけ', 'koke', 'musgo', ARRAY['o musgo']::text[])
on conflict (id) do update set
  kana = excluded.kana,
  romaji = excluded.romaji,
  meaning = excluded.meaning,
  aliases = excluded.aliases;
