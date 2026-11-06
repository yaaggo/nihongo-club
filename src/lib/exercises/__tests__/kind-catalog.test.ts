import { describe, expect, it } from 'vitest';
import { QUESTION_DIFFICULTY, type QuestionKind } from '../difficulty';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '../generator';
import { MODULES } from '@/lib/content/data';
import { KIND_CATALOG, KIND_CATEGORIES, groupedKinds } from '../kind-catalog';

const kinds = Object.keys(QUESTION_DIFFICULTY) as QuestionKind[];

describe('catálogo de tipos de exercício', () => {
  it('descreve todos os tipos, sem sobras', () => {
    expect(Object.keys(KIND_CATALOG).sort()).toEqual([...kinds].sort());
    for (const kind of kinds) {
      expect(KIND_CATALOG[kind].name.length, kind).toBeGreaterThan(5);
      expect(KIND_CATALOG[kind].description.length, kind).toBeGreaterThan(20);
      expect(Object.keys(KIND_CATEGORIES)).toContain(KIND_CATALOG[kind].category);
    }
  });

  it('agrupa por categoria, do mais fácil para o mais difícil, sem repetir nem perder tipos', () => {
    const groups = groupedKinds();
    expect(groups.flatMap(group => group.kinds).sort()).toEqual([...kinds].sort());
    for (const group of groups) {
      const levels = group.kinds.map(kind => QUESTION_DIFFICULTY[kind]);
      expect(levels).toEqual([...levels].sort());
    }
  });
});

describe('geração de um tipo específico (onlyKind)', () => {
  const moduleId = 'hiragana-linha-r';
  const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);

  it.each(kinds)('gera exatamente uma questão do tipo %s', kind => {
    const questions = generateExerciseQuestions('mixed', 1, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES, onlyKind: kind });
    expect(questions).toHaveLength(1);
    expect(questions[0].kind).toBe(kind);
  });

  it('avisa quando o conteúdo não permite o tipo pedido', () => {
    expect(() => generateExerciseQuestions('mixed', 1, chars.slice(0, 3), [], { currentModuleId: moduleId, modules: MODULES, onlyKind: 'word-choice-meaning' })).toThrow(/não está disponível/);
    expect(() => generateExerciseQuestions('mixed', 1, chars, words, { currentModuleId: moduleId, modules: MODULES, connections: false, onlyKind: 'char-wires' })).toThrow(/não está disponível/);
  });
});
