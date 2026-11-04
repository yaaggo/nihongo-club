-- Require distinct valid competitors on the same board, not two attempts by one player.
-- Record boards retain their existing enabled/disabled state; fixed learning RP is unchanged.
create function public.rp_record_participant_count(p_board_id text) returns integer
language sql stable security invoker set search_path = '' as $$
  select count(distinct a.user_id)::integer
  from public.rp_record_boards b
  join public.exercises e on e.id=coalesce(b.exercise_id,
    (select r.exercise_id from public.rp_activities r where r.module_id=b.module_id and r.step='summit'))
  join public.exercise_attempts a on a.exercise_id=e.id
  join public.profiles p on p.id=a.user_id
  where b.id=p_board_id and e.is_available and a.is_completed and a.status='completed'
    and a.incorrect_answers=0 and a.correct_answers>=e.question_count
    and a.duration_ms>0 and a.completed_at is not null and lower(p.username) not in ('admin','adm');
$$;

-- Remove just the record component when a board no longer has two players.
-- Append the inverse event; never rewrite historical events or educational progress.
create function public.reconcile_uncontested_rp_records() returns void
language plpgsql security invoker set search_path = '' as $$
declare item record; changed boolean := false;
begin
  perform pg_advisory_xact_lock(728104);
  for item in select r.board_id,r.user_id,b.reward from public.rp_records r
    join public.rp_record_boards b on b.id=r.board_id
    where public.rp_record_participant_count(b.id)<2
  loop
    update public.rp_accounts set records=records-item.reward,base_reached_at=clock_timestamp() where user_id=item.user_id;
    if found then
      insert into public.rp_events(user_id,component,delta,source_key,metadata)
      values(item.user_id,'record',-item.reward,item.board_id,jsonb_build_object('reason','minimum_two_players'));
    end if;
    delete from public.rp_records where board_id=item.board_id;
    changed:=true;
  end loop;
  if changed then perform public.refresh_global_rp(); end if;
end;
$$;

create or replace function public.claim_rp_record(p_attempt_id uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare candidate public.rp_record_candidates; board public.rp_record_boards; attempt public.exercise_attempts; previous public.rp_records;
begin
  perform pg_advisory_xact_lock(728104);
  select * into candidate from public.rp_record_candidates where attempt_id=p_attempt_id;
  if not found or not candidate.verified or candidate.suspicious_reason is not null then return false; end if;
  select * into board from public.rp_record_boards where id=candidate.board_id;
  perform public.reconcile_uncontested_rp_records();
  if not board.enabled or public.rp_record_participant_count(board.id)<2 then return false; end if;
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


create function public.on_record_participant_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform public.reconcile_uncontested_rp_records();
  return null;
end;
$$;
create trigger record_participant_attempt_change after update or delete on public.exercise_attempts
for each statement execute function public.on_record_participant_change();
create trigger record_participant_profile_change after update or delete on public.profiles
for each statement execute function public.on_record_participant_change();

revoke all on function public.rp_record_participant_count(text),public.reconcile_uncontested_rp_records(),public.on_record_participant_change(),public.claim_rp_record(uuid) from public,anon,authenticated;
grant execute on function public.rp_record_participant_count(text),public.reconcile_uncontested_rp_records(),public.on_record_participant_change(),public.claim_rp_record(uuid) to service_role;
select public.reconcile_uncontested_rp_records();
