import { describe, expect, it } from 'vitest';
import { WORDS } from '../data';

describe('conteúdo dos cards de vocabulário', () => {
  it('cobre as palavras dos três módulos e decompõe integralmente cada frase', () => {
    const words = WORDS.filter((word) => ['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-s'].includes(word.module_id));
    expect(words).toHaveLength(40);
    for (const word of words) {
      expect(word.example, word.id).toBeTruthy();
      const example = word.example!;
      expect(example.japanese, word.id).toContain(word.kana);
      expect(example.romaji && example.translation && example.tip, word.id).toBeTruthy();
      expect(example.vocabulary.map((entry) => entry.text).join(''), word.id)
        .toBe(example.japanese.replace(/[\s。、]/g, ''));
      expect(example.vocabulary.every((entry) => entry.meaning), word.id).toBe(true);
    }
  });
});
