import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { createTtlCache } from '@/lib/cache/ttl';
import { duelRecords, completedDuelModules } from '@/lib/duels/service';
import { rankingPage } from './service';

/** Quadros de classificação além do geral (por RP): Duelo (vitórias) e Estudos (módulos concluídos). */
export type BoardId = 'geral' | 'duelo' | 'estudos';
export const BOARD_IDS: readonly BoardId[] = ['geral', 'duelo', 'estudos'];
export const BOARD_PAGE_SIZE = 10;
export const boardId = (value: unknown): BoardId => (BOARD_IDS as readonly unknown[]).includes(value) ? value as BoardId : 'geral';

export interface BoardEntry {
  user_id: string; username: string; display_name: string; avatar_url: string | null;
  /** Número principal: vitórias (Duelo) ou módulos concluídos (Estudos). */
  value: number;
  /** Detalhe/desempate: derrotas (Duelo) ou exercícios feitos (Estudos). */
  secondary: number;
  position: number;
}
export interface BoardSnapshot { entries: BoardEntry[]; personal: BoardEntry | null; total: number; page: number }

interface Person { id: string; username: string; display_name: string; avatar_url: string | null }

/** Quem participa dos quadros: alunos, sem a conta administrativa e sem professores (mesma regra do ranking global). */
async function students(): Promise<Person[]> {
  const isStudent = (p: { username: string; role?: string | null }) => !['admin', 'adm'].includes(p.username.toLowerCase()) && !p.username.startsWith('demo_') && (p.role ?? 'student') === 'student';
  if (!supabase) {
    const { localDb } = await import('@/lib/db');
    return [...localDb.profiles.values()].filter(isStudent).map((p) => ({ id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url }));
  }
  const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,role');
  if (error) throw new Error(error.message);
  return ((data ?? []) as (Person & { role?: string })[]).filter(isStudent);
}

async function loadModulesAndExercises(people: Person[]): Promise<Map<string, { modules: number; exercises: number }>> {
  const stats = new Map<string, { modules: number; exercises: number }>(people.map((p) => [p.id, { modules: 0, exercises: 0 }]));
  if (!supabase) {
    const { localDb } = await import('@/lib/db');
    const content = await getContent();
    for (const person of people) {
      const entry = stats.get(person.id)!;
      entry.modules = (await completedDuelModules(person.id, content)).length;
      entry.exercises = new Set([...localDb.exerciseAttempts.values()].filter((a) => a.user_id === person.id && a.is_completed && a.status === 'completed').map((a) => a.exercise_id)).size;
    }
    return stats;
  }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('rp_module_completions').select('user_id,module_id').order('user_id').order('module_id').range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { user_id: string }[]) { const e = stats.get(row.user_id); if (e) e.modules++; }
    if ((data?.length ?? 0) < 1000) break;
  }
  const seen = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('exercise_attempts').select('id,user_id,exercise_id').eq('is_completed', true).eq('status', 'completed').order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { user_id: string; exercise_id: string }[]) {
      const key = `${row.user_id}|${row.exercise_id}`;
      const e = stats.get(row.user_id);
      if (e && !seen.has(key)) { seen.add(key); e.exercises++; }
    }
    if ((data?.length ?? 0) < 1000) break;
  }
  return stats;
}

/** Ordena e numera: maior valor primeiro; empate pelo desempate e, por fim, pelo nome (estável). */
export function rankBoard(rows: Omit<BoardEntry, 'position'>[]): BoardEntry[] {
  return rows.filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value || b.secondary - a.secondary || a.display_name.localeCompare(b.display_name) || a.user_id.localeCompare(b.user_id))
    .map((r, index) => ({ ...r, position: index + 1 }));
}

async function buildBoard(id: 'duelo' | 'estudos'): Promise<BoardEntry[]> {
  const people = await students();
  if (id === 'duelo') {
    const records = await duelRecords();
    return rankBoard(people.map((p) => ({ user_id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url, value: records.get(p.id)?.wins ?? 0, secondary: records.get(p.id)?.losses ?? 0 })));
  }
  const stats = await loadModulesAndExercises(people);
  // Estudos: módulos concluídos; desempate por exercícios feitos.
  return rankBoard(people.map((p) => ({ user_id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url, value: stats.get(p.id)?.modules ?? 0, secondary: stats.get(p.id)?.exercises ?? 0 })));
}

// Em desenvolvimento sem banco os dados mudam o tempo todo: sem cache.
const ttl = supabase ? 30_000 : 0;
const caches = { duelo: createTtlCache(() => buildBoard('duelo'), ttl), estudos: createTtlCache(() => buildBoard('estudos'), ttl) };

export async function getBoard(id: 'duelo' | 'estudos', userId: string, requestedPage = 1): Promise<BoardSnapshot> {
  const all = await caches[id].get();
  const page = rankingPage(requestedPage);
  return { entries: all.slice((page - 1) * BOARD_PAGE_SIZE, page * BOARD_PAGE_SIZE), personal: all.find((e) => e.user_id === userId) ?? null, total: all.length, page };
}

/** Vitórias e derrotas da pessoa, mesmo sem posição no quadro (alimenta "Suas estatísticas"). */
export async function personalDuelStats(userId: string) {
  const record = (await duelRecords()).get(userId);
  return { wins: record?.wins ?? 0, losses: record?.losses ?? 0 };
}
