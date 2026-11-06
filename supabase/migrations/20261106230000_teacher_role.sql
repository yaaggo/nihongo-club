begin;

-- Cargos: 'student' (padrão) e 'teacher' (professor). Professor usa o site normalmente, mas não participa de nenhuma classificação:
-- não aparece nos rankings (global, de exercícios, de desafios e de recordes), não ganha RP e não entra em duelos.
-- Quem define o cargo é o administrador (painel admin → Cargos); o cadastro sempre cria alunos.
alter table public.profiles add column role text not null default 'student' check (role in ('student','teacher'));

-- Rankings de exercícios e desafios (mesmas views de antes, agora sem professores).
create or replace view public.view_exercise_leaderboard with (security_invoker = true) as
with ranked_attempts as (
  select ea.exercise_id, ea.user_id, p.username, p.display_name, p.avatar_url, ea.duration_ms, ea.correct_answers, ea.incorrect_answers, ea.completed_at,
    row_number() over (partition by ea.exercise_id, ea.user_id order by ea.duration_ms, ea.completed_at) as rn
  from public.exercise_attempts ea join public.profiles p on p.id = ea.user_id
  where ea.is_completed = true and ea.duration_ms is not null and ea.incorrect_answers = 0
    and lower(p.username::text) <> 'admin' and p.id <> '00000000-0000-0000-0000-000000000001'::uuid and p.role = 'student'
)
select exercise_id, user_id, username, display_name, avatar_url, duration_ms, correct_answers, incorrect_answers, completed_at,
  dense_rank() over (partition by exercise_id order by duration_ms, completed_at) as rank_position
from ranked_attempts where rn = 1;

create or replace view public.view_stage_challenge_leaderboard with (security_invoker = true) as
with ranked_challenges as (
  select sca.challenge_id, sca.user_id, p.username, p.display_name, p.avatar_url, sca.correct_answers, sca.incorrect_answers, sca.duration_ms, sca.completed_at,
    row_number() over (partition by sca.challenge_id, sca.user_id order by sca.correct_answers desc, sca.duration_ms, sca.completed_at) as rn
  from public.stage_challenge_attempts sca join public.profiles p on p.id = sca.user_id
  where sca.status::text = 'completed' and lower(p.username::text) <> 'admin' and p.id <> '00000000-0000-0000-0000-000000000001'::uuid and p.role = 'student'
)
select challenge_id, user_id, username, display_name, avatar_url, correct_answers, incorrect_answers, duration_ms, completed_at,
  dense_rank() over (partition by challenge_id order by correct_answers desc, duration_ms, completed_at) as rank_position
from ranked_challenges where rn = 1;

-- Classificação global (a regra de 1 RP continua valendo).
create or replace view public.view_global_ranking with (security_invoker = true) as
select a.user_id, a.fixed_earned, a.fixed_locked, a.competitive, a.records, a.global_bonus, a.base_rp, a.total_rp, a.base_reached_at, a.recovery_state,
  p.username, p.display_name, p.avatar_url,
  case when a.base_rp >= 1 then row_number() over (partition by (a.base_rp >= 1) order by a.base_rp desc, a.fixed_earned desc, a.base_reached_at, a.user_id) end as rank_position,
  a.review_held
from public.rp_accounts a join public.profiles p on p.id = a.user_id
where lower(p.username::text) not in ('admin', 'adm') and p.role = 'student';

-- Funções de RP: onde o código exclui as contas administrativas pelo nome, passa a excluir também professores.
-- (Reescreve a definição que já está no banco, trocando só o trecho do filtro, para não copiar corpos longos de função.)
do $$
declare f record; old_def text; new_def text;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.proname in ('refresh_global_rp', 'sync_module_rp', 'claim_rp_record', 'rp_record_participant_count') loop
    old_def := pg_get_functiondef(f.oid);
    new_def := regexp_replace(old_def, 'lower\(p\.username\) not in \(''admin'',''adm''\)', '(lower(p.username) not in (''admin'',''adm'') and p.role = ''student'')', 'g');
    new_def := regexp_replace(new_def, 'lower\(username\) not in \(''admin'',''adm''\)', '(lower(username) not in (''admin'',''adm'') and role = ''student'')', 'g');
    new_def := regexp_replace(new_def, 'lower\(username\) in \(''admin'',''adm''\)', '(lower(username) in (''admin'',''adm'') or role <> ''student'')', 'g');
    if new_def = old_def then raise exception 'Função % não tinha o filtro esperado', f.proname; end if;
    execute new_def;
  end loop;
end $$;

-- Quem já tinha Top 3 e virar professor perde o bônus na hora (o código chama refresh_global_rp ao mudar o cargo).
commit;
