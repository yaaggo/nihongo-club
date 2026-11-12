begin;

create index exercise_attempts_unfinished_started_idx
  on public.exercise_attempts (started_at, id)
  where status = 'in_progress' and not is_completed and completed_at is null
    and correct_answers = 0 and incorrect_answers = 0;

create or replace function public.run_app_maintenance(p_batch integer default 1000) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  expired_attempt_ids uuid[];
  unfinished_count integer := 0;
  sessions_count integer;
  auth_sessions_count integer;
  limits_count integer;
begin
  if p_batch is null or p_batch not between 1 and 10000 then
    raise exception 'invalid_batch';
  end if;

  select array(
    select a.id
    from public.exercise_attempts a
    where a.status = 'in_progress' and not a.is_completed and a.completed_at is null
      and a.correct_answers = 0 and a.incorrect_answers = 0
      and a.started_at < now() - interval '1 day'
      and not exists (
        select 1 from public.active_attempt_sessions s
        where s.attempt_id = a.id and s.kind = 'exercise' and s.expires_at > now()
      )
      and not exists (select 1 from public.exercise_completion_receipts r where r.attempt_id = a.id)
      and not exists (select 1 from public.rp_record_candidates c where c.attempt_id = a.id)
      and not exists (select 1 from public.rp_records r where r.attempt_id = a.id)
    order by a.started_at, a.id
    limit p_batch
    for update of a skip locked
  ) into expired_attempt_ids;

  if cardinality(expired_attempt_ids) > 0 then
    delete from public.exercise_attempts where id = any(expired_attempt_ids);
    get diagnostics unfinished_count = row_count;
  end if;

  delete from public.active_attempt_sessions where attempt_id in (
    select attempt_id from public.active_attempt_sessions
    where expires_at < now() - interval '1 day' order by expires_at limit p_batch
  );
  get diagnostics sessions_count = row_count;

  delete from public.auth_sessions where id in (
    select id from public.auth_sessions where expires_at < now() order by expires_at limit p_batch
  );
  get diagnostics auth_sessions_count = row_count;

  delete from public.auth_rate_limits where key in (
    select key from public.auth_rate_limits
    where expires_at < now() - interval '1 day' order by expires_at limit p_batch
  );
  get diagnostics limits_count = row_count;

  return jsonb_build_object(
    'unfinishedExerciseAttempts', unfinished_count,
    'attemptSessions', sessions_count,
    'authSessions', auth_sessions_count,
    'rateLimits', limits_count
  );
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if not exists (select 1 from cron.job where jobname = 'nihongoclimb-maintenance') then
      perform cron.schedule('nihongoclimb-maintenance', '*/30 * * * *', 'select public.run_app_maintenance(1000)');
    end if;
  end if;
end $$;

commit;
