import { describe, it, expect } from 'vitest';
import {
  JOURNEY_STEPS,
  LINHA_K_JOURNEY_STEPS,
  getJourneySteps,
  getBonusCoords,
  exerciseIdForStep,
  computeStepStates,
  StepKey,
} from '../steps';
import {
  getCompletedSteps,
  completeStep,
  isExerciseUnlocked,
  isChallengeUnlocked,
  CHALLENGE_UNLOCKS,
  getChallengeModule,
} from '../service';
import {
  createUser,
  startExerciseAttempt,
  finishExerciseAttempt,
  saveWritingDrawing,
} from '@/lib/db';
import { CHARACTERS } from '@/lib/content/data';

const MODULE_K = 'hiragana-linha-k';

async function newUser(name: string) {
  const profile = await createUser(name, 'hash', name);
  await finishExercise(profile.id, 'ex-hiragana-vowels-final');
  return profile.id;
}

async function finishExercise(userId: string, exerciseId: string, wrong = 0) {
  const attempt = await startExerciseAttempt(userId, exerciseId);
  await finishExerciseAttempt(attempt.id, userId, 5 - wrong, wrong);
}

describe('Jornada Módulo 2 - Linha K', () => {
  describe('getJourneySteps e exerciseIdForStep', () => {
    it('retorna os 7 passos da Linha K com títulos e IDs de exercícios corretos', () => {
      const steps = getJourneySteps(MODULE_K);
      expect(steps).toHaveLength(7);
      expect(steps.map((s) => s.key)).toEqual([
        'learn',
        'questions',
        'writing',
        'romaji',
        'words',
        'words_speedrun',
        'summit',
      ]);

      expect(steps[0].title).toBe('Aprender Linha K');
      expect(steps[1].title).toBe('Perguntas e respostas');
      expect(steps[1].exerciseId).toBe('ex-hiragana-k-char-romaji');
      expect(steps[2].title).toBe('Caligrafia Linha K');
      expect(steps[3].title).toBe('Romaji para caractere');
      expect(steps[3].exerciseId).toBe('ex-hiragana-k-romaji-char');
      expect(steps[4].title).toBe('Palavras Linha K e Vogais');
      expect(steps[4].exerciseId).toBeUndefined();
      expect(steps[5].exerciseId).toBe('ex-hiragana-k-words-speedrun');
      expect(steps[6].title).toBe('Desafio final ⛩️');
      expect(steps[6].exerciseId).toBe('ex-hiragana-k-final');
    });

    it('resolve exerciseIdForStep com moduleId da Linha K', () => {
      expect(exerciseIdForStep('questions', MODULE_K)).toBe('ex-hiragana-k-char-romaji');
      expect(exerciseIdForStep('romaji', MODULE_K)).toBe('ex-hiragana-k-romaji-char');
      expect(exerciseIdForStep('words_speedrun', MODULE_K)).toBe('ex-hiragana-k-words-speedrun');
      expect(exerciseIdForStep('summit', MODULE_K)).toBe('ex-hiragana-k-final');
      expect(exerciseIdForStep('learn', MODULE_K)).toBeUndefined();
      expect(exerciseIdForStep('writing', MODULE_K)).toBeUndefined();
    });

    it('mantém compatibilidade retroativa quando moduleId não é informado ou é array', () => {
      expect(exerciseIdForStep('questions')).toBe('ex-hiragana-vowels-char-to-romaji');
      expect(exerciseIdForStep('words_speedrun')).toBe('ex-hiragana-vowels-words-speedrun');
      expect(exerciseIdForStep('summit')).toBe('ex-hiragana-vowels-final');
      expect(exerciseIdForStep('questions', JOURNEY_STEPS)).toBe('ex-hiragana-vowels-char-to-romaji');
    });

    it('configura as coordenadas de bônus no Portão Torii do Monte Fuji [1318, 205]', () => {
      expect(getBonusCoords(MODULE_K)).toEqual([1318, 205]);
    });
  });

  describe('CHALLENGE_UNLOCKS e getChallengeModule', () => {
    it('mapeia corretamente os módulos dos desafios de tempo', () => {
      expect(CHALLENGE_UNLOCKS['challenge-vogais-tempo']).toEqual({
        moduleId: 'hiragana-vogais',
        step: 'summit',
      });
      expect(CHALLENGE_UNLOCKS['challenge-linha-k-tempo']).toEqual({
        moduleId: 'hiragana-linha-k',
        step: 'summit',
      });
      expect(getChallengeModule('challenge-vogais-tempo')).toBe('hiragana-vogais');
      expect(getChallengeModule('challenge-linha-k-tempo')).toBe('hiragana-linha-k');
      expect(getChallengeModule('unknown-challenge')).toBeUndefined();
    });

    it('permite que getJourneySteps encontre os steps para associar o exercício', () => {
      const stepsK = getJourneySteps('hiragana-linha-k');
      const step1 = stepsK.find((s) => s.exerciseId === 'ex-hiragana-k-char-romaji');
      expect(step1).toBeDefined();
      expect(step1?.key).toBe('questions');

      const stepSummit = stepsK.find((s) => s.exerciseId === 'ex-hiragana-k-final');
      expect(stepSummit).toBeDefined();
      expect(stepSummit?.key).toBe('summit');
    });
  });

  describe('Progressão sequencial dos passos da jornada da Linha K', () => {
    const PHASES = ['trace', 'copy', 'memory'] as const;
    const kChars = CHARACTERS.filter((c) => c.module_id === MODULE_K);

    async function drawAllKCharacters(userId: string) {
      for (const c of kChars) {
        for (const phase of PHASES) {
          await saveWritingDrawing(userId, MODULE_K, {
            character_id: c.id,
            phase,
            svg: '<svg></svg>',
            stroke_count: c.stroke_count ?? 1,
          });
        }
      }
    }

    it('inicia com apenas o passo learn desbloqueado', async () => {
      const id = await newUser('k_prog_0');
      const steps = getJourneySteps(MODULE_K);
      const done = await getCompletedSteps(id, MODULE_K);
      const states = computeStepStates(done, false, steps);

      expect(states.learn).toBe('current');
      expect(states.questions).toBe('locked');
      expect(states.writing).toBe('locked');
      expect(states.romaji).toBe('locked');
      expect(states.words).toBe('locked');
      expect(states.summit).toBe('locked');
    });

    it('avança progressivamente através de cada passo da Linha K até o cume', async () => {
      const id = await newUser('k_prog_full');
      const steps = getJourneySteps(MODULE_K);

      // 1. Concluir learn
      expect(await completeStep(id, MODULE_K, 'learn')).toEqual({ ok: true });
      let done = await getCompletedSteps(id, MODULE_K);
      let states = computeStepStates(done, false, steps);
      expect(states.learn).toBe('completed');
      expect(states.questions).toBe('current');
      expect(states.writing).toBe('locked');

      // 2. Concluir questions (exercício sem erros)
      await finishExercise(id, 'ex-hiragana-k-char-romaji', 0);
      done = await getCompletedSteps(id, MODULE_K);
      states = computeStepStates(done, false, steps);
      expect(states.questions).toBe('completed');
      expect(states.writing).toBe('current');
      expect(states.romaji).toBe('locked');

      // 3. Concluir writing
      await drawAllKCharacters(id);
      expect(await completeStep(id, MODULE_K, 'writing')).toEqual({ ok: true });
      done = await getCompletedSteps(id, MODULE_K);
      states = computeStepStates(done, false, steps);
      expect(states.writing).toBe('completed');
      expect(states.romaji).toBe('current');
      expect(states.words).toBe('locked');

      // 4. Concluir romaji
      await finishExercise(id, 'ex-hiragana-k-romaji-char', 0);
      done = await getCompletedSteps(id, MODULE_K);
      states = computeStepStates(done, false, steps);
      expect(states.romaji).toBe('completed');
      expect(states.words).toBe('current');
      expect(states.summit).toBe('locked');

      // 5. Concluir words
      expect(await completeStep(id, MODULE_K, 'words')).toEqual({ ok: true });
      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-final')).toBe(false);
      await finishExercise(id, 'ex-hiragana-k-words-speedrun', 0);
      done = await getCompletedSteps(id, MODULE_K);
      states = computeStepStates(done, false, steps);
      expect(states.words).toBe('completed');
      expect(states.summit).toBe('current');

      // 6. Concluir summit
      await finishExercise(id, 'ex-hiragana-k-final', 0);
      done = await getCompletedSteps(id, MODULE_K);
      states = computeStepStates(done, false, steps);
      expect(states.summit).toBe('completed');

      expect(Object.values(states).every((s) => s === 'completed')).toBe(true);
    });
  });

  describe('Bloqueio e Desbloqueio de Exercícios (isExerciseUnlocked)', () => {
    it('mantém exercícios da Linha K bloqueados até o passo anterior ser concluído', async () => {
      const id = await newUser('k_ex_locked');

      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-char-romaji')).toBe(false);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-final')).toBe(false);

      await completeStep(id, MODULE_K, 'learn');
      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-char-romaji')).toBe(true);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-final')).toBe(false);
    });

    it('libera todos os exercícios para o usuário admin', async () => {
      const adminId = await newUser('admin');
      expect(await isExerciseUnlocked(adminId, 'ex-hiragana-k-char-romaji')).toBe(true);
      expect(await isExerciseUnlocked(adminId, 'ex-hiragana-k-final')).toBe(true);
    });
  });

  describe('Desafio de Tempo Linha K (isChallengeUnlocked)', () => {
    it('mantém challenge-linha-k-tempo bloqueado até o cume ser concluído', async () => {
      const id = await newUser('k_chal_lock');
      expect(await isChallengeUnlocked(id, 'challenge-linha-k-tempo')).toBe(false);

      // Conclui passos parciais
      await completeStep(id, MODULE_K, 'learn');
      await finishExercise(id, 'ex-hiragana-k-char-romaji', 0);
      expect(await isChallengeUnlocked(id, 'challenge-linha-k-tempo')).toBe(false);
    });

    it('desbloqueia challenge-linha-k-tempo após concluir o desafio final do cume', async () => {
      const id = await newUser('k_chal_unlock');
      const PHASES = ['trace', 'copy', 'memory'] as const;
      const kChars = CHARACTERS.filter((c) => c.module_id === MODULE_K);

      await completeStep(id, MODULE_K, 'learn');
      await finishExercise(id, 'ex-hiragana-k-char-romaji', 0);
      for (const c of kChars) {
        for (const phase of PHASES) {
          await saveWritingDrawing(id, MODULE_K, {
            character_id: c.id,
            phase,
            svg: '<svg></svg>',
            stroke_count: c.stroke_count ?? 1,
          });
        }
      }
      await completeStep(id, MODULE_K, 'writing');
      await finishExercise(id, 'ex-hiragana-k-romaji-char', 0);
      expect(await completeStep(id, MODULE_K, 'words')).toEqual({ ok: true });
      expect(await isExerciseUnlocked(id, 'ex-hiragana-k-final')).toBe(false);
      await finishExercise(id, 'ex-hiragana-k-words-speedrun', 0);
      await finishExercise(id, 'ex-hiragana-k-final', 0);

      expect(await isChallengeUnlocked(id, 'challenge-linha-k-tempo')).toBe(true);
    });

    it('desbloqueia challenge-linha-k-tempo imediatamente para o admin', async () => {
      const adminId = await newUser('admin');
      expect(await isChallengeUnlocked(adminId, 'challenge-linha-k-tempo')).toBe(true);
    });
  });
});
