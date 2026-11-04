import { describe, it, expect } from 'vitest';
import {
  HIRAGANA_BASIC_ROWS,
  HIRAGANA_DAKUTEN_ROWS,
  HIRAGANA_YOON_ROWS,
  KATAKANA_BASIC_ROWS,
  countSyllables,
  getLearnedWords,
  toKatakana,
} from '../syllabary';
import type { Word } from '@/types';

describe('Syllabary Model and Utilities', () => {
  it('counts 46 basic hiragana syllables correctly', () => {
    expect(countSyllables('basic')).toBe(46);
    expect(HIRAGANA_BASIC_ROWS.length).toBe(11);
  });

  it('counts 25 dakuten/handakuten and 33 yoon syllables', () => {
    expect(countSyllables('dakuten')).toBe(25);
    expect(HIRAGANA_DAKUTEN_ROWS.length).toBe(5);
    expect(countSyllables('yoon')).toBe(33);
    expect(HIRAGANA_YOON_ROWS.length).toBe(11);
  });

  it('counts 46 basic katakana syllables', () => {
    expect(countSyllables('katakana_basic')).toBe(46);
    expect(KATAKANA_BASIC_ROWS.length).toBe(11);
  });

  it('returns learned words based on seen characters and completed modules', () => {
    const mockWords: Word[] = [
      { id: 'w1', module_id: 'hiragana-vogais', kana: 'あい', romaji: 'ai', meaning: 'amor' },
      { id: 'w2', module_id: 'hiragana-vogais', kana: 'いえ', romaji: 'ie', meaning: 'casa' },
      { id: 'w3', module_id: 'hiragana-linha-k', kana: 'きく', romaji: 'kiku', meaning: 'ouvir' },
    ];

    // Only vowel syllables seen
    const seenOnlyVowels = ['あ', 'い', 'う', 'え', 'お'];
    const learnedVowels = getLearnedWords(seenOnlyVowels, mockWords, ['hiragana-vogais']);
    expect(learnedVowels.map((w) => w.id)).toEqual(['w1', 'w2']);

    // Vowels + K seen
    const seenWithK = ['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ'];
    const learnedAll = getLearnedWords(seenWithK, mockWords, ['hiragana-vogais', 'hiragana-linha-k']);
    expect(learnedAll.map((w) => w.id)).toEqual(['w1', 'w2', 'w3']);
  });

  it('does not mark a word learned just because its kana are known', () => {
    const word: Word = { id: 'new', module_id: 'future', kana: 'あい', romaji: 'ai', meaning: 'amor' };
    expect(getLearnedWords(['あ', 'い'], [word], [])).toEqual([]);
  });

  it('includes voiced, combined and small katakana equivalents', () => {
    expect(toKatakana('がぎゃっ')).toBe('ガギャッ');
  });
});
