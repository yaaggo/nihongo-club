begin;
alter table public.boards add column access_version integer not null default 0;
alter table public.boards add column content_version integer not null default 0;
alter table public.boards add column content_key text;
create table public.board_revisions(
  id uuid primary key,
  board_id uuid not null references public.boards(id) on delete cascade,
  version integer not null,
  writer_id uuid not null references public.profiles(id),
  storage_key text not null,
  digest text not null,
  bytes integer not null check(bytes between 0 and 4194304),
  created_at timestamptz not null default now(),
  unique(board_id,version)
);
create index board_revisions_writer_idx on public.board_revisions(writer_id);
alter table public.board_revisions enable row level security;
revoke all on public.board_revisions from public,anon,authenticated;
grant all on public.board_revisions to service_role;

create function public.join_board_room(p_board_id uuid,p_user_id uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare room public.boards;active_count integer;
begin
  select * into room from public.boards where id=p_board_id for update;
  if not found then return 'missing';end if;
  if p_user_id=any(room.banned) then return 'banned';end if;
  select count(*) into active_count from public.board_members where board_id=p_board_id and user_id<>p_user_id and last_seen_at>now()-interval '45 seconds';
  if active_count>=10 then return 'full';end if;
  insert into public.board_members(board_id,user_id,last_seen_at) values(p_board_id,p_user_id,now()) on conflict(board_id,user_id) do update set last_seen_at=now();
  update public.boards set last_active_at=now() where id=p_board_id;
  return 'ok';
end $$;

create function public.moderate_board_room(p_board_id uuid,p_owner_id uuid,p_action text,p_target_id uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare room public.boards;
begin
  select * into room from public.boards where id=p_board_id for update;
  if not found or room.owner_id<>p_owner_id or p_target_id=p_owner_id or p_action not in('mute','unmute','kick') then return false;end if;
  update public.boards set muted=case when p_action='mute' then array(select distinct unnest(room.muted||p_target_id)) when p_action='unmute' then array_remove(room.muted,p_target_id) else room.muted end,
    banned=case when p_action='kick' then array(select distinct unnest(room.banned||p_target_id)) else room.banned end,access_version=access_version+1 where id=p_board_id;
  if p_action='kick' then delete from public.board_members where board_id=p_board_id and user_id=p_target_id;end if;
  return true;
end $$;

create function public.commit_board_revision(p_board_id uuid,p_user_id uuid,p_expected_version integer,p_revision_id uuid,p_storage_key text,p_digest text,p_bytes integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare room public.boards;old public.board_revisions;saver uuid;next_version integer;pruned text[];
begin
  select * into room from public.boards where id=p_board_id for update;
  if not found or room.kind<>'saved' then return jsonb_build_object('error','missing');end if;
  if p_user_id=any(room.banned) or p_user_id=any(room.muted) then return jsonb_build_object('error','forbidden');end if;
  select * into old from public.board_revisions where id=p_revision_id;
  if found then
    if old.board_id<>p_board_id or old.writer_id<>p_user_id or old.digest<>p_digest then return jsonb_build_object('error','conflict');end if;
    return jsonb_build_object('version',old.version,'bytes',old.bytes,'savedAt',old.created_at);
  end if;
  if p_user_id<>room.owner_id then
    select user_id into saver from public.board_members where board_id=p_board_id and last_seen_at>now()-interval '45 seconds' and not(user_id=any(room.banned)) and not(user_id=any(room.muted)) order by(user_id=room.owner_id) desc,user_id limit 1;
    if saver is distinct from p_user_id then return jsonb_build_object('error','forbidden');end if;
  end if;
  if p_expected_version is distinct from room.content_version then return jsonb_build_object('error','conflict');end if;
  next_version:=room.content_version+1;
  if room.content_version=0 and room.saved_at is not null then
    insert into public.board_revisions(id,board_id,version,writer_id,storage_key,digest,bytes,created_at)
      values(gen_random_uuid(),p_board_id,0,room.owner_id,coalesce(room.content_key,room.id::text||'.json.gz'),'legacy',room.content_bytes,room.saved_at) on conflict(board_id,version) do nothing;
  end if;
  insert into public.board_revisions(id,board_id,version,writer_id,storage_key,digest,bytes) values(p_revision_id,p_board_id,next_version,p_user_id,p_storage_key,p_digest,p_bytes);
  update public.boards set content_version=next_version,content_key=p_storage_key,content_bytes=p_bytes,saved_at=now() where id=p_board_id;
  with removed as(delete from public.board_revisions where id in(select id from public.board_revisions where board_id=p_board_id order by version desc offset 10) returning storage_key)select array_agg(storage_key) into pruned from removed;
  return jsonb_build_object('version',next_version,'bytes',p_bytes,'savedAt',now(),'prunedKeys',coalesce(pruned,'{}'));
end $$;
revoke all on function public.join_board_room(uuid,uuid),public.moderate_board_room(uuid,uuid,text,uuid),public.commit_board_revision(uuid,uuid,integer,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.join_board_room(uuid,uuid),public.moderate_board_room(uuid,uuid,text,uuid),public.commit_board_revision(uuid,uuid,integer,uuid,text,text,integer) to service_role;

-- Non-exposed membership helper. JWTs are scoped to one room, one epoch and one sender.
create schema if not exists app_private;
grant usage on schema app_private to authenticated;
create function app_private.board_channel_access(p_topic text,p_sending boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();claims jsonb:=auth.jwt();room public.boards;
begin
  if uid is null or split_part(p_topic,':',1)<>'board' or split_part(p_topic,':',5)<>'' then return false;end if;
  select * into room from public.boards where id::text=split_part(p_topic,':',2);
  if not found or room.id::text is distinct from claims->>'board_id' or room.access_version::text is distinct from split_part(p_topic,':',3) or room.access_version::text is distinct from claims->>'board_epoch' or uid=any(room.banned) then return false;end if;
  if not exists(select 1 from public.auth_sessions where id::text=claims->>'session_id' and user_id=uid and expires_at>now()) then return false;end if;
  if not exists(select 1 from public.board_members where board_id=room.id and user_id=uid and last_seen_at>now()-interval '45 seconds') then return false;end if;
  return not p_sending or(split_part(p_topic,':',4)=uid::text and not(uid=any(room.muted)));
end $$;
revoke all on function app_private.board_channel_access(text,boolean) from public,anon;
grant execute on function app_private.board_channel_access(text,boolean) to authenticated;
create policy nihongo_board_receive on realtime.messages for select to authenticated using(extension='broadcast' and app_private.board_channel_access(realtime.topic(),false));
create policy nihongo_board_send on realtime.messages for insert to authenticated with check(extension='broadcast' and app_private.board_channel_access(realtime.topic(),true));
commit;
