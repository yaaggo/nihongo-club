import { describe, expect, it } from 'vitest';
import { activeChallenges, activeExercises } from '../active-sessions';
import { generateSingleChallengeQuestion } from '../generator';
import { createUser, startChallengeAttempt } from '@/lib/db';

describe('attempt sessions', () => {
  it('expires old exercise answer keys', async () => {
    await activeExercises.set('expired', { attemptId: 'expired', exerciseId: 'test', userId: 'test', startedAt: Date.now() - 3 * 60 * 60 * 1000, questions: [] });
    expect(await activeExercises.get('expired')).toBeUndefined();
  });
  it('accepts a challenge answer only once even with concurrent requests', async () => {
    const user = await createUser('session_race', 'hash', 'Teste');
    const attempt = await startChallengeAttempt(user.id, 'challenge-hiragana');
    const question = generateSingleChallengeQuestion();
    const session = { attemptId: attempt.id, userId: user.id, challengeId: 'challenge-hiragana', startedAt: Date.now(), currentQuestion: question, correctAnswers: 0, incorrectAnswers: 0 };
    await activeChallenges.set(attempt.id, session);
    const next = { ...session, currentQuestion: { ...question, id: 'next-question' }, correctAnswers: 1 };
    const results = await Promise.all([activeChallenges.commitChallenge(next, question.id, false), activeChallenges.commitChallenge(next, question.id, false)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await activeChallenges.get(attempt.id))?.correctAnswers).toBe(1);
    await activeChallenges.commitChallenge({ ...next, incorrectAnswers: 3 }, 'next-question', true);
    expect(await activeChallenges.get(attempt.id)).toBeUndefined();
  });
});
