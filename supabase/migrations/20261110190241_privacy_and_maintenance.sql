begin;
-- All app reads of these records already go through the authenticated server.
revoke all on public.users,public.profiles,public.exercise_attempts,public.stage_challenge_attempts,public.module_step_progress,public.writing_drawings,public.user_character_mnemonics,public.view_exercise_leaderboard,public.view_stage_challenge_leaderboard from public,anon,authenticated;
-- Published teaching content remains readable, with no unnecessary write privileges.
revoke all on public.stages,public.modules,public.characters,public.exercises,public.stage_challenges,public.module_journey_configs from public,anon,authenticated;
grant select on public.stages,public.modules,public.characters,public.exercises,public.stage_challenges,public.module_journey_configs to anon,authenticated;

create index if not exists board_members_user_idx on public.board_members(user_id);
create index if not exists rp_modules_track_idx on public.rp_modules(track_id);
create index if not exists rp_record_boards_exercise_idx on public.rp_record_boards(exercise_id);
create index if not exists rp_record_boards_module_idx on public.rp_record_boards(module_id);
create index if not exists rp_record_candidates_board_idx on public.rp_record_candidates(board_id);
create index if not exists rp_records_attempt_idx on public.rp_records(attempt_id);
create index if not exists word_flashcard_stats_word_idx on public.word_flashcard_stats(word_id);

create function public.run_app_maintenance(p_batch integer default 1000) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare attempts_count integer; sessions_count integer; limits_count integer;
begin
  if p_batch not between 1 and 10000 then raise exception 'invalid_batch';end if;
  delete from public.active_attempt_sessions where attempt_id in(select attempt_id from public.active_attempt_sessions where expires_at<now()-interval '1 day' order by expires_at limit p_batch);
  get diagnostics attempts_count=row_count;
  delete from public.auth_sessions where id in(select id from public.auth_sessions where expires_at<now() order by expires_at limit p_batch);
  get diagnostics sessions_count=row_count;
  delete from public.auth_rate_limits where key in(select key from public.auth_rate_limits where expires_at<now()-interval '1 day' order by expires_at limit p_batch);
  get diagnostics limits_count=row_count;
  return jsonb_build_object('attemptSessions',attempts_count,'authSessions',sessions_count,'rateLimits',limits_count);
end $$;
revoke all on function public.run_app_maintenance(integer) from public,anon,authenticated;
grant execute on function public.run_app_maintenance(integer) to service_role;
-- If Cron is enabled, schedule bounded maintenance. Otherwise the deployment guide gives a manual invocation.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('nihongoclimb-maintenance','*/30 * * * *','select public.run_app_maintenance(1000)');
  end if;
end $$;
commit;
