begin;

-- Só participa do ranking global (posição, total e Top 10) quem tem pelo menos 1 RP base.
-- Quem ainda não pontuou continua tendo conta e elo (Bronze I, 0 RP) e consulta o próprio estado, mas sem posição.
-- Mesma ordenação de antes; as posições passam a contar só os participantes elegíveis.
create or replace view public.view_global_ranking with(security_invoker=true) as
select a.user_id,a.fixed_earned,a.fixed_locked,a.competitive,a.records,a.global_bonus,a.base_rp,a.total_rp,a.base_reached_at,a.recovery_state,
  p.username,p.display_name,p.avatar_url,
  case when a.base_rp>=1 then row_number() over(partition by (a.base_rp>=1) order by a.base_rp desc,a.fixed_earned desc,a.base_reached_at,a.user_id) end as rank_position,
  a.review_held
from public.rp_accounts a join public.profiles p on p.id=a.user_id
where lower(p.username::text) not in ('admin','adm');

create or replace function public.get_global_ranking(p_user_id uuid, p_page integer default 1) returns jsonb
language plpgsql set search_path = '' as $$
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
    'total',(select count(*) from ranked where rank_position is not null),'page',greatest(1,least(p_page,100000))) into snapshot;
  return snapshot;
end;
$$;

-- Último elo cuja subida a pessoa já viu (a tela de comemoração aparece uma vez por subida, em qualquer aparelho).
create table public.profile_rank_seen (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  rank_index smallint not null default 0 check (rank_index >= 0),
  updated_at timestamptz not null default now()
);
alter table public.profile_rank_seen enable row level security;
revoke all on public.profile_rank_seen from public, anon, authenticated;
grant all on public.profile_rank_seen to service_role;

commit;
