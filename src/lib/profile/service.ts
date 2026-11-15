import type { Profile } from '@/types';
import { getProfileById, localDb } from '@/lib/db';
import { supabase } from '@/lib/db/client';
import { duelWins } from '@/lib/duels/service';
import { getContent } from '@/lib/content/repository';
import { getUserJourneySnapshot } from '@/lib/journey/service';
import { isTeacher } from '@/lib/auth/roles';
import { getGlobalRanking } from '@/lib/ranking/service';
import { classify, TRACKS, type Rank } from '@/lib/ranking/config';
import { activityDay, isRecentlyOnline, streakFromDays } from './daily';
import { creditedSeconds } from './study';

type ActivityStats = { exercises: number; accuracy: number; streak: { current: number; longest: number; today: boolean } };
export interface ProfileOverview {
  profile: Profile;
  rank: Rank;
  rp: number;
  position: number | null;
  daysMember: number;
  completedModules: number;
  totalModules: number;
  tracks: { id: string; title: string; completed: number; total: number; available: boolean }[];
  stats: ActivityStats;
  online: boolean;
  duelWins?: number;
  /** Tempo de estudo em segundos (total e hoje). */
  study?: { total: number; today: number };
}
type LocalStudy = { days: Map<string, number>; lastTick: number | null };
const localPresence = globalThis as typeof globalThis & { __nihongoStudy?: Map<string, LocalStudy>; __nihongoPresence?: Map<string, string>; __nihongoProfileReviews?: Map<string, { userId: string; completedAt: string; correct: number; total: number }> };
export function localProfileActivityDays(userId: string) {
  const study = localPresence.__nihongoStudy?.get(userId)?.days.keys() ?? [];
  const reviews = [...(localPresence.__nihongoProfileReviews?.values() ?? [])]
    .filter((review) => review.userId === userId).map((review) => activityDay(review.completedAt));
  return [...study, ...reviews];
}
export async function touchPresence(userId: string) {
  if (supabase) {
    const { error } = await supabase.rpc('touch_profile_presence', { p_user_id: userId });
    if (error) throw new Error('Não foi possível atualizar a presença.');
  } else (localPresence.__nihongoPresence ??= new Map()).set(userId, new Date().toISOString());
}
export async function profileOnline(userId: string) {
  if (!supabase) return isRecentlyOnline(localPresence.__nihongoPresence?.get(userId));
  const { data, error } = await supabase.from('profile_presence').select('last_seen_at').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Não foi possível verificar a presença.');
  return isRecentlyOnline(data?.last_seen_at);
}
/** Soma o tempo de estudo relatado pelo navegador, limitado ao tempo real decorrido. Retorna os segundos creditados. */
export async function recordStudyTime(userId: string, seconds: number): Promise<number> {
  if (supabase) {
    const { data, error } = await supabase.rpc('record_study_time', { p_user_id: userId, p_seconds: Math.max(0, Math.floor(seconds) || 0) });
    if (error) throw new Error('Não foi possível registrar o tempo de estudo.');
    return Number(data) || 0;
  }
  const store = (localPresence.__nihongoStudy ??= new Map());
  const entry = store.get(userId) ?? { days: new Map<string, number>(), lastTick: null };
  const now = Date.now();
  const credit = creditedSeconds(seconds, entry.lastTick === null ? null : (now - entry.lastTick) / 1000);
  entry.lastTick = now;
  if (credit > 0) entry.days.set(activityDay(new Date(now)), (entry.days.get(activityDay(new Date(now))) ?? 0) + credit);
  store.set(userId, entry);
  return credit;
}
/** Nunca derruba o perfil: sem a migração aplicada (ou com o banco fora do ar) o tempo aparece como zero. */
export async function getStudySeconds(userId: string): Promise<{ total: number; today: number }> {
  try {
    if (supabase) {
      const { data, error } = await supabase.rpc('get_study_seconds', { p_user_id: userId });
      if (error || !data) return { total: 0, today: 0 };
      const value = data as { total?: number; today?: number };
      return { total: Number(value.total) || 0, today: Number(value.today) || 0 };
    }
    const days = localPresence.__nihongoStudy?.get(userId)?.days;
    if (!days) return { total: 0, today: 0 };
    return { total: [...days.values()].reduce((sum, value) => sum + value, 0), today: days.get(activityDay(new Date())) ?? 0 };
  } catch { return { total: 0, today: 0 }; }
}
export function recordLocalReviewActivity(userId: string, attemptId: string, completedAt: string, correct: number, total: number) {
  (localPresence.__nihongoProfileReviews ??= new Map()).set(attemptId, { userId, completedAt, correct, total });
}
export async function clearPresence(userId: string) {
  if (supabase) {
    const { error } = await supabase.from('profile_presence').delete().eq('user_id', userId);
    if (error) throw new Error('Não foi possível encerrar a presença.');
  } else localPresence.__nihongoPresence?.delete(userId);
}

async function activityStats(userId: string): Promise<ActivityStats> {
  if (supabase) {
    const { data, error } = await supabase.rpc('get_public_profile_stats', { p_user_id: userId });
    if (error) throw new Error('Não foi possível carregar as estatísticas do perfil.');
    return data as ActivityStats;
  }
  const attempts = [...localDb.exerciseAttempts.values(), ...localDb.challengeAttempts.values()].filter((attempt) => attempt.user_id === userId && attempt.status === 'completed' && attempt.completed_at && attempt.correct_answers + attempt.incorrect_answers > 0);
  const reviews = [...(localPresence.__nihongoProfileReviews?.values() ?? [])].filter((review) => review.userId === userId);
  const correct = attempts.reduce((sum, attempt) => sum + attempt.correct_answers, 0) + reviews.reduce((sum, review) => sum + review.correct, 0);
  const total = attempts.reduce((sum, attempt) => sum + attempt.correct_answers + attempt.incorrect_answers, 0) + reviews.reduce((sum, review) => sum + review.total, 0);
  return { exercises: attempts.length + reviews.length, accuracy: total ? Math.round(correct / total * 100) : 0,
    streak: streakFromDays([...attempts.map((attempt) => activityDay(attempt.completed_at!)), ...reviews.map((review) => activityDay(review.completedAt))]) };
}
export async function getProfileOverview(userId: string): Promise<ProfileOverview | null> {
  const profile = await getProfileById(userId);
  if (!profile) return null;
  const teacher = isTeacher(profile);
  const [content, ranking, stats, online, study] = await Promise.all([getContent(), teacher ? null : getGlobalRanking(userId), activityStats(userId), profileOnline(userId), getStudySeconds(userId)]);
  const available = content.MODULES.filter((module) => module.is_available && content.STAGES.some((stage) => stage.id === module.stage_id && stage.is_available));
  const journey = teacher ? null : await getUserJourneySnapshot(userId, content);
  const completed = available.filter(module => teacher || journey?.completed.get(module.id)?.has('summit'));
  const tracks = TRACKS.map((track) => {
    const stage = content.STAGES.find((item) => item.slug === track.id);
    const completedCount = completed.filter(module => module.stage_id === stage?.id).length;
    return { id: track.id, title: track.title, completed: completedCount, total: teacher ? completedCount : track.modules, available: !!stage?.is_available };
  });
  const personal = ranking?.personal;
  const daysMember = Math.max(1, Math.floor((Date.parse(`${activityDay(new Date())}T00:00:00Z`) - Date.parse(`${activityDay(profile.created_at)}T00:00:00Z`)) / 86400000) + 1);
  return { profile, rank: classify(personal?.total_rp ?? 0, personal?.education).current, rp: personal?.total_rp ?? 0,
    position: personal?.rank_position ?? null, daysMember, tracks, completedModules: completed.length,
    totalModules: teacher ? available.length : TRACKS.reduce((sum, track) => sum + track.modules, 0), stats, online, study, duelWins: teacher ? undefined : await duelWins(userId) };
}
