begin;

-- Flashcards de palavras: estatísticas de repetição espaçada por pessoa e palavra (privadas: só o servidor lê e escreve).
-- Caixas 0..5 (estilo Leitner/Anki): acertar sobe uma caixa, errar desce duas; o prazo de revisão cresce com a caixa.
create table public.word_flashcard_stats (
  user_id uuid not null references public.profiles(id) on delete cascade,
  word_id text not null references public.words(id) on delete cascade,
  seen integer not null default 0 check (seen >= 0),
  correct integer not null default 0 check (correct >= 0),
  wrong integer not null default 0 check (wrong >= 0),
  streak integer not null default 0 check (streak >= 0),
  box smallint not null default 0 check (box between 0 and 5),
  due_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_wrong_at timestamptz,
  primary key (user_id, word_id)
);
alter table public.word_flashcard_stats enable row level security;
revoke all on public.word_flashcard_stats from public, anon, authenticated;
grant all on public.word_flashcard_stats to service_role;

-- Registra uma resposta (primeira tentativa da palavra na rodada). Espelha nextStat() de src/lib/flashcards/srs.ts:
-- prazos por caixa: 10 min, 1 dia, 3 dias, 7 dias, 14 dias, 30 dias.
create function public.record_flashcard_review(p_user_id uuid, p_word_id text, p_correct boolean) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  current_row public.word_flashcard_stats;
  new_box smallint;
  delays interval[] := array[interval '10 minutes', interval '1 day', interval '3 days', interval '7 days', interval '14 days', interval '30 days'];
  result public.word_flashcard_stats;
begin
  select * into current_row from public.word_flashcard_stats where user_id = p_user_id and word_id = p_word_id for update;
  new_box := case when p_correct then least(5, coalesce(current_row.box, 0) + 1) else greatest(0, coalesce(current_row.box, 0) - 2) end;
  insert into public.word_flashcard_stats(user_id, word_id, seen, correct, wrong, streak, box, due_at, last_seen_at, last_wrong_at)
  values (p_user_id, p_word_id, 1, case when p_correct then 1 else 0 end, case when p_correct then 0 else 1 end, case when p_correct then 1 else 0 end,
    new_box, now() + delays[new_box + 1], now(), case when p_correct then null else now() end)
  on conflict (user_id, word_id) do update set
    seen = public.word_flashcard_stats.seen + 1,
    correct = public.word_flashcard_stats.correct + case when p_correct then 1 else 0 end,
    wrong = public.word_flashcard_stats.wrong + case when p_correct then 0 else 1 end,
    streak = case when p_correct then public.word_flashcard_stats.streak + 1 else 0 end,
    box = new_box,
    due_at = now() + delays[new_box + 1],
    last_seen_at = now(),
    last_wrong_at = case when p_correct then public.word_flashcard_stats.last_wrong_at else now() end
  returning * into result;
  return to_jsonb(result);
end;
$$;
revoke all on function public.record_flashcard_review(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.record_flashcard_review(uuid, text, boolean) to service_role;

commit;
