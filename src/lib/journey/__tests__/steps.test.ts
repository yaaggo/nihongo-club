import { describe, it, expect } from 'vitest';
import {
  JOURNEY_STEPS,
  computeStepStates,
  canComplete,
  exerciseIdForStep,
  getJourneySteps,
  normalizeJourneyTitles,
  StepKey,
} from '../steps';

describe('journey steps', () => {
  it('uses short titles in each default journey and preserves custom saved titles', () => {
    for (const moduleId of ['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-s']) {
      expect(getJourneySteps(moduleId).map((step) => step.title)).toEqual([
        'Introdução', 'Quiz', 'Caligrafia', 'Romaji', 'Palavras', 'Velocidade', 'Desafio final',
      ]);
    }
    const saved = [
      { ...JOURNEY_STEPS[0], title: 'Aprender Linha K' },
      { ...JOURNEY_STEPS[1], title: 'Meu exercício personalizado' },
    ];
    expect(normalizeJourneyTitles(saved).map((step) => step.title)).toEqual(['Introdução', 'Meu exercício personalizado']);
  });
  it('lists the seven steps in order', () => {
    expect(JOURNEY_STEPS.map((s) => s.key)).toEqual([
      'learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit',
    ]);
  });

  it('starts with only the first step current', () => {
    const states = computeStepStates(new Set());
    expect(states.learn).toBe('current');
    expect(states.questions).toBe('locked');
    expect(states.summit).toBe('locked');
  });

  it('advances the current step as steps complete', () => {
    const states = computeStepStates(new Set<StepKey>(['learn']));
    expect(states.learn).toBe('completed');
    expect(states.questions).toBe('current');
    expect(states.writing).toBe('locked');
  });

  it('makes the summit current only after the six prerequisites', () => {
    const done = new Set<StepKey>(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun']);
    expect(computeStepStates(done).summit).toBe('current');
  });

  it('marks everything completed when all done', () => {
    const done = new Set<StepKey>(JOURNEY_STEPS.map((s) => s.key));
    expect(Object.values(computeStepStates(done)).every((s) => s === 'completed')).toBe(true);
  });

  it('only lets the current or already completed step be completed', () => {
    expect(canComplete(new Set(), 'questions')).toBe(false);
    expect(canComplete(new Set(), 'learn')).toBe(true);
    expect(canComplete(new Set<StepKey>(['learn']), 'learn')).toBe(true);
  });

  it('maps exercise steps to exercise ids', () => {
    expect(exerciseIdForStep('questions')).toBe('ex-hiragana-vowels-char-to-romaji');
    expect(exerciseIdForStep('romaji')).toBe('ex-hiragana-vowels-romaji-to-char');
    expect(exerciseIdForStep('words_speedrun')).toBe('ex-hiragana-vowels-words-speedrun');
    expect(exerciseIdForStep('summit')).toBe('ex-hiragana-vowels-final');
    expect(exerciseIdForStep('words')).toBeUndefined();
    expect(exerciseIdForStep('learn')).toBeUndefined();
  });

  it('does not count a step as completed before the ones that precede it', () => {
    const states = computeStepStates(new Set<StepKey>(['summit']));
    expect(states.learn).toBe('current');
    expect(states.summit).toBe('locked');
    expect(canComplete(new Set<StepKey>(['summit']), 'summit')).toBe(false);
  });

  it('keeps later steps locked when an earlier one is missing', () => {
    const states = computeStepStates(new Set<StepKey>(['learn', 'writing', 'words']));
    expect(states.questions).toBe('current');
    expect(states.writing).toBe('locked');
    expect(states.words).toBe('locked');
  });
});
