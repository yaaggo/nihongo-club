import { describe, expect, it } from 'vitest';
import { generateExerciseQuestions, getCumulativeCharacters, toClientQuestion } from '../generator';
import { publicQuestion } from '@/lib/duels/rules';
import { WORDS, MODULES } from '@/lib/content/data';

describe('sequências sorteadas de kana levam os pedaços para o áudio', () => {
  it('cada kana da sequência vira um pedaço, chega ao navegador e ao duelo, e só nas questões de sequência', () => {
    const chars = getCumulativeCharacters('hiragana-linha-k');
    const words = WORDS.filter((w) => chars.some((c) => c.module_id === w.module_id));
    const questions = generateExerciseQuestions('mixed', 12, chars, words, { currentModuleId: 'hiragana-linha-k', modules: MODULES, onlyKind: 'audio-type-sequence' });
    const sequences = questions.filter((q) => q.kind === 'audio-type-sequence');
    expect(sequences.length).toBeGreaterThan(0);
    for (const q of sequences) {
      expect(q.audioParts).toHaveLength(3);
      expect(q.audioParts!.join('')).toBe(q.audioPrompt);
      expect(toClientQuestion(q).audioParts).toEqual(q.audioParts);
      expect(publicQuestion(q).audioParts).toEqual(q.audioParts);
    }
    const others = generateExerciseQuestions('mixed', 12, chars, words, { currentModuleId: 'hiragana-linha-k', modules: MODULES, onlyKind: 'sequence-type-romaji' });
    for (const q of others) expect(q.audioParts).toBeUndefined();
  });
});
