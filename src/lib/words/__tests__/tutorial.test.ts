import { describe, it, expect } from 'vitest';
import { breakdownWord, buildGuidedItems } from '../tutorial';
import { WORDS, CHARACTERS } from '@/lib/content/data';

describe('breakdownWord', () => {
  it('splits a word into its hiragana with the sound of each', () => {
    const ue = WORDS.find((w) => w.kana === 'うえ')!;
    expect(breakdownWord(ue, CHARACTERS)).toEqual([
      { kana: 'う', romaji: 'u' },
      { kana: 'え', romaji: 'e' },
    ]);
  });

  it('keeps repeated characters', () => {
    const ii = WORDS.find((w) => w.kana === 'いい')!;
    expect(breakdownWord(ii, CHARACTERS).map((p) => p.romaji)).toEqual(['i', 'i']);
  });

  it('joined sounds always match the word romaji', () => {
    for (const w of WORDS) {
      expect(breakdownWord(w, CHARACTERS).map((p) => p.romaji).join('')).toBe(w.romaji);
    }
  });
});

describe('buildGuidedItems', () => {
  const items = buildGuidedItems(WORDS, CHARACTERS);

  it('practices every word twice: building it with the model visible, then picking its meaning', () => {
    expect(items).toHaveLength(WORDS.length * 2);
    for (const w of WORDS) {
      expect(items.filter((i) => i.word.id === w.id).map((i) => i.kind).sort()).toEqual(['build', 'meaning']);
    }
  });

  it('lets every build item be completed with its tiles', () => {
    for (const item of items.filter((i) => i.kind === 'build')) {
      const pool = [...item.options];
      for (const ch of [...item.word.kana]) {
        const at = pool.indexOf(ch);
        expect(at).toBeGreaterThanOrEqual(0);
        pool.splice(at, 1);
      }
      expect(item.answer).toBe(item.word.kana);
    }
  });

  it('gives meaning items unique options that include the right one', () => {
    for (const item of items.filter((i) => i.kind === 'meaning')) {
      expect(item.options).toContain(item.word.meaning);
      expect(new Set(item.options).size).toBe(item.options.length);
      expect(item.answer).toBe(item.word.meaning);
    }
  });

  it('introduces each word with its build item before its meaning item', () => {
    for (const w of WORDS) {
      const idx = (k: string) => items.findIndex((i) => i.word.id === w.id && i.kind === k);
      expect(idx('build')).toBeLessThan(idx('meaning'));
    }
  });
});
