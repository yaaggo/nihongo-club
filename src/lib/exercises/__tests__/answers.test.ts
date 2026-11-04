import { describe, it, expect } from 'vitest';
import { normalizeAnswer, isAnswerCorrect, hashAnswer, isClientAnswerCorrect } from '../answers';
import { WORDS } from '@/lib/content/data';

describe('normalizeAnswer', () => {
  it('ignores case, accents, punctuation and extra spaces', () => {
    expect(normalizeAnswer('  Em   CIMA! ')).toBe('em cima');
    expect(normalizeAnswer('Peíxe')).toBe('peixe');
  });
});

describe('isAnswerCorrect', () => {
  it('matches choice and tiles answers exactly', () => {
    expect(isAnswerCorrect('choice', 'a', ['a'])).toBe(true);
    expect(isAnswerCorrect('choice', 'A', ['a'])).toBe(false);
    expect(isAnswerCorrect('tiles', 'あい', ['あい'])).toBe(true);
    expect(isAnswerCorrect('tiles', 'いあ', ['あい'])).toBe(false);
  });

  it('accepts typed answers case-insensitively and any alias', () => {
    expect(isAnswerCorrect('typed', ' AI ', ['ai'])).toBe(true);
    expect(isAnswerCorrect('typed', 'lar', ['casa', 'lar'])).toBe(true);
    expect(isAnswerCorrect('typed', 'cachorro', ['casa', 'lar'])).toBe(false);
  });

  it('never accepts an empty answer', () => {
    expect(isAnswerCorrect('typed', '   ', ['ai'])).toBe(false);
    expect(isAnswerCorrect('choice', '', ['a'])).toBe(false);
  });
});

describe('isClientAnswerCorrect', () => {
  it('validates choice answers against hashed values', () => {
    const hashes = ['a', 'casa'].map((w) => hashAnswer(w, 'choice'));
    expect(isClientAnswerCorrect('choice', 'a', hashes)).toBe(true);
    expect(isClientAnswerCorrect('choice', 'A', hashes)).toBe(false);
    expect(isClientAnswerCorrect('choice', 'bola', hashes)).toBe(false);
  });

  it('validates typed answers normalizing accents and casing', () => {
    const hashes = ['peixe', 'azul'].map((w) => hashAnswer(w, 'typed'));
    expect(isClientAnswerCorrect('typed', ' Peíxe! ', hashes)).toBe(true);
    expect(isClientAnswerCorrect('typed', 'AZUL', hashes)).toBe(true);
    expect(isClientAnswerCorrect('typed', 'vermelho', hashes)).toBe(false);
  });

  it('returns undefined when hashes are missing', () => {
    expect(isClientAnswerCorrect('choice', 'a', undefined)).toBeUndefined();
    expect(isClientAnswerCorrect('choice', 'a', [])).toBeUndefined();
  });
});

describe('words content', () => {
  it('has eight vowel-only words with unique romaji and at least one accepted meaning', () => {
    const vowelWords = WORDS.filter((w) => w.module_id === 'hiragana-vogais');
    expect(vowelWords).toHaveLength(8);
    expect(new Set(vowelWords.map((w) => w.romaji)).size).toBe(8);
    for (const w of vowelWords) {
      expect(w.kana).toMatch(/^[あいうえお]+$/);
      expect([w.meaning, ...(w.aliases ?? [])].length).toBeGreaterThan(0);
    }
  });
});
