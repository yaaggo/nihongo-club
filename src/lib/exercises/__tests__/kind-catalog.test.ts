import { describe, expect, it } from 'vitest';
import { QUESTION_DIFFICULTY, RULE_QUESTION_KINDS, type QuestionKind } from '../difficulty';
import { generateRuleQuestions } from '../rules';
import { RULES } from '@/lib/content/regras';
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
    // Os tipos de regra de leitura saem do gerador dos módulos de regra (o laboratório do admin faz o mesmo).
    if (RULE_QUESTION_KINDS.includes(kind)) {
      const generated = RULES.flatMap(rule => { try { return generateRuleQuestions(rule, 'desafio-final', 1, getCumulativeCharacters(rule.module.id), getCumulativeWords(rule.module.id), kind); } catch { return []; } });
      expect(generated.length).toBeGreaterThan(0);
      expect(generated.every(q => q.kind === kind)).toBe(true);
      return;
    }
    const questions = generateExerciseQuestions('mixed', 1, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES, onlyKind: kind });
    expect(questions).toHaveLength(1);
    expect(questions[0].kind).toBe(kind);
  });

  it('avisa quando o conteúdo não permite o tipo pedido', () => {
    expect(() => generateExerciseQuestions('mixed', 1, chars.slice(0, 3), [], { currentModuleId: moduleId, modules: MODULES, onlyKind: 'word-choice-meaning' })).toThrow(/não está disponível/);
    expect(() => generateExerciseQuestions('mixed', 1, chars, words, { currentModuleId: moduleId, modules: MODULES, connections: false, onlyKind: 'char-wires' })).toThrow(/não está disponível/);
  });
});
