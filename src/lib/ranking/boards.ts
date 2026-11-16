import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { createTtlCache } from '@/lib/cache/ttl';
import { duelRecords, completedDuelModules } from '@/lib/duels/service';
import { getDashboardActivity } from '@/lib/profile/dashboard-activity-service';
import { rankingPage } from './service';

/** Quadros de classificação além do geral (por RP): Duelo (vitórias), Estudos (módulos concluídos) e Tempo (tempo de jogo). */
export type BoardId = 'geral' | 'duelo' | 'estudos' | 'tempo';
export type SideBoardId = Exclude<BoardId, 'geral'>;
export const BOARD_IDS: readonly BoardId[] = ['geral', 'duelo', 'estudos', 'tempo'];
export const BOARD_PAGE_SIZE = 10;
export const boardId = (value: unknown): BoardId => (BOARD_IDS as readonly unknown[]).includes(value) ? value as BoardId : 'geral';

export interface BoardEntry {
  user_id: string; username: string; display_name: string; avatar_url: string | null;
  /** Número principal: vitórias (Duelo), módulos concluídos (Estudos) ou segundos de jogo (Tempo). */
  value: number;
  /** Detalhe/desempate: derrotas (Duelo), exercícios feitos (Estudos) ou sequência atual de dias (Tempo). */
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
  const people:Person[]=[];
  for(let from=0;;from+=1000){
    const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,role').order('id').range(from,from+999);
    if(error)throw new Error(error.message);
    people.push(...((data??[]) as (Person&{role?:string})[]).filter(isStudent));
    if((data?.length??0)<1000)break;
  }
  return people;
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
    const { data, error } = await supabase.rpc('get_study_record_totals').order('user_id').range(from,from+999);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { user_id: string; modules:number;exercises:number }[]) { const e = stats.get(row.user_id); if (e) {e.modules=Number(row.modules);e.exercises=Number(row.exercises);} }
    if ((data?.length ?? 0) < 1000) break;
  }
  return stats;
}

/**
 * Tempo de jogo de cada pessoa: soma de `profile_study_days` (o mesmo "Horas de estudo" do perfil).
 * Lido pelo servidor e somado em memória, como os outros quadros.
 */
async function loadStudyTime(people: Person[]): Promise<Map<string, number>> {
  const stats = new Map<string, number>(people.map((p) => [p.id, 0]));
  const add = (userId: string, seconds: number) => { if (stats.has(userId) && seconds > 0) stats.set(userId, stats.get(userId)! + seconds); };
  if (!supabase) {
    const store = (globalThis as { __nihongoStudy?: Map<string, { days: Map<string, number> }> }).__nihongoStudy;
    for (const [userId, entry] of store ?? []) for (const seconds of entry.days.values()) add(userId, seconds);
    return stats;
  }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('profile_study_days').select('user_id,activity_day,seconds').order('user_id').order('activity_day').range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { user_id: string; seconds: number }[]) add(row.user_id, Number(row.seconds) || 0);
    if ((data?.length ?? 0) < 1000) break;
  }
  return stats;
}

/** Sequência atual de dias (a mesma da chama do cabeçalho), de 10 em 10 pessoas; falha de uma conta vale 0. */
async function loadStreaks(userIds: string[]): Promise<Map<string, number>> {
  const streaks = new Map<string, number>();
  for (let i = 0; i < userIds.length; i += 10) {
    await Promise.all(userIds.slice(i, i + 10).map(async (id) => {
      try { streaks.set(id, (await getDashboardActivity(id)).streak); } catch { streaks.set(id, 0); }
    }));
  }
  return streaks;
}

/** Ordena e numera: maior valor primeiro; empate pelo desempate e, por fim, pelo nome (estável). */
export function rankBoard(rows: Omit<BoardEntry, 'position'>[]): BoardEntry[] {
  return rows.filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value || b.secondary - a.secondary || a.display_name.localeCompare(b.display_name) || a.user_id.localeCompare(b.user_id))
    .map((r, index) => ({ ...r, position: index + 1 }));
}

async function buildBoard(id: SideBoardId): Promise<BoardEntry[]> {
  const people = await students();
  if (id === 'tempo') {
    // Tempo: total de tempo de jogo; desempate pela sequência atual. Menos de 1 minuto não aparece (a tela mostra minutos).
    const time = await loadStudyTime(people);
    const ranked = people.filter((p) => (time.get(p.id) ?? 0) >= 60);
    const streaks = await loadStreaks(ranked.map((p) => p.id));
    return rankBoard(ranked.map((p) => ({ user_id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url, value: time.get(p.id)!, secondary: streaks.get(p.id) ?? 0 })));
  }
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
const caches: Record<SideBoardId, ReturnType<typeof createTtlCache<BoardEntry[]>>> = {
  duelo: createTtlCache(() => buildBoard('duelo'), ttl),
  estudos: createTtlCache(() => buildBoard('estudos'), ttl),
  tempo: createTtlCache(() => buildBoard('tempo'), ttl),
};

export async function getBoard(id: SideBoardId, userId: string, requestedPage = 1): Promise<BoardSnapshot> {
  const all = await caches[id].get();
  const page = rankingPage(requestedPage);
  return { entries: all.slice((page - 1) * BOARD_PAGE_SIZE, page * BOARD_PAGE_SIZE), personal: all.find((e) => e.user_id === userId) ?? null, total: all.length, page };
}

/** Vitórias e derrotas da pessoa, mesmo sem posição no quadro (alimenta "Suas estatísticas"). */
export async function personalDuelStats(userId: string) {
  const record = (await duelRecords()).get(userId);
  return { wins: record?.wins ?? 0, losses: record?.losses ?? 0 };
}
