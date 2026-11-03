import { getStoredSteps, storeStep, getUserExerciseBest, getWritingDrawings, WRITING_PHASES, getUserById } from '@/lib/db';
import { CHARACTERS } from '@/lib/content/data';
import { JOURNEY_STEPS, StepKey, canComplete, computeStepStates, getJourneySteps } from './steps';
import { EXERCISES } from '@/lib/content/data';

async function checkIsAdmin(userId: string): Promise<boolean> {
  const user = await getUserById(userId);
  return user?.username?.toLowerCase() === 'admin';
}

export async function getCompletedSteps(userId: string, moduleId: string): Promise<Set<StepKey>> {
  const steps = getJourneySteps(moduleId);
  const exerciseSteps = steps.filter((s) => s.exerciseId);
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

export type CompleteResult = { ok: true } | { ok: false; reason: 'locked' | 'not_manual' | 'incomplete' };

async function hasAllDrawings(userId: string, moduleId: string): Promise<boolean> {
  const drawings = await getWritingDrawings(userId, moduleId);
  const strokes = new Map(drawings.map((d) => [`${d.character_id}|${d.phase}`, d.stroke_count]));
  return CHARACTERS.filter((c) => c.module_id === moduleId).every((c) =>
    WRITING_PHASES.every((phase) => (strokes.get(`${c.id}|${phase}`) ?? 0) >= (c.stroke_count ?? 1))
  );
}

export async function completeStep(userId: string, moduleId: string, step: StepKey): Promise<CompleteResult> {
  if (step !== 'learn' && step !== 'writing') return { ok: false, reason: 'not_manual' };

  const isAdmin = await checkIsAdmin(userId);
  const done = await getCompletedSteps(userId, moduleId);
  const steps = getJourneySteps(moduleId);
  if (!canComplete(done, step, isAdmin, steps)) return { ok: false, reason: 'locked' };

  if (!isAdmin && step === 'writing' && !(await hasAllDrawings(userId, moduleId))) {
    return { ok: false, reason: 'incomplete' };
  }

  await storeStep(userId, moduleId, step);
  return { ok: true };
}

/** Exercícios da jornada só podem ser jogados quando o nível correspondente está liberado. */
export async function isExerciseUnlocked(userId: string, exerciseId: string): Promise<boolean> {
  if (await checkIsAdmin(userId)) return true;

  const exercise = EXERCISES.find((e) => e.id === exerciseId);
  if (!exercise) return true;

  const steps = getJourneySteps(exercise.module_id);
  const step = steps.find((s) => s.exerciseId === exerciseId);
  if (!step) return true;

  const done = await getCompletedSteps(userId, exercise.module_id);
  return computeStepStates(done, false, steps)[step.key] !== 'locked';
}

/** Desafios que só abrem depois de concluir um nível da jornada. */
export const CHALLENGE_UNLOCKS: Record<string, { moduleId: string; step: StepKey }> = {
  'challenge-vogais-tempo': { moduleId: 'hiragana-vogais', step: 'summit' },
  'challenge-linha-k-tempo': { moduleId: 'hiragana-linha-k', step: 'summit' },
};

export function getChallengeModule(challengeId: string): string | undefined {
  return CHALLENGE_UNLOCKS[challengeId]?.moduleId;
}

export async function isChallengeUnlocked(userId: string, challengeId: string): Promise<boolean> {
  if (await checkIsAdmin(userId)) return true;

  const rule = CHALLENGE_UNLOCKS[challengeId];
  if (!rule) return true;

  const steps = getJourneySteps(rule.moduleId);
  const done = await getCompletedSteps(userId, rule.moduleId);
  return computeStepStates(done, false, steps)[rule.step] === 'completed';
}
