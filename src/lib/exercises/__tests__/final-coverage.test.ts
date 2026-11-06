import { describe, expect, it } from 'vitest';
import { MODULES } from '@/lib/content/data';
import { QUESTION_DIFFICULTY, QUESTION_MODELS, finalQuestionCount, questionModel, type QuestionKind } from '../difficulty';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '../generator';

const ALL = Object.keys(QUESTION_DIFFICULTY) as QuestionKind[];
type Chars = ReturnType<typeof getCumulativeCharacters>;
type Words = ReturnType<typeof getCumulativeWords>;

/** Modelos que o conteúdo do módulo comporta (descobertos pedindo cada variação separadamente). */
function availableModels(moduleId: string, chars: Chars, words: Words) {
  const kinds = ALL.filter(kind => {
    try { generateExerciseQuestions('mixed', 1, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES, onlyKind: kind }); return true; } catch { return false; }
  });
  return new Set(kinds.map(questionModel));
}

describe('modelos de questão', () => {
  it('toda variação pertence a um modelo conhecido e todos os modelos têm variações', () => {
    expect(new Set(ALL.map(questionModel))).toEqual(new Set(QUESTION_MODELS));
    expect(questionModel('word-search')).toBe('search');
    expect(questionModel('audio-choice-char')).toBe('audio');
    expect(questionModel('romaji-tiles-word')).toBe('tiles');
    expect(questionModel('word-type-meaning')).toBe('typed');
    expect(questionModel('meaning-word-wires')).toBe('wires');
    expect(questionModel('char-connections')).toBe('connections');
    expect(questionModel('word-choice-romaji')).toBe('choice');
  });
});

describe('garantia de cobertura dos modelos no desafio final', () => {
  it.each(['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-s', 'hiragana-linha-r', 'hiragana-linha-w-n', 'hiragana-dakuten-g', 'hiragana-combinacoes-ky'])('%s: toda rodada traz todos os modelos que o conteúdo comporta', moduleId => {
    const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);
    const models = availableModels(moduleId, chars, words);
    expect(models.size).toBeGreaterThanOrEqual(6);
    const current = MODULES.find(item => item.id === moduleId)!;
    for (let run = 0; run < 40; run++) {
      const count = Math.min(56, finalQuestionCount(current.order_index) - (run % 3) * 4);
      const questions = generateExerciseQuestions('mixed', count, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES });
      expect(questions).toHaveLength(count);
      expect(new Set(questions.map(q => questionModel(q.kind!)))).toEqual(models);
      const levels = questions.map(q => q.difficulty!);
      expect(levels).toEqual([...levels].sort());
    }
  });

  it('o que o conteúdo não comporta não é exigido (Vogais não têm caça-palavras)', () => {
    const chars = getCumulativeCharacters('hiragana-vogais'), words = getCumulativeWords('hiragana-vogais');
    expect(availableModels('hiragana-vogais', chars, words).has('search')).toBe(false);
    const questions = generateExerciseQuestions('mixed', 32, chars, words, { profile: 'progressive', currentModuleId: 'hiragana-vogais', modules: MODULES });
    expect(questions.some(q => q.kind === 'word-search')).toBe(false);
    expect(questions).toHaveLength(32);
  });

  it('em rodadas equilibradas e mais curtas, com perguntas suficientes, nenhum modelo some', () => {
    const moduleId = 'hiragana-linha-k';
    const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);
    const models = availableModels(moduleId, chars, words);
    for (let run = 0; run < 40; run++) {
      const count = models.size + (run % 20);
      const questions = generateExerciseQuestions('mixed', count, chars, words, { profile: 'balanced', currentModuleId: moduleId, modules: MODULES });
      expect(new Set(questions.map(q => questionModel(q.kind!)))).toEqual(models);
    }
  });

  it('não força todas as variações: dentro de um modelo continua variando de rodada para rodada', () => {
    const moduleId = 'hiragana-linha-k';
    const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);
    const signatures = new Set<string>();
    for (let run = 0; run < 30; run++) {
      const questions = generateExerciseQuestions('mixed', 14, chars, words, { profile: 'balanced', currentModuleId: moduleId, modules: MODULES });
      signatures.add(questions.map(q => q.kind).sort().join());
    }
    expect(signatures.size).toBeGreaterThan(5);
  });

  it('os modelos de tabuleiro continuam aparecendo uma variação só por rodada', () => {
    const moduleId = 'hiragana-linha-s';
    const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);
    for (let run = 0; run < 30; run++) {
      const questions = generateExerciseQuestions('mixed', 40, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES });
      for (const kind of ['word-wires', 'word-meaning-wires', 'meaning-word-wires', 'word-connections', 'word-search'] as const) {
        expect(questions.filter(q => q.kind === kind).length, kind).toBeLessThanOrEqual(1);
      }
    }
  });
});
