import { describe, expect, it } from 'vitest';
import { createKanaTypeTrace } from '../kana-type-result';

const words = [{ hiragana: 'ねこ', romaji: 'neko' }, { hiragana: 'ほん', romaji: 'hon' }];

describe('métricas do KanaType', () => {
  it('calcula WPM, conserva o erro já corrigido e inclui a hesitação no tempo da palavra', () => {
    const trace = createKanaTypeTrace();
    trace.update('n', words, 'romaji', 0);
    trace.update('neko', words, 'romaji', 100);
    trace.update('neko ', words, 'romaji', 500);
    trace.update('neko h', words, 'romaji', 1_300);
    trace.update('neko hx', words, 'romaji', 1_500);
    trace.update('neko h', words, 'romaji', 1_650);
    const result = trace.finish('neko hon', words, { mode: 'words', goal: 'all', script: 'romaji' }, 3_000);
    expect(result.summary).toMatchObject({ speed: 32, accuracy: 88, elapsedMs: 3_000 });
    expect(result.raw).toBe(36);
    expect(result.units).toEqual({ correct: 7, wrong: 0, extra: 0, missing: 0 });
    expect(result.samples.map(({ errors }) => errors)).toEqual([0, 1, 0]);
    expect(result.heat).toEqual([
      { word: 'neko', ms: 500, state: 'right', errors: 0 },
      { word: 'hon', ms: 2_500, state: 'right', errors: 1 },
    ]);
  });

  it('conta os kana convertidos e ignora consoantes ainda em composição', () => {
    const trace = createKanaTypeTrace();
    trace.update('n', words, 'hiragana', 0);
    trace.update('neko ', words, 'hiragana', 950);
    trace.update('neko ho', words, 'hiragana', 2_200);
    const result = trace.finish('neko hon', words, { mode: 'words', goal: 'all', script: 'hiragana' }, 3_000);
    expect(result.summary).toMatchObject({ speed: 80, accuracy: 100 });
    expect(result.units.correct).toBe(4);
    expect(result.errors).toBe(0);
  });
});
