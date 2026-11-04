-- One-time major-update reset requested by the site owner.
-- Keep accounts, profiles (including avatars), personal mnemonics, course content
-- and administrator configuration. Rankings are views of the attempts below.
do $$
declare
  accounts_before text;
  profiles_before text;
  accounts_after text;
  profiles_after text;
begin
  -- Prevent concurrent profile edits while checking preservation in this transaction.
  lock table public.users, public.profiles in share mode;
  select md5(coalesce(jsonb_agg(to_jsonb(u) order by id)::text, '[]'))
    into accounts_before from public.users u;
  select md5(coalesce(jsonb_agg(to_jsonb(p) order by id)::text, '[]'))
    into profiles_before from public.profiles p;

  truncate table
    public.active_attempt_sessions,
    public.exercise_attempts,
    public.stage_challenge_attempts,
    public.module_step_progress,
    public.writing_drawings;

  select md5(coalesce(jsonb_agg(to_jsonb(u) order by id)::text, '[]'))
    into accounts_after from public.users u;
  select md5(coalesce(jsonb_agg(to_jsonb(p) order by id)::text, '[]'))
    into profiles_after from public.profiles p;
  if accounts_before is distinct from accounts_after
    or profiles_before is distinct from profiles_after then
    raise exception 'Progress reset must not change accounts or profiles';
  end if;
end;
$$;
