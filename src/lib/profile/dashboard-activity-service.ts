import { readFile } from 'node:fs/promises';
import { localDb } from '@/lib/db';
import { supabase } from '@/lib/db/client';
import { localDuelActivity } from '@/lib/duels/service';
import { localFlashcardActivity } from '@/lib/flashcards/service';
import { activityDay } from './daily';
import { dashboardActivity, emptyActivityPoint, shiftDay, type ActivityPoint } from './dashboard-activity';
import { localProfileActivityDays } from './service';

async function readLocalPreviewActivity(userId: string, today: string) {
  if (process.env.NODE_ENV !== 'development') return null;
  try {
    const fixture = JSON.parse(await readFile('scratch/dashboard-activity.json', 'utf8')) as {
      userId: string; activeDays: string[]; points: ActivityPoint[];
    };
    if (fixture.userId !== userId) return null;
    const points = new Map(fixture.points.map(point => [point.day, point]));
    return dashboardActivity(today, fixture.activeDays, Array.from({ length: 30 }, (_, index) => {
      const day = shiftDay(today, index - 29);
      return points.get(day) ?? emptyActivityPoint(day);
    }));
  } catch {
    return null;
  }
}

export async function getDashboardActivity(userId: string) {
  if (supabase) {
    const { data, error } = await supabase.rpc('get_dashboard_activity', { p_user_id: userId });
    if (error || !data) throw new Error('Não foi possível carregar a atividade.');
    const { today, activeDays, points } = data as { today: string; activeDays: string[]; points: (Partial<ActivityPoint> & { day: string })[] };
    // Completa campos que uma versão mais antiga da função ainda não devolve (ex.: flashcardsAnswered antes da migração).
    return dashboardActivity(today, activeDays, points.map(point => ({ ...emptyActivityPoint(point.day), ...point })));
  }

  const today = activityDay(new Date());
  const preview = await readLocalPreviewActivity(userId, today);
  if (preview) return preview;
  const points = Array.from({ length: 30 }, (_, index) => emptyActivityPoint(shiftDay(today, index - 29)));
  const byDay = new Map(points.map(point => [point.day, point]));
  const active = localProfileActivityDays(userId);
  for (const attempt of localDb.exerciseAttempts.values()) {
    if (attempt.user_id !== userId) continue;
    const started = byDay.get(activityDay(attempt.started_at));
    if (started) started.exercisesAttempted++;
    if (!attempt.is_completed || attempt.status !== 'completed' || !attempt.completed_at) continue;
    const day = activityDay(attempt.completed_at);
    const finished = byDay.get(day);
    if (finished) finished.exercisesFinished++;
    if (attempt.correct_answers + attempt.incorrect_answers > 0) active.push(day);
  }
  for (const attempt of localDb.challengeAttempts.values()) {
    if (attempt.user_id === userId && attempt.status === 'completed' && attempt.completed_at && attempt.correct_answers + attempt.incorrect_answers > 0) {
      active.push(activityDay(attempt.completed_at));
    }
  }
  for (const duel of localDuelActivity(userId)) {
    const day = activityDay(new Date(duel.finishedAt));
    active.push(day);
    const point = byDay.get(day);
    if (!point) continue;
    point.duelsPlayed++;
    if (duel.practice) continue;
    if (duel.winner === userId) point.duelsWon++;
    else if (duel.winner) point.duelsLost++;
  }
  const words = new Map<string, Set<string>>();
  const rounds = new Map<string, Set<string>>();
  for (const review of localFlashcardActivity(userId)) {
    const day = activityDay(review.at);
    active.push(day);
    const point = byDay.get(day);
    if (!point) continue;
    const seenWords = words.get(day) ?? new Set<string>();
    const seenRounds = rounds.get(day) ?? new Set<string>();
    point.flashcardsAnswered++;
    seenWords.add(review.wordId);
    if (review.roundId) seenRounds.add(review.roundId);
    words.set(day, seenWords);
    rounds.set(day, seenRounds);
    point.flashcardsUnique = seenWords.size;
    point.flashcardRounds = seenRounds.size;
  }
  return dashboardActivity(today, active, points);
}
