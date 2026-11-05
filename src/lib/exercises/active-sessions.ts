import { supabase } from '@/lib/db/client';
import { updateChallengeAttempt } from '@/lib/db';
import { GeneratedQuestion } from './generator';

interface ActiveExerciseSession {
  attemptId: string;
  userId: string;
  exerciseId: string;
  startedAt: number;
  questions: GeneratedQuestion[];
}

interface ActiveChallengeSession {
  attemptId: string;
  userId: string;
  challengeId: string;
  moduleId?: string;
  startedAt: number;
  currentQuestion: GeneratedQuestion;
  upcomingQuestions?: GeneratedQuestion[];
  correctAnswers: number;
  incorrectAnswers: number;
  lastCharacterId?: string;
}

const TTL_MS = 2 * 60 * 60 * 1000;
function sessionStore<T extends ActiveExerciseSession | ActiveChallengeSession>(kind: 'exercise' | 'challenge') {
  const local = new Map<string, T>();
  return {
    async get(id: string): Promise<T | undefined> {
      if (!supabase) {
        const value = local.get(id);
        if (value && Date.now() - value.startedAt < TTL_MS) return structuredClone(value);
        local.delete(id);
        return undefined;
      }
      const { data, error } = await supabase.from('active_attempt_sessions').select('payload')
        .eq('attempt_id', id).eq('kind', kind).gt('expires_at', new Date().toISOString()).maybeSingle();
      if (error) throw new Error(error.message);
      return data?.payload as T | undefined;
    },
    async set(id: string, value: T): Promise<void> {
      if (!supabase) {
        for (const [key, session] of local) if (Date.now() - session.startedAt >= TTL_MS) local.delete(key);
        local.set(id, structuredClone(value));
        return;
      }
      const { error } = await supabase.from('active_attempt_sessions').insert({ attempt_id: id, kind, user_id: value.userId,
        payload: value, expires_at: new Date(value.startedAt + TTL_MS).toISOString() });
      if (error) throw new Error(error.message);
    },
    async delete(id: string): Promise<void> {
      if (!supabase) { local.delete(id); return; }
      const { error } = await supabase.from('active_attempt_sessions').delete().eq('attempt_id', id).eq('kind', kind);
      if (error) throw new Error(error.message);
    },
    async commitChallenge(value: ActiveChallengeSession, previousQuestionId: string, finished: boolean) {
      if (supabase) {
        const { data, error } = await supabase.rpc('commit_challenge_answer', { p_attempt_id: value.attemptId,
          p_user_id: value.userId, p_question_id: previousQuestionId, p_payload: value, p_finished: finished });
        if (error) throw new Error(error.message);
        return data;
      }
      const current = local.get(value.attemptId) as ActiveChallengeSession | undefined;
      if (!current || current.currentQuestion.id !== previousQuestionId) return null;
      if (finished) local.delete(value.attemptId); else local.set(value.attemptId, structuredClone(value) as T);
      return updateChallengeAttempt(value.attemptId, value.userId, value.correctAnswers, value.incorrectAnswers, finished);
    },
  };
}
export const activeExercises = sessionStore<ActiveExerciseSession>('exercise');
export const activeChallenges = sessionStore<ActiveChallengeSession>('challenge');
