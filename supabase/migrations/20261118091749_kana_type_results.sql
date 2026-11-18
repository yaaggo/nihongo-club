create table public.kana_type_results (
  user_id uuid not null references public.users(id) on delete cascade,
  id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  result jsonb not null,
  script text generated always as (result #>> '{summary,config,script}') stored not null,
  mode text generated always as (result #>> '{summary,config,mode}') stored not null,
  goal text generated always as (result #>> '{summary,config,goal}') stored not null,
  speed numeric(8,1) generated always as ((result #>> '{summary,speed}')::numeric) stored not null,
  previous_best numeric(8,1),
  primary key (user_id, id),
  check (script in ('romaji', 'hiragana')),
  check ((mode = 'time' and goal in ('10', '20', '30')) or (mode = 'words' and goal in ('10', '25', 'all'))),
  check (speed >= 0)
);

create index kana_type_recent
  on public.kana_type_results (user_id, script, mode, goal, created_at desc, id desc);
create index kana_type_best
  on public.kana_type_results (user_id, script, mode, goal, speed desc)
  where speed > 0;

alter table public.kana_type_results enable row level security;
revoke all on public.kana_type_results from public, anon, authenticated, service_role;
grant select, insert on public.kana_type_results to service_role;

-- Only the app server supplies the account ID. Serialize saves for a user's record and retries.
create function public.save_kana_type_result(p_user_id uuid, p_id uuid, p_result jsonb)
returns table (created_at timestamptz, previous_best numeric)
language plpgsql security invoker set search_path = ''
as $$
declare
  prior public.kana_type_results;
  best numeric;
begin
  perform pg_advisory_xact_lock(hashtextextended('kana-type:' || p_user_id::text, 0));
  select r.* into prior from public.kana_type_results as r where r.user_id = p_user_id and r.id = p_id;
  if found then
    if prior.result <> p_result then
      raise exception 'kana_type_result_conflict';
    end if;
    return query select prior.created_at, prior.previous_best;
    return;
  end if;

  select r.speed into best from public.kana_type_results as r
  where r.user_id = p_user_id and r.script = p_result #>> '{summary,config,script}'
    and r.mode = p_result #>> '{summary,config,mode}' and r.goal = p_result #>> '{summary,config,goal}'
    and r.speed > 0
  order by r.speed desc limit 1;

  return query
    insert into public.kana_type_results as r (user_id, id, result, previous_best)
    values (p_user_id, p_id, p_result, best)
    returning r.created_at, r.previous_best;
end;
$$;

revoke execute on function public.save_kana_type_result(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_kana_type_result(uuid, uuid, jsonb) to service_role;
