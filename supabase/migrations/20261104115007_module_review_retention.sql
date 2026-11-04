-- Reviews temporarily suspend earned RP; educational history and module access remain intact.
alter table public.rp_accounts add column review_held integer not null default 0 check(review_held>=0 and review_held<=fixed_earned);
alter table public.rp_accounts alter column base_rp set expression as (fixed_earned-fixed_locked-review_held+competitive+records);
alter table public.rp_accounts alter column total_rp set expression as (fixed_earned-fixed_locked-review_held+competitive+records+global_bonus);
alter table public.rp_events drop constraint rp_events_component_check;
alter table public.rp_events add constraint rp_events_component_check check(component in ('fixed','record','global','competitive','locked','review'));
create unique index rp_review_event_once on public.rp_events(user_id,source_key) where component='review';

create table public.rp_module_reviews (
  user_id uuid not null references public.profiles(id) on delete cascade,
  module_id text not null references public.rp_modules(module_id),
  last_passed_at timestamptz not null, due_at timestamptz not null,
  interval_hours integer not null default 24 check(interval_hours>=24),
  successes integer not null default 0 check(successes>=0),
  full_required boolean not null default false,
  final_rp integer not null check(final_rp>0), completion_rp integer not null check(completion_rp>=0),
  held_rp integer not null default 0 check(held_rp>=0),
  cycle integer not null default 1 check(cycle>0),
  primary key(user_id,module_id), check(held_rp<=final_rp+completion_rp)
);
create index rp_reviews_due_idx on public.rp_module_reviews(due_at) where held_rp=0;
create index rp_reviews_module_idx on public.rp_module_reviews(module_id);
create table public.rp_review_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, module_id text not null, cycle integer not null,
  mode text not null check(mode in ('short','full')),
  questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions)>0),
  started_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default clock_timestamp()+interval '2 hours',
  completed_at timestamptz, correct_answers integer, passed boolean, restored_rp integer not null default 0,
  foreign key(user_id,module_id) references public.rp_module_reviews(user_id,module_id) on delete cascade
);
create index rp_review_attempts_owner_idx on public.rp_review_attempts(user_id,module_id,cycle,started_at desc);
create index rp_review_attempts_module_idx on public.rp_review_attempts(module_id);

-- Materialize overdue suspensions on demand; no paid scheduler or client-provided clock.
create function public.refresh_due_reviews() returns integer
language plpgsql security invoker set search_path='' as $$
declare r record; changed integer:=0;
begin
  perform pg_advisory_xact_lock(728104);
  for r in select * from public.rp_module_reviews where due_at<=clock_timestamp() and held_rp=0 for update loop
    update public.rp_module_reviews set held_rp=final_rp where user_id=r.user_id and module_id=r.module_id;
    update public.rp_accounts set review_held=review_held+r.final_rp,base_reached_at=clock_timestamp() where user_id=r.user_id;
    insert into public.rp_events(user_id,component,delta,source_key,metadata)
    values(r.user_id,'review',-r.final_rp,'review:due:'||r.module_id||':'||r.cycle,jsonb_build_object('module',r.module_id,'due_at',r.due_at,'cycle',r.cycle));
    changed:=changed+1;
  end loop;
  if changed>0 then perform public.refresh_global_rp(); end if;
  return changed;
end;
$$;

create function public.on_module_review_schedule() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  insert into public.rp_module_reviews(user_id,module_id,last_passed_at,due_at,final_rp,completion_rp)
  select new.user_id,new.module_id,new.completed_at,new.completed_at+interval '24 hours',a.amount,m.completion_rp
  from public.rp_activities a join public.rp_modules m on m.module_id=a.module_id
  where a.module_id=new.module_id and a.step='summit'
  on conflict do nothing;
  return new;
end;
$$;
create trigger module_review_schedule after insert on public.rp_module_completions for each row execute function public.on_module_review_schedule();

-- Single recovery path used both by dedicated review tests and the original full final.
create function public.pass_module_review(p_user_id uuid,p_module_id text,p_cycle integer) returns integer
language plpgsql security invoker set search_path='' as $$
declare r public.rp_module_reviews;
begin
  perform pg_advisory_xact_lock(728104);
  select * into r from public.rp_module_reviews where user_id=p_user_id and module_id=p_module_id for update;
  if not found or r.cycle<>p_cycle or r.due_at>clock_timestamp() then raise exception 'Review cycle expired or not due'; end if;
  if r.held_rp>0 then
    update public.rp_accounts set review_held=review_held-r.held_rp,base_reached_at=clock_timestamp() where user_id=p_user_id;
    insert into public.rp_events(user_id,component,delta,source_key,metadata)
    values(p_user_id,'review',r.held_rp,'review:restore:'||p_module_id||':'||r.cycle,jsonb_build_object('module',p_module_id,'cycle',r.cycle));
  end if;
  update public.rp_module_reviews set held_rp=0,full_required=false,successes=successes+1,
    interval_hours=interval_hours+12,last_passed_at=clock_timestamp(),
    due_at=clock_timestamp()+make_interval(hours=>interval_hours+12),cycle=cycle+1
  where user_id=p_user_id and module_id=p_module_id;
  perform public.refresh_global_rp();
  return r.held_rp;
end;
$$;

create function public.start_module_review(p_user_id uuid,p_module_id text,p_questions jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r public.rp_module_reviews; a public.rp_review_attempts; selected_mode text; expected integer;
begin
  perform public.refresh_due_reviews();
  select * into r from public.rp_module_reviews where user_id=p_user_id and module_id=p_module_id for update;
  if not found or r.due_at>clock_timestamp() then raise exception 'Review unavailable'; end if;
  selected_mode:=case when r.full_required then 'full' else 'short' end;
  select * into a from public.rp_review_attempts where user_id=p_user_id and module_id=p_module_id and cycle=r.cycle
    and mode=selected_mode and completed_at is null and expires_at>clock_timestamp() order by started_at desc limit 1;
  if found then return to_jsonb(a); end if;
  select e.question_count into expected from public.rp_activities ra join public.exercises e on e.id=ra.exercise_id
    join public.modules m on m.id=ra.module_id join public.stages s on s.id=m.stage_id
    where ra.module_id=p_module_id and ra.step='summit' and e.is_available and m.is_available and s.is_available;
  if not found then raise exception 'Final exercise unavailable'; end if;
  if selected_mode='short' then expected:=least(expected,greatest(10,ceil(expected/2.0)::integer)); end if;
  if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)<>expected then raise exception 'Invalid review questions'; end if;
  insert into public.rp_review_attempts(user_id,module_id,cycle,mode,questions)
  values(p_user_id,p_module_id,r.cycle,selected_mode,p_questions) returning * into a;
  return to_jsonb(a);
end;
$$;

create function public.finish_module_review(p_user_id uuid,p_attempt_id uuid,p_correct integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare a public.rp_review_attempts; r public.rp_module_reviews; total integer; success boolean; restored integer:=0; extra integer;
begin
  perform public.refresh_due_reviews();
  select * into a from public.rp_review_attempts where id=p_attempt_id and user_id=p_user_id for update;
  if not found then raise exception 'Review attempt not found'; end if;
  if a.completed_at is not null then return to_jsonb(a)-'questions'; end if;
  if a.expires_at<=clock_timestamp() then raise exception 'Review attempt expired'; end if;
  select * into r from public.rp_module_reviews where user_id=p_user_id and module_id=a.module_id for update;
  if a.cycle<>r.cycle or (r.full_required and a.mode<>'full') then raise exception 'Review cycle expired'; end if;
  total:=jsonb_array_length(a.questions);
  if p_correct is null or p_correct<0 or p_correct>total then raise exception 'Invalid result'; end if;
  success:=case when a.mode='full' then p_correct=total else p_correct*100>=total*80 end;
  if success then
    restored:=public.pass_module_review(p_user_id,a.module_id,a.cycle);
  elsif a.mode='short' and not r.full_required then
    extra:=r.final_rp+r.completion_rp-r.held_rp;
    update public.rp_module_reviews set full_required=true,held_rp=final_rp+completion_rp where user_id=p_user_id and module_id=a.module_id;
    if extra>0 then
      update public.rp_accounts set review_held=review_held+extra,base_reached_at=clock_timestamp() where user_id=p_user_id;
      insert into public.rp_events(user_id,component,delta,source_key,metadata)
      values(p_user_id,'review',-extra,'review:failed:'||a.module_id||':'||a.cycle,jsonb_build_object('module',a.module_id,'attempt',a.id,'cycle',a.cycle));
      perform public.refresh_global_rp();
    end if;
  end if;
  update public.rp_review_attempts set completed_at=clock_timestamp(),correct_answers=p_correct,passed=success,restored_rp=restored
    where id=a.id returning * into a;
  return to_jsonb(a)-'questions';
end;
$$;

create function public.on_final_review_recovery() returns trigger
language plpgsql security invoker set search_path='' as $$
declare r public.rp_module_reviews; module_key text;
begin
  if not new.is_completed or new.status<>'completed' or new.incorrect_answers<>0 or new.completed_at is null then return new; end if;
  if tg_op='UPDATE' and old.is_completed then return new; end if;
  select ra.module_id into module_key from public.rp_activities ra join public.exercises e on e.id=ra.exercise_id
    where ra.exercise_id=new.exercise_id and ra.step='summit' and new.correct_answers>=e.question_count;
  if not found then return new; end if;
  perform pg_advisory_xact_lock(728104);
  select * into r from public.rp_module_reviews where user_id=new.user_id and module_id=module_key for update;
  if not found or new.started_at<r.last_passed_at then return new; end if;
  if r.due_at<=new.started_at then
    perform public.refresh_due_reviews();
    perform public.pass_module_review(new.user_id,module_key,r.cycle);
  elsif r.held_rp=0 and new.completed_at<r.due_at then
    update public.rp_module_reviews set last_passed_at=new.completed_at,due_at=new.completed_at+make_interval(hours=>interval_hours)
      where user_id=new.user_id and module_id=module_key;
  end if;
  return new;
end;
$$;
create trigger final_review_recovery after insert or update on public.exercise_attempts for each row execute function public.on_final_review_recovery();

-- Keep the existing column order and append the new component, preserving view dependents.
create or replace view public.view_global_ranking with(security_invoker=true) as
select a.user_id,a.fixed_earned,a.fixed_locked,a.competitive,a.records,a.global_bonus,a.base_rp,a.total_rp,a.base_reached_at,a.recovery_state,
  p.username,p.display_name,p.avatar_url,
  row_number() over(order by a.base_rp desc,a.fixed_earned desc,a.base_reached_at,a.user_id) rank_position,a.review_held
from public.rp_accounts a join public.profiles p on p.id=a.user_id where lower(p.username) not in ('admin','adm');

create or replace function public.get_global_ranking(p_user_id uuid,p_page integer default 1) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
declare snapshot jsonb;
begin
  perform public.refresh_due_reviews();
  with ranked as materialized(select * from public.view_global_ranking),
  visible as(select * from ranked where user_id=p_user_id or rank_position between
    (greatest(1,least(p_page,100000))-1)*10+1 and greatest(1,least(p_page,100000))*10),
  enriched as materialized(select v.*,coalesce((select jsonb_object_agg(x.track_id,x.completed) from (
    select m.track_id,count(*) completed from public.rp_module_completions c join public.rp_modules m on m.module_id=c.module_id
    where c.user_id=v.user_id group by m.track_id) x),'{}'::jsonb) education from visible v)
  select jsonb_build_object('entries',coalesce((select jsonb_agg(x order by x.rank_position) from (select * from enriched where rank_position between
    (greatest(1,least(p_page,100000))-1)*10+1 and greatest(1,least(p_page,100000))*10) x),'[]'::jsonb),
    'personal',(select to_jsonb(r) from enriched r where r.user_id=p_user_id),
    'total',(select count(*) from ranked),'page',greatest(1,least(p_page,100000))) into snapshot;
  return snapshot;
end;
$$;

create function public.get_elo_state(p_user_id uuid) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
declare ranking jsonb;
begin
  ranking:=public.get_global_ranking(p_user_id,1);
  return jsonb_build_object('as_of',clock_timestamp(),'personal',ranking->'personal','players',ranking->'total',
    'reviews',coalesce((select jsonb_agg(r order by r.due_at,r.module_id) from public.rp_module_reviews r where r.user_id=p_user_id),'[]'::jsonb),
    'completed_module_ids',coalesce((select jsonb_agg(module_id) from public.rp_module_completions where user_id=p_user_id),'[]'::jsonb),
    'owned_records',(select count(*) from public.rp_records where user_id=p_user_id),
    'review_successes',(select coalesce(sum(successes),0) from public.rp_module_reviews where user_id=p_user_id));
end;
$$;

do $$ declare t text; f text;
begin
  foreach t in array array['rp_module_reviews','rp_review_attempts'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy server_only on public.%I for all to service_role using(true) with check(true)',t);
  end loop;
  foreach f in array array['refresh_due_reviews()','on_module_review_schedule()','pass_module_review(uuid,text,integer)',
    'start_module_review(uuid,text,jsonb)','finish_module_review(uuid,uuid,integer)','on_final_review_recovery()','get_elo_state(uuid)'] loop
    execute 'revoke all on function public.'||f||' from public,anon,authenticated';
    execute 'grant execute on function public.'||f||' to service_role';
  end loop;
end $$;

-- Activate the schedule only for modules already completed. No educational progress is reset.
insert into public.rp_module_reviews(user_id,module_id,last_passed_at,due_at,final_rp,completion_rp)
select c.user_id,c.module_id,last_completion.at,last_completion.at+interval '24 hours',ra.amount,m.completion_rp
from public.rp_module_completions c join public.rp_modules m on m.module_id=c.module_id
join public.rp_activities ra on ra.module_id=c.module_id and ra.step='summit'
cross join lateral (select coalesce(max(e.completed_at),c.completed_at) at from public.exercise_attempts e
  join public.exercises ex on ex.id=e.exercise_id where e.user_id=c.user_id and e.exercise_id=ra.exercise_id
  and e.is_completed and e.status='completed' and e.incorrect_answers=0 and e.correct_answers>=ex.question_count) last_completion
on conflict do nothing;
select public.refresh_due_reviews();
