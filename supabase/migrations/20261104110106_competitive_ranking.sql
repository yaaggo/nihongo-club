-- Server-only APIs: this app authenticates signed HTTP-only cookies, not auth.uid().
-- No SECURITY DEFINER, no browser writes, no destructive progress resets.
create table public.rp_tracks (
  id text primary key, title text not null, planned_modules integer not null check (planned_modules > 0),
  module_budget integer not null check (module_budget > 0)
);
insert into public.rp_tracks values
  ('hiragana','Hiragana',12,150), ('katakana','Katakana',12,150),
  ('vocabulario','Vocabulário',30,200), ('gramatica','Gramática',25,250),
  ('kanji','Kanji',25,250), ('leitura','Leitura e compreensão',16,300);

create table public.rp_modules (
  module_id text primary key references public.modules(id), track_id text not null references public.rp_tracks(id),
  completion_rp integer not null check (completion_rp >= 0), enabled boolean not null default false
);
create table public.rp_activities (
  module_id text not null references public.rp_modules(module_id), step text not null,
  amount integer not null check (amount > 0), exercise_id text references public.exercises(id),
  primary key(module_id, step), unique(exercise_id)
);
insert into public.rp_modules values ('hiragana-vogais','hiragana',20,true), ('hiragana-linha-k','hiragana',20,true);
insert into public.rp_activities(module_id, step, amount, exercise_id)
select j.module_id, s->>'key', (case s->>'key' when 'learn' then 5 when 'questions' then 15
  when 'writing' then 20 when 'romaji' then 20 when 'words' then 15
  when 'words_speedrun' then 20 when 'summit' then 35 end), s->>'exerciseId'
from public.module_journey_configs j cross join lateral jsonb_array_elements(j.steps) s
where j.module_id in ('hiragana-vogais','hiragana-linha-k')
and s->>'key' in ('learn','questions','writing','romaji','words','words_speedrun','summit');

create table public.rp_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  fixed_earned integer not null default 0 check (fixed_earned >= 0),
  fixed_locked integer not null default 0 check (fixed_locked = 0), -- reserved, disabled
  competitive integer not null default 0 check (competitive = 0), -- reserved for duels
  records integer not null default 0 check (records >= 0),
  global_bonus integer not null default 0 check (global_bonus in (0,200,350,500)),
  base_rp integer generated always as (fixed_earned - fixed_locked + competitive + records) stored,
  total_rp integer generated always as (fixed_earned - fixed_locked + competitive + records + global_bonus) stored,
  base_reached_at timestamptz not null default now(),
  recovery_state text not null default 'inactive' check (recovery_state = 'inactive')
);
create index rp_accounts_order_idx on public.rp_accounts(base_rp desc, fixed_earned desc, base_reached_at, user_id);
create table public.rp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  component text not null check (component in ('fixed','record','global','competitive','locked')),
  delta integer not null check (delta <> 0), source_key text not null,
  created_at timestamptz not null default now(), metadata jsonb not null default '{}'
);
create unique index rp_events_fixed_once on public.rp_events(user_id, source_key) where component = 'fixed';
create index rp_events_user_idx on public.rp_events(user_id, created_at desc);
create table public.rp_module_completions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  module_id text not null references public.rp_modules(module_id), completed_at timestamptz not null default now(),
  primary key(user_id,module_id)
);
create index rp_module_completions_module_idx on public.rp_module_completions(module_id);

-- Future record validation must produce an independently verified candidate.
create table public.rp_record_boards (
  id text primary key, exercise_id text references public.exercises(id),
  module_id text references public.modules(id), reward integer not null check (reward in (20,40,60,100)),
  enabled boolean not null default false,
  check (num_nonnulls(exercise_id,module_id) = 1)
);
create table public.rp_record_candidates (
  attempt_id uuid primary key references public.exercise_attempts(id),
  board_id text not null references public.rp_record_boards(id), verified boolean not null default false,
  suspicious_reason text, created_at timestamptz not null default now()
);
create table public.rp_records (
  board_id text primary key references public.rp_record_boards(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempt_id uuid not null references public.exercise_attempts(id),
  duration_ms integer not null check (duration_ms > 0), achieved_at timestamptz not null
);
create index rp_records_user_idx on public.rp_records(user_id);
insert into public.rp_record_boards(id,exercise_id,reward)
select 'exercise:'||exercise_id,exercise_id,case when step='summit' then 60 when step in ('romaji','words_speedrun') then 40 else 20 end
from public.rp_activities where exercise_id is not null;
insert into public.rp_record_boards(id,module_id,reward)
select 'module:'||module_id,module_id,100 from public.rp_modules;

-- Every score mutation takes the same transaction lock. This keeps rewards, accounts,
-- global bonuses and audit entries consistent, including simultaneous finishes.
create function public.refresh_global_rp() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(728104);
  with ordered as (
    select a.user_id,a.base_rp,row_number() over(order by a.base_rp desc,a.fixed_earned desc,a.base_reached_at,a.user_id) pos
    from public.rp_accounts a join public.profiles p on p.id=a.user_id
    where lower(p.username) not in ('admin','adm')
  ), desired as (
    select a.user_id,a.global_bonus old_bonus,
      case when o.base_rp>0 then case o.pos when 1 then 500 when 2 then 350 when 3 then 200 else 0 end else 0 end bonus
    from public.rp_accounts a left join ordered o on o.user_id=a.user_id
  ), changed as (
    update public.rp_accounts a set global_bonus=d.bonus from desired d
    where a.user_id=d.user_id and a.global_bonus<>d.bonus
    returning a.user_id,d.bonus-d.old_bonus delta,d.bonus
  )
  insert into public.rp_events(user_id,component,delta,source_key,metadata)
  select user_id,'global',delta,'top3',jsonb_build_object('bonus',bonus) from changed;
end;
$$;

-- Central, idempotent award function. No client-provided point amount.
create function public.sync_module_rp(p_user_id uuid,p_module_id text) returns integer
language plpgsql security invoker set search_path = '' as $$
declare awarded integer := 0; added integer; budget integer; bonus integer;
begin
  perform pg_advisory_xact_lock(728104);
  if not exists(select 1 from public.profiles where id=p_user_id and lower(username) not in ('admin','adm')) then return 0; end if;
  select t.module_budget,r.completion_rp into budget,bonus
  from public.rp_modules r join public.rp_tracks t on t.id=r.track_id
  join public.modules m on m.id=r.module_id join public.stages s on s.id=m.stage_id
  where r.module_id=p_module_id and r.enabled and m.is_available and s.is_available;
  if not found then return 0; end if;
  if (select coalesce(sum(amount),0)+bonus from public.rp_activities where module_id=p_module_id)<>budget then
    raise exception 'Invalid RP module budget: %',p_module_id;
  end if;
  insert into public.rp_accounts(user_id) values(p_user_id) on conflict do nothing;
  with rewards as (
    insert into public.rp_events(user_id,component,delta,source_key,metadata)
    select p_user_id,'fixed',a.amount,'activity:'||a.module_id||':'||a.step,
      jsonb_build_object('module',a.module_id,'step',a.step,'earned_at',proof.earned_at)
    from public.rp_activities a cross join lateral (
      select case when a.exercise_id is null then
        (select p.completed_at from public.module_step_progress p where p.user_id=p_user_id and p.module_id=a.module_id and p.step=a.step)
      else (select min(e.completed_at) from public.exercise_attempts e join public.exercises ex on ex.id=e.exercise_id
        where e.user_id=p_user_id and e.exercise_id=a.exercise_id and e.is_completed and e.status='completed'
        and e.incorrect_answers=0 and e.correct_answers>=ex.question_count and e.completed_at is not null and ex.is_available)
      end earned_at
    ) proof where a.module_id=p_module_id and proof.earned_at is not null
    on conflict (user_id,source_key) where component='fixed' do nothing returning delta
  ) select coalesce(sum(delta),0) into awarded from rewards;
  if not exists(select 1 from public.rp_activities a where a.module_id=p_module_id and not exists(
    select 1 from public.rp_events e where e.user_id=p_user_id and e.component='fixed' and e.source_key='activity:'||a.module_id||':'||a.step
  )) then
    insert into public.rp_module_completions(user_id,module_id) values(p_user_id,p_module_id) on conflict do nothing;
    with completion as (
      insert into public.rp_events(user_id,component,delta,source_key,metadata)
      select p_user_id,'fixed',bonus,'module:'||p_module_id,jsonb_build_object('module',p_module_id) where bonus>0
      on conflict (user_id,source_key) where component='fixed' do nothing returning delta
    ) select coalesce(sum(delta),0) into added from completion;
    awarded:=awarded+added;
  end if;
  if awarded>0 then
    update public.rp_accounts set fixed_earned=fixed_earned+awarded,
      base_reached_at=greatest(base_reached_at,coalesce((select max((metadata->>'earned_at')::timestamptz)
        from public.rp_events where user_id=p_user_id and component='fixed'),clock_timestamp())) where user_id=p_user_id;
    perform public.refresh_global_rp();
  end if;
  return awarded;
end;
$$;

create function public.on_learning_rp() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare module_key text;
begin
  if tg_table_name='exercise_attempts' then
    if not new.is_completed or new.incorrect_answers<>0 then return new; end if;
    select module_id into module_key from public.exercises where id=new.exercise_id;
  else module_key:=new.module_id;
  end if;
  perform public.sync_module_rp(new.user_id,module_key);
  return new;
end;
$$;
create trigger progress_rp after insert on public.module_step_progress for each row execute function public.on_learning_rp();
create trigger exercise_rp after insert or update on public.exercise_attempts for each row execute function public.on_learning_rp();

create function public.on_profile_rp() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(728104);
  if tg_op='INSERT' then insert into public.rp_accounts(user_id,base_reached_at) values(new.id,new.created_at) on conflict do nothing; end if;
  perform public.refresh_global_rp();
  return null;
end;
$$;
create trigger profile_rp after insert or delete on public.profiles for each row execute function public.on_profile_rp();

create function public.claim_rp_record(p_attempt_id uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare candidate public.rp_record_candidates; board public.rp_record_boards; attempt public.exercise_attempts; previous public.rp_records;
begin
  perform pg_advisory_xact_lock(728104);
  select * into candidate from public.rp_record_candidates where attempt_id=p_attempt_id;
  if not found or not candidate.verified or candidate.suspicious_reason is not null then return false; end if;
  select * into board from public.rp_record_boards where id=candidate.board_id;
  if not board.enabled then return false; end if;
  select * into attempt from public.exercise_attempts where id=p_attempt_id;
  if not attempt.is_completed or attempt.status<>'completed' or attempt.incorrect_answers<>0
    or attempt.duration_ms is null or attempt.duration_ms<=0 or attempt.completed_at is null
    or attempt.correct_answers<(select question_count from public.exercises where id=attempt.exercise_id)
    or exists(select 1 from public.profiles where id=attempt.user_id and lower(username) in ('admin','adm'))
    or (board.exercise_id is not null and board.exercise_id<>attempt.exercise_id)
    or (board.module_id is not null and not exists(select 1 from public.rp_activities a where a.module_id=board.module_id and a.step='summit' and a.exercise_id=attempt.exercise_id)) then return false; end if;
  select * into previous from public.rp_records where board_id=board.id;
  -- Earlier completed_at wins a tie; equal timestamp uses stable attempt UUID.
  if found and (previous.duration_ms,previous.achieved_at,previous.attempt_id)<=(attempt.duration_ms,attempt.completed_at,attempt.id) then return false; end if;
  if previous.user_id is distinct from attempt.user_id then
    if previous.user_id is not null then
      update public.rp_accounts set records=records-board.reward,base_reached_at=clock_timestamp() where user_id=previous.user_id;
      insert into public.rp_events(user_id,component,delta,source_key) values(previous.user_id,'record',-board.reward,board.id);
    end if;
    update public.rp_accounts set records=records+board.reward,base_reached_at=clock_timestamp() where user_id=attempt.user_id;
    insert into public.rp_events(user_id,component,delta,source_key) values(attempt.user_id,'record',board.reward,board.id);
  end if;
  insert into public.rp_records values(board.id,attempt.user_id,attempt.id,attempt.duration_ms,attempt.completed_at)
  on conflict(board_id) do update set user_id=excluded.user_id,attempt_id=excluded.attempt_id,duration_ms=excluded.duration_ms,achieved_at=excluded.achieved_at;
  perform public.refresh_global_rp();
  return true;
end;
$$;

-- One consistent snapshot for page + personal position, including users outside Top 10.
create view public.view_global_ranking with(security_invoker=true) as
select a.*,p.username,p.display_name,p.avatar_url,
  row_number() over(order by a.base_rp desc,a.fixed_earned desc,a.base_reached_at,a.user_id) rank_position
from public.rp_accounts a join public.profiles p on p.id=a.user_id where lower(p.username) not in ('admin','adm');

create function public.get_global_ranking(p_user_id uuid,p_page integer default 1) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with ranked as materialized(select * from public.view_global_ranking),
  visible as (
    select * from ranked where user_id=p_user_id or rank_position between
      (greatest(1,least(p_page,100000))-1)*10+1 and greatest(1,least(p_page,100000))*10
  ), enriched as materialized(
    select v.*,coalesce((select jsonb_object_agg(x.track_id,x.completed) from (
      select m.track_id,count(*) completed from public.rp_module_completions c
      join public.rp_modules m on m.module_id=c.module_id where c.user_id=v.user_id group by m.track_id
    ) x),'{}'::jsonb) education from visible v
  )
  select jsonb_build_object(
    'entries',coalesce((select jsonb_agg(x order by x.rank_position) from (select * from enriched where rank_position between
      (greatest(1,least(p_page,100000))-1)*10+1 and greatest(1,least(p_page,100000))*10) x),'[]'::jsonb),
    'personal',(select to_jsonb(r) from enriched r where r.user_id=p_user_id),
    'total',(select count(*) from ranked), 'page',greatest(1,least(p_page,100000))
  );
$$;

-- Private ledger/configuration: only the authenticated application server has access.
do $$ declare t text; f text;
begin
  foreach t in array array['rp_tracks','rp_modules','rp_activities','rp_accounts','rp_events','rp_module_completions','rp_record_boards','rp_record_candidates','rp_records'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy server_only on public.%I for all to service_role using (true) with check (true)',t);
  end loop;
  foreach f in array array['refresh_global_rp()','sync_module_rp(uuid,text)','on_learning_rp()','on_profile_rp()','claim_rp_record(uuid)','get_global_ranking(uuid,integer)'] loop
    execute 'revoke all on function public.'||f||' from public,anon,authenticated';
    execute 'grant execute on function public.'||f||' to service_role';
  end loop;
end $$;
revoke all on sequence public.rp_events_id_seq from public,anon,authenticated;
grant usage,select on sequence public.rp_events_id_seq to service_role;
revoke all on public.view_global_ranking from anon,authenticated;
grant select on public.view_global_ranking to service_role;

-- Historical backfill: no synthetic players; repeated execution awards nothing twice.
insert into public.rp_accounts(user_id,base_reached_at) select id,created_at from public.profiles on conflict do nothing;
do $$ declare r record;
begin
  for r in select p.id,m.module_id from public.profiles p cross join public.rp_modules m order by p.created_at,p.id,m.module_id loop
    perform public.sync_module_rp(r.id,r.module_id);
  end loop;
end $$;
select public.refresh_global_rp();
