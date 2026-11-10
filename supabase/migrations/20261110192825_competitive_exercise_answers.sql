begin;
create function public.commit_exercise_answer(p_attempt_id uuid,p_user_id uuid,p_question_id text,p_value text,p_correct boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare session_data jsonb;answers jsonb;old jsonb;question jsonb;answer jsonb;
begin
  select payload into session_data from public.active_attempt_sessions where attempt_id=p_attempt_id and user_id=p_user_id and kind='exercise' and expires_at>now() for update;
  if session_data is null or session_data->>'competitive' is distinct from 'true' then raise exception 'invalid_session';end if;
  answers:=coalesce(session_data->'submittedAnswers','[]'::jsonb);
  select item into old from jsonb_array_elements(answers)item where item->>'questionId'=p_question_id;
  if old is not null then
    if old->>'selectedOption' is distinct from p_value then raise exception 'already_answered';end if;
    return jsonb_build_object('isCorrect',old->'isCorrect','correctAnswer',old->'correctAnswer');
  end if;
  question:=session_data->'questions'->jsonb_array_length(answers);
  if question is null or question->>'id' is distinct from p_question_id or char_length(p_value)>4096 then raise exception 'invalid_question';end if;
  answer:=jsonb_build_object('questionId',p_question_id,'selectedOption',p_value,'isCorrect',p_correct,'correctAnswer',question->>'correctAnswer');
  update public.active_attempt_sessions set payload=jsonb_set(jsonb_set(session_data,'{submittedAnswers}',answers||jsonb_build_array(answer)),'{lastAnswerAt}',to_jsonb(clock_timestamp())) where attempt_id=p_attempt_id;
  return jsonb_build_object('isCorrect',p_correct,'correctAnswer',question->>'correctAnswer');
end $$;
revoke all on function public.commit_exercise_answer(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.commit_exercise_answer(uuid,uuid,text,text,boolean) to service_role;
commit;
