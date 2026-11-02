import { getStoredSteps, storeStep, getUserExerciseBest } from '@/lib/db';
import { JOURNEY_STEPS, StepKey, canComplete } from './steps';

export async function getCompletedSteps(userId: string, moduleId: string): Promise<Set<StepKey>> {
  const exerciseSteps = JOURNEY_STEPS.filter((s) => s.exerciseId);
  const [stored, bests] = await Promise.all([
    getStoredSteps(userId, moduleId),
    Promise.all(exerciseSteps.map((s) => getUserExerciseBest(userId, s.exerciseId!))),
  ]);

  const done = new Set<StepKey>(stored);
  exerciseSteps.forEach((step, i) => {
    if (bests[i]) done.add(step.key);
  });
  return done;
}

export type CompleteResult = { ok: true } | { ok: false; reason: 'locked' | 'not_manual' };

export async function completeStep(userId: string, moduleId: string, step: StepKey): Promise<CompleteResult> {
  if (step !== 'learn' && step !== 'writing') return { ok: false, reason: 'not_manual' };

  const done = await getCompletedSteps(userId, moduleId);
  if (!canComplete(done, step)) return { ok: false, reason: 'locked' };

  await storeStep(userId, moduleId, step);
  return { ok: true };
}
