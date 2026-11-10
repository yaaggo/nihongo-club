begin;
-- Return aggregates, rather than transferring the entire history to each server render.
create function public.get_duel_record_totals() returns table(user_id uuid,wins bigint,losses bigint)
language sql stable security invoker set search_path='' as $$
  select participant,count(*) filter(where participant=r.winner_id),count(*) filter(where participant<>r.winner_id)
  from public.duel_results r cross join lateral unnest(r.participant_ids) participant
  where r.winner_id is not null group by participant
$$;
create function public.get_study_record_totals() returns table(user_id uuid,modules bigint,exercises bigint)
language sql stable security invoker set search_path='' as $$
  with modules as(select c.user_id,count(*) total from public.rp_module_completions c group by c.user_id),
  exercises as(select a.user_id,count(distinct a.exercise_id) total from public.exercise_attempts a where a.is_completed and a.status='completed' group by a.user_id)
  select coalesce(m.user_id,e.user_id),coalesce(m.total,0),coalesce(e.total,0) from modules m full join exercises e on e.user_id=m.user_id
$$;
revoke all on function public.get_duel_record_totals(),public.get_study_record_totals() from public,anon,authenticated;
grant execute on function public.get_duel_record_totals(),public.get_study_record_totals() to service_role;
commit;
