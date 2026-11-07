begin;

-- Desafio final (etapa summit): aprovação com 90% de acerto (correct_answers * 10 >= question_count * 9) para avançar e ganhar RP.
-- As demais etapas continuam exigindo 100%. Ranking de tempo, recordes e recuperação de revisão continuam exigindo 100% (não mexe em
-- claim_rp_record, rp_record_participant_count, on_final_review_recovery nem nas views de ranking).
-- Reescreve as definições que já estão no banco trocando só o trecho do critério (falha se não encontrar o trecho esperado).
do $$
declare old_def text; new_def text;
begin
  -- 1) Ganho de RP: a prova de uma atividade com exercício agora aceita o summit com 90%.
  old_def := pg_get_functiondef('public.sync_module_rp(uuid,text)'::regprocedure);
  new_def := replace(old_def, 'e.incorrect_answers=0 and e.correct_answers>=ex.question_count',
    '((e.incorrect_answers=0 and e.correct_answers>=ex.question_count) or (a.step=''summit'' and e.correct_answers*10>=ex.question_count*9))');
  if new_def = old_def and position('a.step=''summit'' and e.correct_answers*10' in old_def) = 0 then raise exception 'sync_module_rp não tinha o critério esperado'; end if;
  if new_def <> old_def then execute new_def; end if;   -- já aplicada: não faz nada (a migração é idempotente)

  -- 2) Gatilho: tentativa com erros também é avaliada quando o exercício é um desafio final (o resto continua ignorando tentativas com erro).
  old_def := pg_get_functiondef('public.on_learning_rp()'::regprocedure);
  new_def := replace(old_def, 'if not new.is_completed or new.incorrect_answers<>0 then return new; end if;',
    'if not new.is_completed or (new.incorrect_answers<>0 and not exists(select 1 from public.rp_activities where exercise_id=new.exercise_id and step=''summit'')) then return new; end if;');
  if new_def = old_def and position('step=''summit'')) then return new' in old_def) = 0 then raise exception 'on_learning_rp não tinha o critério esperado'; end if;
  if new_def <> old_def then execute new_def; end if;
end $$;

-- Quem já fez um desafio final com 90% a 99% desde a mudança de regra recebe o RP que faltava (idempotente: nunca paga duas vezes).
do $$
declare item record;
begin
  for item in select distinct a.user_id, ra.module_id
    from public.exercise_attempts a join public.exercises e on e.id = a.exercise_id
    join public.rp_activities ra on ra.exercise_id = a.exercise_id and ra.step = 'summit'
    where a.is_completed and a.status = 'completed' and a.incorrect_answers <> 0 and a.correct_answers * 10 >= e.question_count * 9 loop
    perform public.sync_module_rp(item.user_id, item.module_id);
  end loop;
end $$;

commit;
