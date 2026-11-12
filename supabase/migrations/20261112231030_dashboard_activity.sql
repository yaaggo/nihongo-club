begin;

create table public.dashboard_exercise_days (
  user_id uuid not null references public.users(id) on delete cascade,
  activity_day date not null,
  attempted integer not null default 0,
  finalized integer not null default 0,
  primary key (user_id, activity_day)
);
alter table public.dashboard_exercise_days enable row level security;
revoke all on public.dashboard_exercise_days from public, anon, authenticated;
grant select, insert, update on public.dashboard_exercise_days to service_role;

lock table public.exercise_attempts in share row exclusive mode;
insert into public.dashboard_exercise_days (user_id, activity_day, attempted, finalized)
select user_id, activity_day, sum(attempted), sum(finalized)
from (
  select user_id, (started_at at time zone 'America/Bahia')::date activity_day, 1 attempted, 0 finalized
  from public.exercise_attempts
  where started_at >= (date_trunc('day', now() at time zone 'America/Bahia') - interval '29 days') at time zone 'America/Bahia'
  union all
  select user_id, (completed_at at time zone 'America/Bahia')::date, 0, 1
  from public.exercise_attempts
  where is_completed and status = 'completed'
    and completed_at >= (date_trunc('day', now() at time zone 'America/Bahia') - interval '29 days') at time zone 'America/Bahia'
) events group by user_id, activity_day;

create function public.record_dashboard_exercise_day() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.dashboard_exercise_days as d (user_id, activity_day, attempted)
      values (new.user_id, (new.started_at at time zone 'America/Bahia')::date, 1)
      on conflict (user_id, activity_day) do update set attempted = d.attempted + 1;
  end if;
  if new.is_completed and new.status = 'completed' and new.completed_at is not null then
    if tg_op = 'UPDATE' then
      if old.is_completed and old.status = 'completed' and old.completed_at is not null then return new; end if;
    end if;
    insert into public.dashboard_exercise_days as d (user_id, activity_day, finalized)
      values (new.user_id, (new.completed_at at time zone 'America/Bahia')::date, 1)
      on conflict (user_id, activity_day) do update set finalized = d.finalized + 1;
  end if;
  return new;
end $$;
revoke all on function public.record_dashboard_exercise_day() from public, anon, authenticated;
grant execute on function public.record_dashboard_exercise_day() to service_role;
create trigger dashboard_exercise_day after insert or update of is_completed, status, completed_at on public.exercise_attempts
  for each row execute function public.record_dashboard_exercise_day();

alter table public.flashcard_review_receipts add column round_id uuid;
create index flashcard_review_activity_idx on public.flashcard_review_receipts (user_id, created_at);

create function public.record_flashcard_review_once(p_id uuid, p_user_id uuid, p_word_id text, p_correct boolean, p_round_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare saved jsonb;
begin
  saved := public.record_flashcard_review_once(p_id, p_user_id, p_word_id, p_correct);
  update public.flashcard_review_receipts set round_id = p_round_id where id = p_id and round_id is null;
  if exists (select 1 from public.flashcard_review_receipts where id = p_id and round_id is distinct from p_round_id) then
    raise exception 'review_conflict' using errcode = '23505';
  end if;
  return saved;
end $$;
revoke all on function public.record_flashcard_review_once(uuid, uuid, text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.record_flashcard_review_once(uuid, uuid, text, boolean, uuid) to service_role;

create function public.get_dashboard_activity(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with dates as (
    select (now() at time zone 'America/Bahia')::date as today
  ), duel_events as (
    select (finished_at at time zone 'America/Bahia')::date as day, winner_id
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
    select day, count(*) played, count(*) filter (where winner_id = p_user_id) won,
      count(*) filter (where winner_id <> p_user_id) lost
    from duel_events, dates where day between today - 29 and today group by day
  ), card_days as (
    select day, count(distinct word_id) cards, count(distinct round_id) rounds
    from card_events, dates where day between today - 29 and today group by day
  ), points as (
    select today - offset_day as day, coalesce(e.attempted, 0) as "exercisesAttempted",
      coalesce(e.finalized, 0) as "exercisesFinished", coalesce(d.played, 0) as "duelsPlayed",
      coalesce(d.won, 0) as "duelsWon", coalesce(d.lost, 0) as "duelsLost",
      coalesce(f.cards, 0) as "flashcardsUnique", coalesce(f.rounds, 0) as "flashcardRounds"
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
revoke all on function public.get_dashboard_activity(uuid) from public, anon, authenticated;
grant execute on function public.get_dashboard_activity(uuid) to service_role;
commit;
