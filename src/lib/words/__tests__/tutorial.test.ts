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

  it('introduces every word with a model before progressively mixing all word exercise formats', () => {
    expect(items).toHaveLength(WORDS.length + Math.max(12, WORDS.length));
    expect(items.slice(0, WORDS.length).every((item) => item.kind === 'build')).toBe(true);
    const practice = items.slice(WORDS.length);
    expect(new Set(practice.map((item) => item.question?.kind)).size).toBe(9);
    const levels = practice.map((item) => item.question!.difficulty!);
    expect(levels).toEqual([...levels].sort());
  });

  it('lets every build item be completed with its tiles', () => {
    for (const item of items.filter((i) => i.kind === 'build')) {
      const pool = [...item.options];
      for (const { kana: ch } of breakdownWord(item.word, CHARACTERS)) {
        const at = pool.indexOf(ch);
        expect(at).toBeGreaterThanOrEqual(0);
        pool.splice(at, 1);
      }
      expect(item.answer).toBe(item.word.kana);
    }
  });

  it('keeps every generated answer valid and introduces its word before independent practice', () => {
    for (const item of items.filter((item) => item.kind === 'exercise')) {
      expect(item.accepted).toContain(item.answer);
      expect(items.findIndex((first) => first.kind === 'build' && first.word.id === item.word.id)).toBeLessThan(items.indexOf(item));
      if (item.question?.format === 'choice') expect(item.options).toContain(item.answer);
    }
  });
});
