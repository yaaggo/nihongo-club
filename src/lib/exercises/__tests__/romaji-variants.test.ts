import { describe, expect, it } from 'vitest';
import { romajiVariants } from '../kana';
import { isAnswerCorrect } from '../answers';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '../generator';
import { MODULES } from '@/lib/content/data';

describe('romaji digitado: Hepburn e teclado japonês', () => {
  it('gera as grafias mais comuns de sha, cha e ja', () => {
    expect(romajiVariants('sha')).toEqual(expect.arrayContaining(['sha', 'sya']));
    expect(romajiVariants('cho')).toEqual(expect.arrayContaining(['cho', 'tyo', 'cyo']));
    expect(romajiVariants('ja')).toEqual(expect.arrayContaining(['ja', 'zya', 'jya']));
    expect(romajiVariants('shuuji')).toEqual(expect.arrayContaining(['shuuji', 'syuuji']));
  });
  it('não mexe no que não é combinação', () => {
    for (const plain of ['shi', 'chi', 'ji', 'tsu', 'ka', 'ryokou', 'kyou']) expect(romajiVariants(plain)).toContain(plain);
    expect(romajiVariants('shi')).toEqual(['shi']);
    expect(romajiVariants('chi')).toEqual(['chi']);
    expect(romajiVariants('ji')).toEqual(['ji']);
  });
  it('digitar uma combinação aceita Hepburn e as variantes, mas nunca outra sílaba', () => {
    const accepted = romajiVariants('jo');
    expect(isAnswerCorrect('typed', 'jo', accepted)).toBe(true);
    expect(isAnswerCorrect('typed', 'JYO', accepted)).toBe(true);
    expect(isAnswerCorrect('typed', 'zyo', accepted)).toBe(true);
    expect(isAnswerCorrect('typed', 'ju', accepted)).toBe(false);
    expect(isAnswerCorrect('typed', 'ji o', accepted)).toBe(false);
  });
  it('as perguntas de digitação do módulo aceitam sya/tya/zya e a resposta exibida segue Hepburn', () => {
    const moduleId = 'hiragana-combinacoes-j';
    const chars = getCumulativeCharacters(moduleId), words = getCumulativeWords(moduleId);
    let checked = 0;
    for (let run = 0; run < 60 && checked < 3; run++) {
      const [q] = generateExerciseQuestions('mixed', 1, chars, words, { profile: 'progressive', currentModuleId: moduleId, modules: MODULES, onlyKind: 'char-type-romaji' });
      if (!/^(sh|ch|j)[auo]$/.test(q.correctAnswer ?? '')) continue;
      checked++;
      expect(q.accepted).toContain(q.correctAnswer);
      expect(q.accepted.length).toBeGreaterThan(1);
      expect(q.correctAnswer).not.toMatch(/y[auo]$|^t|^z/);
    }
    expect(checked).toBeGreaterThan(0);
  });
});
