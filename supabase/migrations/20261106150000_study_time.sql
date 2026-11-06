begin;

-- Tempo de estudo por pessoa e por dia (fuso America/Bahia, igual à sequência de dias). Dados privados:
-- só o servidor lê/escreve; o perfil público recebe apenas o total agregado.
create table public.profile_study_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_day date not null,
  seconds integer not null default 0 check (seconds >= 0),
  primary key (user_id, activity_day)
);
-- Último envio de cada pessoa: limita o crédito ao tempo real decorrido (ninguém soma mais segundos que existem).
create table public.profile_study_cursor (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_tick_at timestamptz not null default now()
);
alter table public.profile_study_days enable row level security;
alter table public.profile_study_cursor enable row level security;
revoke all on public.profile_study_days, public.profile_study_cursor from public, anon, authenticated;
grant all on public.profile_study_days, public.profile_study_cursor to service_role;

-- Espelha creditedSeconds() de src/lib/profile/study.ts: até 125 s por envio, nunca mais que o tempo desde o envio
-- anterior (+2 s de folga); o primeiro envio vale no máximo 60 s. Retorna os segundos creditados.
create function public.record_study_time(p_user_id uuid, p_seconds integer) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_prev timestamptz;
  v_credit integer := least(greatest(coalesce(p_seconds, 0), 0), 125);
begin
  select last_tick_at into v_prev from public.profile_study_cursor where user_id = p_user_id for update;
  insert into public.profile_study_cursor(user_id, last_tick_at) values (p_user_id, now())
    on conflict (user_id) do update set last_tick_at = excluded.last_tick_at;
  if v_prev is null then v_credit := least(v_credit, 60);
  else v_credit := least(v_credit, ceil(extract(epoch from now() - v_prev))::integer + 2);
  end if;
  if v_credit > 0 then
    insert into public.profile_study_days(user_id, activity_day, seconds)
      values (p_user_id, (now() at time zone 'America/Bahia')::date, v_credit)
      on conflict (user_id, activity_day) do update set seconds = public.profile_study_days.seconds + excluded.seconds;
  end if;
  return v_credit;
end;
$$;

create function public.get_study_seconds(p_user_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total', coalesce(sum(seconds), 0)::bigint,
    'today', coalesce(sum(seconds) filter (where activity_day = (now() at time zone 'America/Bahia')::date), 0)::bigint)
  from public.profile_study_days where user_id = p_user_id;
$$;

revoke all on function public.record_study_time(uuid, integer), public.get_study_seconds(uuid) from public, anon, authenticated;
grant execute on function public.record_study_time(uuid, integer), public.get_study_seconds(uuid) to service_role;
commit;
