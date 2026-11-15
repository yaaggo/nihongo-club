begin;

-- Recover older starts still present in the source table. Existing daily counts
-- can be higher because maintenance has already removed unfinished attempts.
lock table public.exercise_attempts in share row exclusive mode;
insert into public.dashboard_exercise_days as daily (user_id, activity_day, attempted)
select user_id, (started_at at time zone 'America/Bahia')::date, count(*)
from public.exercise_attempts
group by 1, 2
on conflict (user_id, activity_day) do update
set attempted = greatest(daily.attempted, excluded.attempted)
where excluded.attempted > daily.attempted;

create function public.get_admin_exercise_attempt_totals()
returns table (user_id uuid, total_attempts bigint, completed_attempts bigint)
language sql stable security invoker set search_path = '' as $$
  with started as (
    select user_id, sum(attempted) as total
    from public.dashboard_exercise_days
    where attempted > 0
    group by user_id
  ), completed as (
    select user_id, count(*) as total
    from public.exercise_attempts
    where is_completed and status = 'completed'
    group by user_id
  )
  select started.user_id, started.total, coalesce(completed.total, 0)
  from started left join completed using (user_id);
$$;

revoke all on function public.get_admin_exercise_attempt_totals() from public, anon, authenticated;
grant execute on function public.get_admin_exercise_attempt_totals() to service_role;
grant select on public.exercise_attempts to service_role;

commit;
