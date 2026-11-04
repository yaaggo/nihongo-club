import { describe, it, expect } from 'vitest';
import {
  HIRAGANA_BASIC_ROWS,
  getAllHiraganaKanas,
  countSyllables,
} from '../syllabary';

describe('Hiragana Syllabary canonical dataset', () => {
  it('contains the canonical 46 basic characters', () => {
    const basicCount = countSyllables('basic');
    expect(basicCount).toBe(46);
  });

  it('contains the 25 dakuten/handakuten characters', () => {
    const dakutenCount = countSyllables('dakuten');
    expect(dakutenCount).toBe(25);
  });

  it('contains the 33 yōon combinations', () => {
    const yoonCount = countSyllables('yoon');
    expect(yoonCount).toBe(33);
  });

  it('flattens all kanas correctly without null cells', () => {
    const all = getAllHiraganaKanas();
    expect(all.length).toBe(46 + 25 + 33);
    expect(all).toContain('あ');
    expect(all).toContain('か');
    expect(all).toContain('さ');
    expect(all).toContain('ん');
    expect(all).toContain('が');
    expect(all).toContain('きゃ');
  });

  it('preserves vowel columns for basic grid', () => {
    const vowelRow = HIRAGANA_BASIC_ROWS[0];
    expect(vowelRow.name).toBe('Vogais');
    expect(vowelRow.cells.map((c) => c?.kana)).toEqual(['あ', 'い', 'う', 'え', 'お']);
    expect(vowelRow.cells.map((c) => c?.romaji)).toEqual(['a', 'i', 'u', 'e', 'o']);
  });
});
