import { describe, expect, it } from 'vitest';
import { generateExerciseQuestions } from '../generator';
import { CHARACTERS, WORDS, MODULES } from '@/lib/content/data';

const subject = (q: { id: string; kind: string }, index: number) => q.id.slice(`q_${index}_${q.kind}_`.length);

describe('questões seguidas nunca repetem o mesmo caractere/palavra', () => {
  for (const moduleId of ['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-s']) {
    for (const type of ['char_to_romaji', 'romaji_to_char', 'mixed', 'word'] as const) {
      it(`${moduleId} / ${type}`, () => {
        const chars = CHARACTERS.filter((c) => c.module_id === moduleId), words = WORDS.filter((w) => w.module_id === moduleId);
        for (let round = 0; round < 150; round++) {
          const questions = generateExerciseQuestions(type, 12, chars, words, { currentModuleId: moduleId, modules: MODULES });
          questions.forEach((q, i) => { if (i) expect(subject(q, i), `${type} #${i}`).not.toBe(subject(questions[i - 1], i - 1)); });
        }
      });
    }
  }
});
