// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion, toCompetitiveQuestion } from '../generator';
import { publicQuestion } from '@/lib/duels/rules';
import { CHARACTERS, MODULES, WORDS } from '@/lib/content/data';

const TILES_KINDS = ['romaji-tiles-chars', 'audio-tiles-word', 'meaning-tiles-word', 'romaji-tiles-word'] as const;

describe('questões de montar informam os kana liberados (teclado de kana)', () => {
  for (const moduleId of ['hiragana-vogais', 'hiragana-linha-k']) {
    it(`${moduleId}: toda montagem leva a lista completa de kana do módulo`, () => {
      const chars = CHARACTERS.filter(c => c.module_id === moduleId);
      const words = WORDS.filter(w => w.module_id === moduleId);
      let seen = 0;
      for (const kind of TILES_KINDS) {
        if (kind !== 'romaji-tiles-chars' && words.length === 0) continue;
        for (const q of generateExerciseQuestions('mixed', 6, chars, words, { currentModuleId: moduleId, modules: MODULES, onlyKind: kind })) {
          if (q.format !== 'tiles') continue;
          seen++;
          expect(q.keyboard, kind).toBeDefined();
          for (const char of chars) expect(q.keyboard).toContain(char.japanese_character);
          // A lista não tem repetidas (as peças da grade antiga podem ter).
          expect(new Set(q.keyboard).size).toBe(q.keyboard!.length);
          // As três projeções para o cliente preservam a lista.
          expect(toClientQuestion(q).keyboard).toEqual(q.keyboard);
          expect(toCompetitiveQuestion(q).keyboard).toEqual(q.keyboard);
          expect(publicQuestion(q).keyboard).toEqual(q.keyboard);
        }
      }
      expect(seen).toBeGreaterThan(0);
    });
  }

  it('mesmo nas primeiras questões (peças só do módulo atual), o teclado traz todos os kana já aprendidos', () => {
    const moduleId = 'hiragana-linha-t';
    const chars = getCumulativeCharacters(moduleId);
    const words = getCumulativeWords(moduleId);
    let seen = 0;
    for (const kind of TILES_KINDS) {
      for (const q of generateExerciseQuestions('mixed', 12, chars, words, { currentModuleId: moduleId, modules: MODULES, onlyKind: kind })) {
        if (q.format !== 'tiles') continue;
        seen++;
        for (const char of chars) expect(q.keyboard, `${kind} ${q.id}`).toContain(char.japanese_character);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('questões que não são de montar não levam a lista', () => {
    const chars = CHARACTERS.filter(c => c.module_id === 'hiragana-vogais');
    for (const q of generateExerciseQuestions('char_to_romaji', 4, chars)) expect(q.keyboard).toBeUndefined();
  });
});
