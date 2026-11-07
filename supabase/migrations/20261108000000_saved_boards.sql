begin;

-- Quadros salvos ("Meus quadros"): além das salas públicas (que somem quando esvaziam), cada pessoa pode ter até 4
-- quadros próprios cujo conteúdo fica guardado. O desenho vai como UM arquivo comprimido por quadro no bucket privado
-- `board-content` (só o servidor lê e grava); aqui fica só o tipo, quando foi salvo e o tamanho.
alter table public.boards
  add column kind text not null default 'public' check (kind in ('public', 'saved')),
  add column saved_at timestamptz,
  add column content_bytes integer not null default 0 check (content_bytes >= 0);

create index boards_saved_owner_idx on public.boards (owner_id, created_at desc) where kind = 'saved';
create index boards_public_active_idx on public.boards (last_active_at) where kind = 'public';

-- O limite de 4 por pessoa é garantido aqui também (duas abas criando ao mesmo tempo não passam do limite).
create or replace function public.enforce_saved_board_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'saved' then
    perform pg_advisory_xact_lock(hashtext('saved_boards:' || new.owner_id::text));
    if (select count(*) from public.boards where owner_id = new.owner_id and kind = 'saved' and id <> new.id) >= 4 then
      raise exception 'saved_board_limit' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.enforce_saved_board_limit() from public, anon, authenticated;

create trigger boards_saved_limit before insert or update of kind on public.boards
  for each row execute function public.enforce_saved_board_limit();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('board-content', 'board-content', false, 4194304, array['application/gzip'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

commit;
