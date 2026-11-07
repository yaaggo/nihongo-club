// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getUserPassedFinals, localDb } from '../index';
import { getCompletedSteps, isModuleUnlocked } from '@/lib/journey/service';
import { getJourneySteps } from '@/lib/journey/steps';
import { EXERCISES } from '@/lib/content/data';
import { finalMinCorrect } from '@/lib/journey/pass';

const summit = getJourneySteps('hiragana-vogais').find((step) => step.key === 'summit')!.exerciseId!;
const training = getJourneySteps('hiragana-vogais').find((step) => step.key === 'questions')!.exerciseId!;
const count = (id: string) => EXERCISES.find((exercise) => exercise.id === id)!.question_count;
const now = '2026-11-06T12:00:00.000Z';
let n = 0;
function player() {
  const id = `passer-${++n}`;
  localDb.users.set(id, { id, username: `passer${n}`, password_hash: 'x', internal_email: `${id}@local.invalid`, created_at: now, updated_at: now });
  localDb.profiles.set(id, { id, username: `passer${n}`, display_name: id, avatar_url: null, created_at: now, updated_at: now });
  return id;
}
const attempt = (user: string, exercise: string, correct: number, incorrect: number) => localDb.exerciseAttempts.set(`${user}-${exercise}-${correct}`, { id: `${user}-${exercise}-${correct}`, user_id: user, exercise_id: exercise, started_at: now, completed_at: now, duration_ms: 60000, correct_answers: correct, incorrect_answers: incorrect, is_completed: true, status: 'completed' });

describe('desafio final com 90% (modo local)', () => {
  it('90% conclui o desafio final e libera o módulo seguinte; um acerto a menos não', async () => {
    const total = count(summit), min = finalMinCorrect(total);
    const almost = player();
    attempt(almost, summit, min - 1, total - min + 1);
    expect((await getUserPassedFinals(almost)).has(summit)).toBe(false);
    expect((await getCompletedSteps(almost, 'hiragana-vogais')).has('summit')).toBe(false);
    expect(await isModuleUnlocked(almost, 'hiragana-linha-k')).toBe(false);

    const approved = player();
    attempt(approved, summit, min, total - min);
    expect((await getUserPassedFinals(approved)).has(summit)).toBe(true);
    expect((await getCompletedSteps(approved, 'hiragana-vogais')).has('summit')).toBe(true);
    expect(await isModuleUnlocked(approved, 'hiragana-linha-k')).toBe(true);
  });
  it('as etapas de treino continuam exigindo 100%', async () => {
    const user = player();
    attempt(user, training, count(training) - 1, 1);
    expect((await getCompletedSteps(user, 'hiragana-vogais')).has('questions')).toBe(false);
    attempt(user, training, count(training), 0);
    expect((await getCompletedSteps(user, 'hiragana-vogais')).has('questions')).toBe(true);
  });
});
