import { describe, it, expect } from 'vitest';
import { createUser, startExerciseAttempt, finishExerciseAttempt } from '@/lib/db';
import { getCompletedSteps, completeStep } from '../service';

const MODULE = 'hiragana-vogais';

async function newUser(name: string) {
  const profile = await createUser(name, 'hash', name);
  return profile.id;
}

async function finishExercise(userId: string, exerciseId: string, wrong: number) {
  const attempt = await startExerciseAttempt(userId, exerciseId);
  await finishExerciseAttempt(attempt.id, userId, 5 - wrong, wrong);
}

describe('journey service', () => {
  it('starts with no completed steps', async () => {
    const id = await newUser('jornada_vazio');
    expect((await getCompletedSteps(id, MODULE)).size).toBe(0);
  });

  it('refuses to complete a locked step', async () => {
    const id = await newUser('jornada_locked');
    expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'locked' });
  });

  it('completes learn and is idempotent', async () => {
    const id = await newUser('jornada_learn');
    expect(await completeStep(id, MODULE, 'learn')).toEqual({ ok: true });
    expect(await completeStep(id, MODULE, 'learn')).toEqual({ ok: true });
    expect((await getCompletedSteps(id, MODULE)).has('learn')).toBe(true);
  });

  it('does not let the client declare exercise steps', async () => {
    const id = await newUser('jornada_manual');
    await completeStep(id, MODULE, 'learn');
    expect(await completeStep(id, MODULE, 'questions')).toEqual({ ok: false, reason: 'not_manual' });
  });

  it('derives an exercise step from a 0-error attempt', async () => {
    const id = await newUser('jornada_zero');
    await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 0);
    expect((await getCompletedSteps(id, MODULE)).has('questions')).toBe(true);
  });

  it('does not complete an exercise step when the attempt has errors', async () => {
    const id = await newUser('jornada_erros');
    await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 1);
    expect((await getCompletedSteps(id, MODULE)).has('questions')).toBe(false);
  });
});
