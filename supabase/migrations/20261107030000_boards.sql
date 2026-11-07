begin;

-- Quadros colaborativos: só as SALAS ficam no servidor (nome, dono, quem foi expulso ou silenciado e quem está presente).
-- O desenho em si NÃO é guardado: viaja em tempo real entre as pessoas da sala e quem quiser salva em PDF.
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  banned uuid[] not null default '{}',
  muted uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

-- Quem está na sala agora: cada pessoa renova o "visto por último" a cada ~20 s enquanto estiver com o quadro aberto.
create table public.board_members (
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index board_members_seen_idx on public.board_members (board_id, last_seen_at);
create index boards_active_idx on public.boards (last_active_at);

alter table public.boards enable row level security;
alter table public.board_members enable row level security;
revoke all on public.boards, public.board_members from public, anon, authenticated;
grant all on public.boards, public.board_members to service_role;

commit;
