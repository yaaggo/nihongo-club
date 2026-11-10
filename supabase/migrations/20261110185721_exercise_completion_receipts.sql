begin;
create table public.exercise_completion_receipts (
  attempt_id uuid primary key references public.exercise_attempts(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index exercise_receipts_user_idx on public.exercise_completion_receipts(user_id);
create index exercise_receipts_exercise_idx on public.exercise_completion_receipts(exercise_id);
alter table public.exercise_completion_receipts enable row level security;
revoke all on public.exercise_completion_receipts from public,anon,authenticated;
grant all on public.exercise_completion_receipts to service_role;

create function public.finish_exercise_once(p_id uuid,p_user_id uuid,p_exercise_id text,p_correct integer,p_incorrect integer,p_submitted_at timestamptz,p_step text,p_result jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare attempt public.exercise_attempts; saved jsonb; session_data jsonb; module_key text; best public.exercise_attempts; rank_value bigint; finished_at timestamptz;
begin
  select * into attempt from public.exercise_attempts where id=p_id and user_id=p_user_id and exercise_id=p_exercise_id for update;
  if not found then raise exception 'invalid_attempt'; end if;
  select result into saved from public.exercise_completion_receipts where attempt_id=p_id;
  if saved is not null then return saved; end if;
  select payload into session_data from public.active_attempt_sessions where attempt_id=p_id and user_id=p_user_id and kind='exercise' and expires_at>now() for update;
  if session_data is null or session_data->>'exerciseId' is distinct from p_exercise_id or attempt.status<>'in_progress'
    or p_correct<0 or p_incorrect<0 or p_correct+p_incorrect<>jsonb_array_length(session_data->'questions') then raise exception 'invalid_session'; end if;
  select module_id into module_key from public.exercises where id=p_exercise_id;
  if p_step is not null and not exists(select 1 from public.module_journey_configs c cross join lateral jsonb_array_elements(c.steps) s where c.module_id=module_key and s->>'key'=p_step and s->>'exerciseId'=p_exercise_id) then raise exception 'invalid_step'; end if;
  -- A prematurely opened finish request cannot predate the final committed answer.
  finished_at:=greatest(p_submitted_at,coalesce((session_data->>'lastAnswerAt')::timestamptz,p_submitted_at));
  update public.exercise_attempts set completed_at=greatest(started_at,finished_at),duration_ms=greatest(0,floor(extract(epoch from finished_at-started_at)*1000)::bigint),
    correct_answers=p_correct,incorrect_answers=p_incorrect,is_completed=true,status='completed' where id=p_id returning * into attempt;
  if p_step is not null then insert into public.module_step_progress(user_id,module_id,step) values(p_user_id,module_key,p_step) on conflict do nothing; end if;
  select * into best from public.exercise_attempts where user_id=p_user_id and exercise_id=p_exercise_id and status='completed' and is_completed and incorrect_answers=0 and correct_answers>0 order by duration_ms,completed_at,id limit 1;
  begin
    select rank_position into rank_value from public.view_exercise_leaderboard where exercise_id=p_exercise_id and user_id=p_user_id;
  exception when others then rank_value:=null;
  end;
  saved:=p_result||jsonb_build_object('attempt',jsonb_build_object('id',attempt.id,'duration_ms',attempt.duration_ms,'correct_answers',attempt.correct_answers,'incorrect_answers',attempt.incorrect_answers,'completed_at',attempt.completed_at),
    'personalBest',case when best.id is null then null else jsonb_build_object('duration_ms',best.duration_ms,'correct_answers',best.correct_answers) end,
    'isNewPersonalBest',p_incorrect=0 and best.id=attempt.id,'rankPosition',case when p_incorrect=0 then rank_value else null end);
  insert into public.exercise_completion_receipts(attempt_id,user_id,exercise_id,result) values(p_id,p_user_id,p_exercise_id,saved);
  delete from public.active_attempt_sessions where attempt_id=p_id and kind='exercise';
  return saved;
end $$;
revoke all on function public.finish_exercise_once(uuid,uuid,text,integer,integer,timestamptz,text,jsonb) from public,anon,authenticated;
grant execute on function public.finish_exercise_once(uuid,uuid,text,integer,integer,timestamptz,text,jsonb) to service_role;
commit;
