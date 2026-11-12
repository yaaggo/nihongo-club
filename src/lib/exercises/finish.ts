import { supabase } from '@/lib/db/client';
import { finishExerciseAttempt, getExerciseLeaderboard, getUserExerciseBest, storeStep } from '@/lib/db';
import { activeExercises } from './active-sessions';
import { RequestError } from '@/lib/http/request';
import type { ActivityCompletion } from '@/lib/journey/completion';

export interface ExerciseReceipt {
  success: true; qualifiesForLeaderboard: boolean; passed: boolean;
  finalRequirement: { percent: number; minCorrect: number } | null;
  stepCompleted: boolean; completion: ActivityCompletion | null;
  attempt: { id: string; duration_ms: number | null; correct_answers: number; incorrect_answers: number; completed_at: string | null };
  personalBest: { duration_ms: number | null; correct_answers: number } | null;
  isNewPersonalBest: boolean; rankPosition: number | null;
  leaderboardBestMs?: number | null;
  feedback: { questionId: string; prompt: string; selected: string; correct: string; isCorrect: boolean }[];
}
type Saved = { userId: string; exerciseId: string; result: ExerciseReceipt };
const global = globalThis as typeof globalThis & { __nihongoExerciseReceipts?: Map<string, Saved> };
const receipts = () => global.__nihongoExerciseReceipts ??= new Map();
const locks = new Map<string, Promise<void>>();

export async function readExerciseReceipt(id: string, userId: string, exerciseId: string): Promise<ExerciseReceipt | null> {
  if (!supabase) {
    const saved = receipts().get(id);
    return saved?.userId === userId && saved.exerciseId === exerciseId ? structuredClone(saved.result) : null;
  }
  const { data, error } = await supabase.from('exercise_completion_receipts').select('result').eq('attempt_id', id).eq('user_id', userId).eq('exercise_id', exerciseId).maybeSingle();
  if (error) throw new Error('Não foi possível recuperar o resultado.');
  return data?.result as ExerciseReceipt | null;
}

export async function commitExerciseReceipt(input: { id: string; userId: string; exerciseId: string; correct: number; incorrect: number; submittedAt: string; moduleId: string | null; step: string | null; result: Omit<ExerciseReceipt, 'attempt'> }): Promise<ExerciseReceipt> {
  if (supabase) {
    const { data, error } = await supabase.rpc('finish_exercise_once', { p_id: input.id, p_user_id: input.userId, p_exercise_id: input.exerciseId, p_correct: input.correct, p_incorrect: input.incorrect, p_submitted_at: input.submittedAt, p_step: input.step, p_result: input.result });
    if (error || !data) throw new Error('Não foi possível registrar a conclusão. Você pode reenviar o resultado.');
    return data as ExerciseReceipt;
  }
  const prior = locks.get(input.id) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const queued = prior.then(() => gate);
  locks.set(input.id, queued);
  await prior;
  try {
    const existing = await readExerciseReceipt(input.id,input.userId,input.exerciseId);
    if (existing) return existing;
    const session=await activeExercises.get(input.id);
    const finishedAt = session?.competitive ? session.lastAnswerAt ?? input.submittedAt : input.submittedAt;
    const attempt = await finishExerciseAttempt(input.id,input.userId,input.correct,input.incorrect,finishedAt);
    if (!attempt) throw new RequestError('Tentativa inválida.',409);
    if (input.moduleId && input.step) await storeStep(input.userId,input.moduleId,input.step);
    let best = null, position = null;
    try {
      best = await getUserExerciseBest(input.userId,input.exerciseId);
      position = (await getExerciseLeaderboard(input.exerciseId)).find(row => row.user_id===input.userId)?.rank_position ?? null;
    } catch { /* Ranking is optional; the official attempt is already committed. */ }
    const result: ExerciseReceipt = { ...input.result,
      attempt: { id: attempt.id,duration_ms: attempt.duration_ms ?? null,correct_answers: attempt.correct_answers,incorrect_answers: attempt.incorrect_answers,completed_at:attempt.completed_at ?? null },
      personalBest: best ? {duration_ms:best.duration_ms ?? null,correct_answers:best.correct_answers}:null,
      isNewPersonalBest: input.result.qualifiesForLeaderboard && best?.id===attempt.id,
      rankPosition: input.result.qualifiesForLeaderboard ? position : null };
    receipts().set(input.id,{userId:input.userId,exerciseId:input.exerciseId,result:structuredClone(result)});
    await activeExercises.delete(input.id);
    return result;
  } finally { release(); if (locks.get(input.id)===queued) locks.delete(input.id); }
}

/** Presentation may be missing after an interrupted response; it never controls completion or RP. */
export async function attachExercisePresentation(id: string, userId: string, result: ExerciseReceipt): Promise<void> {
  if (!supabase) {
    const saved=receipts().get(id);
    if(saved?.userId===userId) saved.result=structuredClone(result);
    return;
  }
  const { error } = await supabase.from('exercise_completion_receipts').update({result}).eq('attempt_id',id).eq('user_id',userId);
  if(error) throw new Error('Resumo visual não salvo.');
}
