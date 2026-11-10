begin;

alter table public.users add column username_normalized text generated always as (lower(username)) stored;
create unique index users_username_normalized_idx on public.users(username_normalized);

create table public.auth_sessions (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index auth_sessions_user_idx on public.auth_sessions(user_id);
create index auth_sessions_expiry_idx on public.auth_sessions(expires_at);
alter table public.auth_sessions enable row level security;
revoke all on public.auth_sessions from public, anon, authenticated;
grant all on public.auth_sessions to service_role;

create table public.auth_rate_limits (
  key text primary key,
  hits integer not null check(hits > 0),
  expires_at timestamptz not null
);
create index auth_rate_limits_expiry_idx on public.auth_rate_limits(expires_at);
alter table public.auth_rate_limits enable row level security;
revoke all on public.auth_rate_limits from public, anon, authenticated;
grant all on public.auth_rate_limits to service_role;

create function public.register_account(p_username text, p_password_hash text, p_display_name text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare account_id uuid := gen_random_uuid(); result jsonb;
begin
  p_username := btrim(p_username);
  p_display_name := btrim(p_display_name);
  if p_username !~ '^[a-zA-Z0-9_]{3,20}$' or lower(p_username) in ('admin','adm')
    or p_username is null or p_display_name is null or char_length(p_display_name) not between 2 and 50
    or p_password_hash is null or p_password_hash !~ '^[a-f0-9]{32}:[a-f0-9]{128}$' then
    raise exception 'invalid_account' using errcode = '22023';
  end if;
  insert into public.users(id,username,password_hash,internal_email)
    values(account_id,p_username,p_password_hash,lower(p_username)||'@nihongo.local');
  insert into public.profiles(id,username,display_name) values(account_id,p_username,p_display_name);
  select to_jsonb(p) into result from public.profiles p where id=account_id;
  return result;
end $$;

create function public.open_auth_session(p_id uuid,p_user_id uuid,p_expected_hash text,p_expires_at timestamptz) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare current_hash text;
begin
  select password_hash into current_hash from public.users where id=p_user_id for update;
  if current_hash is null or current_hash is distinct from p_expected_hash then return false; end if;
  if p_expires_at <= now() or p_expires_at > now()+interval '31 days' then raise exception 'invalid_session_expiry'; end if;
  insert into public.auth_sessions(id,user_id,expires_at) values(p_id,p_user_id,p_expires_at);
  return true;
end $$;

create function public.change_account_password(p_user_id uuid,p_new_hash text,p_expected_hash text default null) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare current_hash text;
begin
  select password_hash into current_hash from public.users where id=p_user_id for update;
  if current_hash is null or (p_expected_hash is not null and current_hash is distinct from p_expected_hash) then return false; end if;
  if p_new_hash is null or p_new_hash !~ '^[a-f0-9]{32}:[a-f0-9]{128}$' then raise exception 'invalid_password_hash'; end if;
  update public.users set password_hash=p_new_hash, updated_at=clock_timestamp() where id=p_user_id;
  delete from public.auth_sessions where user_id=p_user_id;
  return true;
end $$;

create function public.take_auth_rate_limit(p_key text,p_limit integer,p_window_seconds integer) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare bucket public.auth_rate_limits; stamp timestamptz := clock_timestamp();
begin
  if p_key !~ '^[a-f0-9]{64}$' or p_limit not between 1 and 1000 or p_window_seconds not between 1 and 86400 then raise exception 'invalid_rate_limit'; end if;
  insert into public.auth_rate_limits as current(key,hits,expires_at) values(p_key,1,stamp+make_interval(secs=>p_window_seconds))
  on conflict(key) do update set
    hits=case when current.expires_at<=stamp then 1 else least(current.hits+1,1001) end,
    expires_at=case when current.expires_at<=stamp then excluded.expires_at else current.expires_at end
  returning * into bucket;
  return jsonb_build_object('allowed',bucket.hits<=p_limit,'retryAfter',greatest(1,ceil(extract(epoch from bucket.expires_at-stamp))::integer));
end $$;

revoke all on function public.register_account(text,text,text),public.open_auth_session(uuid,uuid,text,timestamptz),public.change_account_password(uuid,text,text),public.take_auth_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.register_account(text,text,text),public.open_auth_session(uuid,uuid,text,timestamptz),public.change_account_password(uuid,text,text),public.take_auth_rate_limit(text,integer,integer) to service_role;

-- Disable only the known migration credential; retain the account and all learning data.
-- Set a new password interactively with npm run admin:password after applying this migration.
update public.users set password_hash='!password-setup-required',updated_at=clock_timestamp()
where lower(username) in ('admin','adm') and password_hash='a1b2c3d4e5f67890123456789abcdef0:af4c9f2ff5db7b36e6f3f373a33de35f76ef1c772dc2adc95858b90a7c7bd0e5168b6b88cc18639427ba568fcddc2a4674c178939ce4d8700647ffe152c0bb29';

commit;
