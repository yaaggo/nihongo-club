begin;
alter table public.profiles add column bio varchar(240) not null default '';
alter table public.profiles add column banner_url text;
alter table public.profiles add column avatar_frame text not null default 'crimson';

-- Private activity/presence records; public pages receive only aggregated summaries.
create table public.profile_activity_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_day date not null,
  primary key(user_id,activity_day)
);
create table public.profile_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
alter table public.profile_activity_days enable row level security;
alter table public.profile_presence enable row level security;
revoke all on public.profile_activity_days, public.profile_presence from public, anon, authenticated;
grant all on public.profile_activity_days, public.profile_presence to service_role;

create function public.on_profile_exercise_activity() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.status='completed' and new.completed_at is not null and new.correct_answers+new.incorrect_answers>0 then
    if tg_table_name='exercise_attempts' then
      if not new.is_completed then return new; end if;
    end if;
    insert into public.profile_activity_days(user_id,activity_day)
      values(new.user_id,(new.completed_at at time zone 'America/Bahia')::date) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger profile_exercise_day after insert or update on public.exercise_attempts for each row execute function public.on_profile_exercise_activity();
create trigger profile_challenge_day after insert or update on public.stage_challenge_attempts for each row execute function public.on_profile_exercise_activity();
create function public.on_profile_review_activity() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.completed_at is not null and new.correct_answers is not null then
    insert into public.profile_activity_days(user_id,activity_day)
      values(new.user_id,(new.completed_at at time zone 'America/Bahia')::date) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger profile_review_day after insert or update on public.rp_review_attempts for each row execute function public.on_profile_review_activity();

insert into public.profile_activity_days(user_id,activity_day)
select user_id,(completed_at at time zone 'America/Bahia')::date from public.exercise_attempts
  where is_completed and status='completed' and completed_at is not null and correct_answers+incorrect_answers>0
union
select user_id,(completed_at at time zone 'America/Bahia')::date from public.stage_challenge_attempts
  where status='completed' and completed_at is not null and correct_answers+incorrect_answers>0
union
select user_id,(completed_at at time zone 'America/Bahia')::date from public.rp_review_attempts
  where completed_at is not null and correct_answers is not null
on conflict do nothing;

create function public.profile_streak(p_user_id uuid,p_today date default ((now() at time zone 'America/Bahia')::date)) returns jsonb
language sql stable security invoker set search_path='' as $$
  with dates as (
    select activity_day,activity_day-row_number() over(order by activity_day)::integer as island
    from public.profile_activity_days where user_id=p_user_id and activity_day<=p_today
  ), runs as (select count(*)::integer as length,max(activity_day) as last_day from dates group by island)
  select jsonb_build_object('current',coalesce(max(length) filter(where last_day>=p_today-1),0),
    'longest',coalesce(max(length),0),'today',exists(select 1 from dates where activity_day=p_today)) from runs;
$$;
create function public.get_public_profile_stats(p_user_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
  with attempts as (
    select correct_answers as correct,incorrect_answers as incorrect from public.exercise_attempts
      where user_id=p_user_id and is_completed and status='completed' and completed_at is not null and correct_answers+incorrect_answers>0
    union all
    select correct_answers,incorrect_answers from public.stage_challenge_attempts
      where user_id=p_user_id and status='completed' and completed_at is not null and correct_answers+incorrect_answers>0
    union all
    select correct_answers,greatest(0,jsonb_array_length(questions)-correct_answers) from public.rp_review_attempts
      where user_id=p_user_id and completed_at is not null and correct_answers is not null
  ) select jsonb_build_object('exercises',count(*),'accuracy',case when coalesce(sum(correct+incorrect),0)>0 then round(sum(correct)*100.0/sum(correct+incorrect)) else 0 end,
    'streak',public.profile_streak(p_user_id)) from attempts;
$$;
create function public.touch_profile_presence(p_user_id uuid) returns void language sql security invoker set search_path='' as $$
  insert into public.profile_presence(user_id,last_seen_at) values(p_user_id,now())
  on conflict(user_id) do update set last_seen_at=excluded.last_seen_at
  where public.profile_presence.last_seen_at<now()-interval '45 seconds';
$$;
revoke all on function public.on_profile_exercise_activity(),public.on_profile_review_activity(),public.profile_streak(uuid,date),public.get_public_profile_stats(uuid),public.touch_profile_presence(uuid) from public,anon,authenticated;
grant execute on function public.on_profile_exercise_activity(),public.on_profile_review_activity(),public.profile_streak(uuid,date),public.get_public_profile_stats(uuid),public.touch_profile_presence(uuid) to service_role;

-- Profile photos and banners are intentionally public; writes stay on the authenticated server.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('profile-media','profile-media',true,524288,array['image/webp']) on conflict(id) do nothing;
commit;
