begin;

-- A partida arquivada mantém o vencedor e o resultado original. Partidas antigas
-- não têm a marca de prática e continuam valendo para os placares.
alter table public.duel_results
  add column is_practice boolean generated always as (summary @> '{"practice":true}'::jsonb) stored;

create or replace function public.get_duel_record_totals()
returns table(user_id uuid, wins bigint, losses bigint)
language sql stable security invoker set search_path = '' as $$
  select participant, count(*) filter (where participant = r.winner_id),
    count(*) filter (where participant <> r.winner_id)
  from public.duel_results r cross join lateral unnest(r.participant_ids) participant
  where not r.is_practice and r.winner_id is not null
  group by participant
$$;

create or replace function public.get_dashboard_activity(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with dates as (
    select (now() at time zone 'America/Bahia')::date as today
  ), duel_events as (
    select (finished_at at time zone 'America/Bahia')::date as day, winner_id, is_practice
    from public.duel_results
    where participant_ids @> array[p_user_id] and summary->>'phase' is distinct from 'cancelled'
  ), card_events as (
    select (created_at at time zone 'America/Bahia')::date as day, word_id, round_id
    from public.flashcard_review_receipts where user_id = p_user_id
  ), active_days as (
    select activity_day as day from public.profile_study_days where user_id = p_user_id and seconds > 0
    union select activity_day from public.profile_activity_days where user_id = p_user_id
    union select day from duel_events
    union select day from card_events
  ), duel_days as (
    select day, count(*) played, count(*) filter (where not is_practice and winner_id = p_user_id) won,
      count(*) filter (where not is_practice and winner_id <> p_user_id) lost
    from duel_events, dates where day between today - 29 and today group by day
  ), card_days as (
    select day, count(*) answers, count(distinct word_id) cards, count(distinct round_id) rounds
    from card_events, dates where day between today - 29 and today group by day
  ), points as (
    select today - offset_day as day, coalesce(e.attempted, 0) as "exercisesAttempted",
      coalesce(e.finalized, 0) as "exercisesFinished", coalesce(d.played, 0) as "duelsPlayed",
      coalesce(d.won, 0) as "duelsWon", coalesce(d.lost, 0) as "duelsLost",
      coalesce(f.answers, 0) as "flashcardsAnswered", coalesce(f.cards, 0) as "flashcardsUnique", coalesce(f.rounds, 0) as "flashcardRounds"
    from dates cross join generate_series(0, 29) offset_day
    left join public.dashboard_exercise_days e on e.user_id = p_user_id and e.activity_day = today - offset_day
    left join duel_days d on d.day = today - offset_day
    left join card_days f on f.day = today - offset_day
  )
  select jsonb_build_object('today', today,
    'activeDays', coalesce((select jsonb_agg(day order by day) from active_days where day <= today), '[]'::jsonb),
    'points', (select jsonb_agg(to_jsonb(p) order by p.day) from points p))
  from dates;
$$;

commit;
