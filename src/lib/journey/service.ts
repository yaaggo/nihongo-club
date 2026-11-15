import { isAdministrator } from '@/lib/auth/admin';
import { isTeacher } from '@/lib/auth/roles';
import { DAKUTEN_GROUPS, DAKUTEN_MODULE_ID } from './dakuten';
import { COMBO_GROUPS, comboSubModuleId } from './combinacoes';
import { getStoredSteps, getStoredProgress, storeStep, getUserPerfectBests, getUserPassedFinals, getWritingDrawings, WRITING_PHASES, getUserById, getProfileById } from '@/lib/db';
import { getContent, type LearningContent } from '@/lib/content/repository';
import { getPersistedJourneyConfig, getPersistedJourneyConfigs } from './config';
import { StepKey, canComplete, computeStepStates } from './steps';

async function checkIsAdmin(userId: string): Promise<boolean> {
  const user = await getUserById(userId);
  return isAdministrator(user);
}

export async function getUserJourneySnapshot(userId:string,content?:LearningContent){
  const current=content??await getContent();
  const modules=current.MODULES.filter(m=>m.is_available&&current.STAGES.some(s=>s.id===m.stage_id&&s.is_available));
  const [configs,stored,perfect,passed]=await Promise.all([getPersistedJourneyConfigs(modules.map(m=>m.id)),getStoredProgress(userId),getUserPerfectBests(userId),getUserPassedFinals(userId)]);
  const completed=new Map<string,Set<StepKey>>();
  for(const moduleItem of modules){
    const done=new Set<StepKey>();
    for(const step of configs.get(moduleItem.id)!.steps){
      if(step.exerciseId?(step.key==='summit'?passed.has(step.exerciseId):perfect.has(step.exerciseId)):stored.get(moduleItem.id)?.has(step.key))done.add(step.key);
    }
    completed.set(moduleItem.id,done);
  }
  return {configs,stored,completed};
}

export async function getCompletedSteps(userId: string, moduleId: string): Promise<Set<StepKey>> {
  const { steps } = await getPersistedJourneyConfig(moduleId);
  const exerciseSteps = steps.filter((s) => s.exerciseId);
  const [stored, perfectBests, passedFinals] = await Promise.all([getStoredSteps(userId, moduleId), getUserPerfectBests(userId), getUserPassedFinals(userId)]);
  // Etapas de treino exigem 100%; o desafio final (summit) aprova com 90%.
  const bests = exerciseSteps.map((s) => s.key === 'summit' ? (passedFinals.has(s.exerciseId!) ? true : null) : (perfectBests.get(s.exerciseId!) ?? null));

  const nonExerciseStepKeys = new Set(steps.filter((s) => !s.exerciseId).map((s) => s.key));
  const done = new Set<StepKey>();
  stored.forEach((key) => {
    if (nonExerciseStepKeys.has(key)) done.add(key);
  });
  exerciseSteps.forEach((step, i) => {
    if (bests[i]) done.add(step.key);
  });
  return done;
}

export type CompleteResult = { ok: true } | { ok: false; reason: 'locked' | 'not_manual' | 'incomplete' };

/** A caligrafia é livre: não há número de traços exigido, só não vale enviar o quadro em branco. */
const MIN_STROKES = 1;

async function hasAllDrawings(userId: string, moduleId: string): Promise<boolean> {
  const drawings = await getWritingDrawings(userId, moduleId);
  const strokes = new Map(drawings.map((d) => [`${d.character_id}|${d.phase}`, d.stroke_count]));
  const { CHARACTERS } = await getContent();
  const characters = CHARACTERS.filter((c) => c.module_id === moduleId);
  if (!characters.length) return false;
  return characters.filter((c) => c.module_id === moduleId).every((c) =>
    WRITING_PHASES.every((phase) => (strokes.get(`${c.id}|${phase}`) ?? 0) >= MIN_STROKES)   // desenho livre: basta ter desenhado algo
  );
}

export async function completeStep(userId: string, moduleId: string, step: StepKey): Promise<CompleteResult> {
  if (step !== 'learn' && step !== 'writing' && step !== 'words' && step !== 'words_tutorial') return { ok: false, reason: 'not_manual' };

  if (!(await isModuleUnlocked(userId, moduleId))) return { ok: false, reason: 'locked' };
  const isAdmin = await checkIsAdmin(userId);
  const teacher = isTeacher(await getProfileById(userId));
  const done = await getCompletedSteps(userId, moduleId);
  const { steps } = await getPersistedJourneyConfig(moduleId);
  // Chegar à prática com ajuda das palavras (tutorial) vale assim que o nível Palavras está aberto: libera as palavras nos flashcards.
  if (!canComplete(done, step === 'words_tutorial' ? 'words' : step, isAdmin || teacher, steps)) return { ok: false, reason: 'locked' };

  if (!isAdmin && moduleId === DAKUTEN_MODULE_ID && step === 'learn') {
    const stored = await getStoredSteps(userId, moduleId);
    if (!stored.includes('learn') && !DAKUTEN_GROUPS.every(group => stored.includes(group.key))) return { ok: false, reason: 'incomplete' };
  }

  if (!isAdmin && step === 'writing' && !(await hasAllDrawings(userId, moduleId))) {
    return { ok: false, reason: 'incomplete' };
  }

  await storeStep(userId, moduleId, step);
  return { ok: true };
}

/** Exercícios da jornada só podem ser jogados quando o nível correspondente está liberado. */
export async function isExerciseUnlocked(userId: string, exerciseId: string): Promise<boolean> {
  const { EXERCISES } = await getContent();
  const exercise = EXERCISES.find((e) => e.id === exerciseId);
  if (!exercise || !exercise.is_available || !(await isModuleUnlocked(userId, exercise.module_id))) return false;
  if (await checkIsAdmin(userId)) return true;

  const { steps } = await getPersistedJourneyConfig(exercise.module_id);
  const step = steps.find((s) => s.exerciseId === exerciseId);
  if (!step) return false;
  if (isTeacher(await getProfileById(userId))) return true;

  const done = await getCompletedSteps(userId, exercise.module_id);
  return computeStepStates(done, false, steps)[step.key] !== 'locked';
}

/** Desafios que só abrem depois de concluir um nível da jornada. */
export const CHALLENGE_UNLOCKS: Record<string, { moduleId: string; step: StepKey }> = {
  'challenge-vogais-tempo': { moduleId: 'hiragana-vogais', step: 'summit' },
  'challenge-combinacoes-tempo': { moduleId: 'hiragana-combinacoes', step: 'summit' },
  ...Object.fromEntries(COMBO_GROUPS.map(group => [`challenge-combinacoes-${group.id}-tempo`, { moduleId: comboSubModuleId(group.id), step: 'summit' as StepKey }])),
  'challenge-dakuten-tempo': { moduleId: 'hiragana-dakuten', step: 'summit' },
  'challenge-dakuten-g-tempo': { moduleId: 'hiragana-dakuten-g', step: 'summit' },
  'challenge-dakuten-z-tempo': { moduleId: 'hiragana-dakuten-z', step: 'summit' },
  'challenge-dakuten-d-tempo': { moduleId: 'hiragana-dakuten-d', step: 'summit' },
  'challenge-dakuten-b-tempo': { moduleId: 'hiragana-dakuten-b', step: 'summit' },
  'challenge-dakuten-p-tempo': { moduleId: 'hiragana-dakuten-p', step: 'summit' },
  'challenge-linha-w-n-tempo': { moduleId: 'hiragana-linha-w-n', step: 'summit' },
  'challenge-linha-r-tempo': { moduleId: 'hiragana-linha-r', step: 'summit' },
  'challenge-linha-y-tempo': { moduleId: 'hiragana-linha-y', step: 'summit' },
  'challenge-linha-m-tempo': { moduleId: 'hiragana-linha-m', step: 'summit' },
  'challenge-linha-h-tempo': { moduleId: 'hiragana-linha-h', step: 'summit' },
  'challenge-linha-n-tempo': { moduleId: 'hiragana-linha-n', step: 'summit' },
  'challenge-linha-t-tempo': { moduleId: 'hiragana-linha-t', step: 'summit' },
  'challenge-linha-s-tempo': { moduleId: 'hiragana-linha-s', step: 'summit' },
  'challenge-linha-k-tempo': { moduleId: 'hiragana-linha-k', step: 'summit' },
};

export function getChallengeModule(challengeId: string): string | undefined {
  return CHALLENGE_UNLOCKS[challengeId]?.moduleId;
}

export async function isChallengeUnlocked(userId: string, challengeId: string): Promise<boolean> {
  if (await checkIsAdmin(userId)) return true;

  const rule = CHALLENGE_UNLOCKS[challengeId];
  const { STAGE_CHALLENGES } = await getContent();
  if (!STAGE_CHALLENGES.some((c) => c.id === challengeId && c.is_available)) return false;
  if (!rule) return true;
  if (!(await isModuleUnlocked(userId, rule.moduleId))) return false;
  if (isTeacher(await getProfileById(userId))) return true;

  const { steps } = await getPersistedJourneyConfig(rule.moduleId);
  const done = await getCompletedSteps(userId, rule.moduleId);
  return computeStepStates(done, false, steps)[rule.step] === 'completed';
}

/** Every entry point uses this guard, including direct URLs and API calls. */
export async function isModuleUnlocked(userId: string, moduleId: string): Promise<boolean> {
  const { MODULES, STAGES } = await getContent();
  const moduleItem = MODULES.find((m) => m.id === moduleId);
  if (!moduleItem) return false;
  if (await checkIsAdmin(userId)) return true;
  if (!moduleItem.is_available || !STAGES.some((s) => s.id === moduleItem.stage_id && s.is_available)) return false;
  if (isTeacher(await getProfileById(userId))) return true;
  const previous = MODULES.filter((m) => m.stage_id === moduleItem.stage_id && m.order_index < moduleItem.order_index);
  if (!previous.length) return true;
  // Uma leitura das jornadas e uma das melhores tentativas, em vez de duas por módulo anterior.
  const [configs, passed] = await Promise.all([getPersistedJourneyConfigs(previous.map((m) => m.id)), getUserPassedFinals(userId)]);
  for (const prerequisite of previous) {
    const final = configs.get(prerequisite.id)!.steps.find((s) => s.key === 'summit');
    if (!final?.exerciseId || !passed.has(final.exerciseId)) return false;
  }
  return true;
}

export async function isStepUnlocked(userId: string, moduleId: string, step: string): Promise<boolean> {
  if (!(await isModuleUnlocked(userId, moduleId))) return false;
  const { steps } = await getPersistedJourneyConfig(moduleId);
  if (!steps.some((s) => s.key === step)) return false;
  if (await checkIsAdmin(userId) || isTeacher(await getProfileById(userId))) return true;
  const done = await getCompletedSteps(userId, moduleId);
  return computeStepStates(done, false, steps)[step] !== 'locked';
}
