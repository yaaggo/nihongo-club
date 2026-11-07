import { randomUUID } from 'node:crypto';
import { supabase } from '@/lib/db/client';
import { MAX_PEOPLE, type BoardUser } from './types';

/** Quanto tempo sem sinal até a pessoa deixar de contar como "presente". */
export const MEMBER_TTL_MS = 45_000;
/** Sala recém-criada aparece na lista mesmo antes do primeiro sinal de presença. */
export const NEW_ROOM_GRACE_MS = 90_000;
/** Sala sem ninguém por tanto tempo é apagada. */
export const IDLE_DELETE_MS = 30 * 60_000;
export const MAX_NAME = 40;

export interface BoardSummary {
  id: string; name: string; createdAt: string;
  owner: BoardUser; members: BoardUser[]; count: number; full: boolean;
}
export interface BoardDetails { id: string; name: string; owner: BoardUser; banned: string[]; muted: string[] }
export type JoinResult = { ok: true } | { ok: false; reason: 'missing' | 'banned' | 'full' };

interface MemoryBoard { id: string; name: string; owner: BoardUser; banned: string[]; muted: string[]; createdAt: number; lastActiveAt: number; members: Map<string, { user: BoardUser; seen: number }> }
const memory = globalThis as typeof globalThis & { __nihongoBoards?: Map<string, MemoryBoard> };
const rooms = () => (memory.__nihongoBoards ??= new Map());

export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= MAX_NAME ? name : null;
}

type ProfileRow = { id: string; display_name: string | null; username: string; avatar_url: string | null };
const toUser = (row: ProfileRow): BoardUser => ({ id: row.id, name: row.display_name || row.username, avatar: row.avatar_url });

async function profilesById(ids: string[]): Promise<Map<string, BoardUser>> {
  const out = new Map<string, BoardUser>();
  if (!ids.length || !supabase) return out;
  const { data, error } = await supabase.from('profiles').select('id, display_name, username, avatar_url').in('id', [...new Set(ids)]);
  if (error) throw new Error('Não foi possível carregar as pessoas.');
  for (const row of (data ?? []) as ProfileRow[]) out.set(row.id, toUser(row));
  return out;
}

export async function createBoard(owner: BoardUser, name: string): Promise<string> {
  if (!supabase) {
    const id = randomUUID(), now = Date.now();
    rooms().set(id, { id, name, owner, banned: [], muted: [], createdAt: now, lastActiveAt: now, members: new Map() });
    return id;
  }
  const { data, error } = await supabase.from('boards').insert({ name, owner_id: owner.id }).select('id').single();
  if (error || !data) throw new Error('Não foi possível criar o quadro.');
  return data.id as string;
}

/** Quadros com gente (ou recém-criados), do mais novo para o mais antigo. Apaga de passagem os abandonados. */
export async function listBoards(): Promise<BoardSummary[]> {
  const now = Date.now();
  const alive = (createdAt: number, members: BoardUser[]) => members.length > 0 || now - createdAt < NEW_ROOM_GRACE_MS;

  if (!supabase) {
    const out: BoardSummary[] = [];
    for (const [id, room] of rooms()) {
      if (now - room.lastActiveAt > IDLE_DELETE_MS) { rooms().delete(id); continue; }
      const members = [...room.members.values()].filter((m) => now - m.seen < MEMBER_TTL_MS).map((m) => m.user);
      if (alive(room.createdAt, members)) out.push({ id, name: room.name, createdAt: new Date(room.createdAt).toISOString(), owner: room.owner, members, count: members.length, full: members.length >= MAX_PEOPLE });
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  await supabase.from('boards').delete().lt('last_active_at', new Date(now - IDLE_DELETE_MS).toISOString());
  const { data: boards, error } = await supabase.from('boards').select('id, name, owner_id, created_at').order('created_at', { ascending: false }).limit(60);
  if (error) throw new Error('Não foi possível listar os quadros.');
  if (!boards?.length) return [];
  const { data: seen, error: membersError } = await supabase.from('board_members').select('board_id, user_id')
    .in('board_id', boards.map((b) => b.id as string)).gt('last_seen_at', new Date(now - MEMBER_TTL_MS).toISOString());
  if (membersError) throw new Error('Não foi possível listar os quadros.');
  const people = await profilesById([...boards.map((b) => b.owner_id as string), ...(seen ?? []).map((m) => m.user_id as string)]);
  const out: BoardSummary[] = [];
  for (const board of boards) {
    const members = (seen ?? []).filter((m) => m.board_id === board.id).map((m) => people.get(m.user_id as string)).filter((u): u is BoardUser => !!u);
    const owner = people.get(board.owner_id as string);
    if (!owner || !alive(Date.parse(board.created_at as string), members)) continue;
    out.push({ id: board.id as string, name: board.name as string, createdAt: board.created_at as string, owner, members, count: members.length, full: members.length >= MAX_PEOPLE });
  }
  return out;
}

export async function getBoard(id: string): Promise<BoardDetails | null> {
  if (!supabase) {
    const room = rooms().get(id);
    return room ? { id, name: room.name, owner: room.owner, banned: [...room.banned], muted: [...room.muted] } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase.from('boards').select('id, name, owner_id, banned, muted').eq('id', id).maybeSingle();
  if (error) throw new Error('Não foi possível abrir o quadro.');
  if (!data) return null;
  const owner = (await profilesById([data.owner_id as string])).get(data.owner_id as string);
  return owner ? { id, name: data.name as string, owner, banned: (data.banned ?? []) as string[], muted: (data.muted ?? []) as string[] } : null;
}

/** Entrar/renovar a presença. Recusa quem foi expulso e salas cheias (a lotação conta só quem tem sinal recente). */
export async function joinBoard(id: string, user: BoardUser): Promise<JoinResult> {
  const now = Date.now();
  if (!supabase) {
    const room = rooms().get(id);
    if (!room) return { ok: false, reason: 'missing' };
    if (room.banned.includes(user.id)) return { ok: false, reason: 'banned' };
    const active = [...room.members.entries()].filter(([, m]) => now - m.seen < MEMBER_TTL_MS);
    if (!active.some(([key]) => key === user.id) && active.length >= MAX_PEOPLE) return { ok: false, reason: 'full' };
    room.members.set(user.id, { user, seen: now }); room.lastActiveAt = now;
    return { ok: true };
  }
  const board = await getBoard(id);
  if (!board) return { ok: false, reason: 'missing' };
  if (board.banned.includes(user.id)) return { ok: false, reason: 'banned' };
  const { data: active, error } = await supabase.from('board_members').select('user_id').eq('board_id', id).gt('last_seen_at', new Date(now - MEMBER_TTL_MS).toISOString());
  if (error) throw new Error('Não foi possível entrar no quadro.');
  if (!(active ?? []).some((m) => m.user_id === user.id) && (active ?? []).length >= MAX_PEOPLE) return { ok: false, reason: 'full' };
  const stamp = new Date(now).toISOString();
  const [member, board2] = await Promise.all([
    supabase.from('board_members').upsert({ board_id: id, user_id: user.id, last_seen_at: stamp }),
    supabase.from('boards').update({ last_active_at: stamp }).eq('id', id),
  ]);
  if (member.error || board2.error) throw new Error('Não foi possível entrar no quadro.');
  return { ok: true };
}

export async function leaveBoard(id: string, userId: string): Promise<void> {
  if (!supabase) { rooms().get(id)?.members.delete(userId); return; }
  await supabase.from('board_members').delete().eq('board_id', id).eq('user_id', userId);
}

export type Moderation = 'mute' | 'unmute' | 'kick';
/** Só o dono modifica; o dono não pode ser alvo. Expulsar também silencia a presença na lista. */
export async function moderateBoard(id: string, ownerId: string, action: Moderation, targetId: string): Promise<boolean> {
  const board = await getBoard(id);
  if (!board || board.owner.id !== ownerId || targetId === ownerId) return false;
  const muted = new Set(board.muted), banned = new Set(board.banned);
  if (action === 'mute') muted.add(targetId);
  if (action === 'unmute') muted.delete(targetId);
  if (action === 'kick') banned.add(targetId);
  if (!supabase) {
    const room = rooms().get(id)!;
    room.muted = [...muted]; room.banned = [...banned];
    if (action === 'kick') room.members.delete(targetId);
    return true;
  }
  const { error } = await supabase.from('boards').update({ muted: [...muted], banned: [...banned] }).eq('id', id);
  if (error) throw new Error('Não foi possível aplicar a ação.');
  if (action === 'kick') await leaveBoard(id, targetId);
  return true;
}

export async function deleteBoard(id: string, ownerId: string): Promise<boolean> {
  const board = await getBoard(id);
  if (!board || board.owner.id !== ownerId) return false;
  if (!supabase) return rooms().delete(id);
  const { error } = await supabase.from('boards').delete().eq('id', id);
  if (error) throw new Error('Não foi possível encerrar o quadro.');
  return true;
}
