import { cache } from 'react';
import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { passesFinal } from '@/lib/journey/pass';
import { KANA_REWARDS, MODULE_COMPLETION_RP, GLOBAL_BONUSES, type Education } from './config';

export interface RankingEntry {
  user_id: string; username: string; display_name: string; avatar_url: string | null;
  fixed_earned: number; fixed_locked: number; competitive: number; records: number;
  global_bonus: number; base_rp: number; total_rp: number; base_reached_at: string;
  /** Nulo enquanto a pessoa não tem pelo menos 1 RP: ela não aparece na classificação global. */
  rank_position: number | null; education: Education;
  review_held?: number;
}
export interface RankingSnapshot { entries: RankingEntry[]; personal: RankingEntry | null; total: number; page: number }
export function rankingPage(value: unknown) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 100000) : 1;
}

export const getGlobalRanking = cache(async (userId: string, requestedPage = 1): Promise<RankingSnapshot> => {
  const page = rankingPage(requestedPage);
  if (supabase) {
    const { data, error } = await supabase.rpc('get_global_ranking', { p_user_id: userId, p_page: page });
    if (error) throw new Error(`Não foi possível carregar o ranking: ${error.message}`);
    return data as RankingSnapshot;
  }
  // Offline development only. The production server requires Supabase credentials.
  const { localDb } = await import('@/lib/db');
  const content = await getContent();
  const entries: RankingEntry[] = [];
  for (const profile of localDb.profiles.values()) {
    if (['admin', 'adm'].includes(profile.username.toLowerCase()) || profile.username.startsWith('demo_') || profile.role === 'teacher') continue;
    let fixed = 0;
    let reached = profile.created_at;
    const education: Education = {};
    for (const moduleId of content.MODULES.filter(m => m.stage_id === 'hiragana' && m.is_available).map(m => m.id)) {
      const moduleItem = content.MODULES.find((m) => m.id === moduleId && m.is_available);
      if (!moduleItem) continue;
      const { getPersistedJourneyConfig } = await import('@/lib/journey/config');
      const { steps } = await getPersistedJourneyConfig(moduleId);
      let complete = true;
      for (const [key, reward] of Object.entries(KANA_REWARDS)) {
        const step = steps.find((s) => s.key === key);
        const questionCount = content.EXERCISES.find((e) => e.id === step?.exerciseId)?.question_count ?? Infinity;
        // Treino: 100%. Desafio final (summit): basta 90%.
        const attempts = [...localDb.exerciseAttempts.values()].filter((a) => a.user_id === profile.id && a.exercise_id === step?.exerciseId && a.is_completed && a.status === 'completed' && (key === 'summit' ? passesFinal(a.correct_answers, questionCount) : a.incorrect_answers === 0 && a.correct_answers >= questionCount));
        const done = step?.exerciseId ? attempts.length > 0 : localDb.stepProgress.has(`${profile.id}|${moduleId}|${key}`);
        if (done) {
          fixed += reward;
          for (const attempt of attempts) if (attempt.completed_at && attempt.completed_at > reached) reached = attempt.completed_at;
        } else complete = false;
      }
      if (complete) { fixed += MODULE_COMPLETION_RP; education.hiragana = (education.hiragana ?? 0) + 1; }
    }
    const { localReviewHeld } = await import('@/lib/reviews/service');
    const held = Math.min(fixed,localReviewHeld(profile.id));
    entries.push({ user_id: profile.id, username: profile.username, display_name: profile.display_name,
      avatar_url: profile.avatar_url, fixed_earned: fixed, fixed_locked: 0, competitive: 0, records: 0,
      global_bonus: 0, base_rp: fixed-held, total_rp: fixed-held, review_held:held, base_reached_at: reached, rank_position: 0, education });
  }
  entries.sort(comparePlayers);
  // Só quem tem pelo menos 1 RP participa da classificação (posição, total e bônus do Top 3).
  const ranked = entries.filter((entry) => entry.base_rp >= 1);
  ranked.forEach((entry, index) => {
    entry.rank_position = index + 1;
    entry.global_bonus = GLOBAL_BONUSES[index] ?? 0;
    entry.total_rp = entry.base_rp + entry.global_bonus;
  });
  for (const entry of entries) if (entry.base_rp < 1) entry.rank_position = null;
  return { entries: ranked.slice((page - 1) * 10, page * 10), personal: entries.find((e) => e.user_id === userId) ?? null, total: ranked.length, page };
});

export function comparePlayers(a: Pick<RankingEntry, 'base_rp' | 'fixed_earned' | 'base_reached_at' | 'user_id'>, b: typeof a) {
  return b.base_rp - a.base_rp || b.fixed_earned - a.fixed_earned || a.base_reached_at.localeCompare(b.base_reached_at) || a.user_id.localeCompare(b.user_id);
}
