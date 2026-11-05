-- Replace the vowel-only word whose browser TTS pronunciation is unreliable.
delete from public.words where id = 'word-uo';

insert into public.words (id, module_id, kana, romaji, meaning, aliases)
values ('word-ooi', 'hiragana-vogais', 'おおい', 'ooi', 'muitos',
        array['muitas', 'muito', 'numerosos', 'numerosas']::text[])
on conflict (id) do update set
  module_id = excluded.module_id,
  kana = excluded.kana,
  romaji = excluded.romaji,
  meaning = excluded.meaning,
  aliases = excluded.aliases;
