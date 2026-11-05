-- Small private group: one versioned coordinator serializes matchmaking and matches.
-- Game rules execute on the authenticated app server; clients cannot call these RPCs.
create table public.duel_coordinator (
  id integer primary key check (id = 1),
  version bigint not null default 0 check (version >= 0),
  state jsonb not null default '{"queue":[],"matches":[]}'::jsonb
    check (jsonb_typeof(state->'queue') = 'array' and jsonb_typeof(state->'matches') = 'array')
);
insert into public.duel_coordinator(id) values(1);
create table public.duel_results (
  id uuid primary key,
  winner_id uuid references public.users(id),
  participant_ids uuid[] not null check (cardinality(participant_ids) = 2),
  finished_at timestamptz not null,
  summary jsonb not null
);
create index duel_results_winner_idx on public.duel_results(winner_id) where winner_id is not null;
create index duel_results_participants_idx on public.duel_results using gin(participant_ids);
alter table public.duel_coordinator enable row level security;
alter table public.duel_results enable row level security;
revoke all on public.duel_coordinator, public.duel_results from public, anon, authenticated;
grant select, update on public.duel_coordinator to service_role;
grant select, insert on public.duel_results to service_role;

create function public.read_duel_state() returns jsonb
language sql security invoker set search_path = '' as $$
  select jsonb_build_object('version', version, 'state', state,
    'now', floor(extract(epoch from clock_timestamp()) * 1000))
  from public.duel_coordinator where id = 1;
$$;

create function public.commit_duel_state(p_version bigint, p_state jsonb) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare v_match jsonb;
begin
  update public.duel_coordinator set state = p_state, version = version + 1
    where id = 1 and version = p_version;
  if not found then return false; end if;
  -- Unique result ID makes archiving and counting wins idempotent with the CAS write.
  for v_match in select value from jsonb_array_elements(p_state->'matches') loop
    if v_match->>'phase' in ('finished', 'cancelled') then
      insert into public.duel_results(id, winner_id, participant_ids, finished_at, summary)
      values ((v_match->>'id')::uuid, (v_match->>'winner')::uuid,
        array[(v_match->'players'->0->>'id')::uuid, (v_match->'players'->1->>'id')::uuid],
        to_timestamp((v_match->>'finishedAt')::double precision / 1000), v_match)
      on conflict (id) do nothing;
    end if;
  end loop;
  return true;
end;
$$;
revoke all on function public.read_duel_state() from public, anon, authenticated;
revoke all on function public.commit_duel_state(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.read_duel_state() to service_role;
grant execute on function public.commit_duel_state(bigint, jsonb) to service_role;
