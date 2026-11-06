import { describe, it, expect } from 'vitest';
import {
  getCumulativeCharacters,
  getCumulativeWords,
  generateExerciseQuestions,
  generateTimeModeQuestion,
  tilesFor,
} from '../generator';
import { CHARACTERS, WORDS } from '@/lib/content/data';

describe('Cumulative Learning Rule in Exercise Generator', () => {
  describe('getCumulativeCharacters', () => {
    it('returns exactly 5 characters for hiragana-vogais', () => {
      const chars = getCumulativeCharacters('hiragana-vogais');
      expect(chars).toHaveLength(5);
      const romajis = chars.map((c) => c.romaji);
      expect(romajis.sort()).toEqual(['a', 'e', 'i', 'o', 'u']);
    });

    it('returns exactly 10 characters for hiragana-linha-k (5 vogais + 5 linha-k)', () => {
      const chars = getCumulativeCharacters('hiragana-linha-k');
      expect(chars).toHaveLength(10);
      const romajis = chars.map((c) => c.romaji);
      expect(romajis.sort()).toEqual([
        'a', 'e', 'i', 'ka', 'ke', 'ki', 'ko', 'ku', 'o', 'u',
      ]);
      // Verify both modules are present
      expect(chars.filter((c) => c.module_id === 'hiragana-vogais')).toHaveLength(5);
      expect(chars.filter((c) => c.module_id === 'hiragana-linha-k')).toHaveLength(5);
    });

    it('returns no content when moduleId is unknown', () => {
      const chars = getCumulativeCharacters('unknown-module');
      expect(chars).toHaveLength(0);
      expect(chars).toEqual([]);
    });
  });

  describe('getCumulativeWords', () => {
    it('returns exactly 8 words for hiragana-vogais', () => {
      const words = getCumulativeWords('hiragana-vogais');
      expect(words).toHaveLength(8);
      words.forEach((w) => {
        expect(w.module_id).toBe('hiragana-vogais');
      });
    });

    it('returns exactly 22 words for hiragana-linha-k (8 vogais + 14 linha-k)', () => {
      const words = getCumulativeWords('hiragana-linha-k');
      expect(words).toHaveLength(22);
      expect(words.filter((w) => w.module_id === 'hiragana-vogais')).toHaveLength(8);
      expect(words.filter((w) => w.module_id === 'hiragana-linha-k')).toHaveLength(14);
    });

    it('returns no content when moduleId is unknown', () => {
      const words = getCumulativeWords('unknown-module');
      expect(words).toHaveLength(0);
      expect(words).toEqual([]);
    });
  });

  describe('tiles generation with duplicate characters', () => {
    it('produces sufficient tiles to assemble 4-character words with duplicates like おおきい', () => {
      const cumulativeChars = getCumulativeCharacters('hiragana-linha-k');
      const allKana = cumulativeChars.map((c) => c.japanese_character);
      const tiles = tilesFor('おおきい', allKana);

      // Must contain all kana from the cumulative set
      allKana.forEach((k) => {
        expect(tiles).toContain(k);
      });

      // Must have at least two お, one き, and one い
      const oCount = tiles.filter((t) => t === 'お').length;
      const iCount = tiles.filter((t) => t === 'い').length;
      const kiCount = tiles.filter((t) => t === 'き').length;

      expect(oCount).toBeGreaterThanOrEqual(2);
      expect(iCount).toBeGreaterThanOrEqual(1);
      expect(kiCount).toBeGreaterThanOrEqual(1);

      // Verify that 'おおきい' can be formed by consuming tiles
      const pool = [...tiles];
      for (const char of 'おおきい') {
        const index = pool.indexOf(char);
        expect(index).toBeGreaterThanOrEqual(0);
        pool.splice(index, 1);
      }

      // Also verify another duplicate case like いいえ (two い)
      const iieTiles = tilesFor('いいえ', allKana);
      expect(iieTiles.filter((t) => t === 'い').length).toBeGreaterThanOrEqual(2);
      const iiePool = [...iieTiles];
      for (const char of 'いいえ') {
        const index = iiePool.indexOf(char);
        expect(index).toBeGreaterThanOrEqual(0);
        iiePool.splice(index, 1);
      }
    });
  });

  describe('generateExerciseQuestions with cumulative data', () => {
    it('generates questions using only cumulative characters and words for hiragana-linha-k', () => {
      const cumulativeChars = getCumulativeCharacters('hiragana-linha-k');
      const cumulativeWords = getCumulativeWords('hiragana-linha-k');
      const allowedKana = new Set(cumulativeChars.map((c) => c.japanese_character));
      const allowedWordKanas = new Set(cumulativeWords.map((w) => w.kana));
      const allowedWordRomajis = new Set(cumulativeWords.map((w) => w.romaji));

      const questions = generateExerciseQuestions(
        'word',
        14,
        cumulativeChars,
        cumulativeWords
      );

      expect(questions).toHaveLength(14);
      for (const q of questions) {
        if (q.format === 'tiles') {
          // Tiles options must only come from cumulative kana (plus duplicate keys)
          q.options.forEach((opt) => {
            expect(allowedKana.has(opt)).toBe(true);
          });
          expect(allowedWordKanas.has(q.correctAnswer)).toBe(true);
        } else if (q.kind === 'word-choice-romaji') {
          // All options must be valid cumulative word romajis
          q.options.forEach((opt) => {
            expect(allowedWordRomajis.has(opt)).toBe(true);
          });
        } else if (q.kind === 'word-type-romaji' || q.kind === 'word-type-meaning') {
          expect(allowedWordKanas.has(q.prompt)).toBe(true);
        }
      }
    });
  });


    it('enforces that every question in Linha K exercises contains a Linha K syllable', () => {
      const cumulativeChars = getCumulativeCharacters('hiragana-linha-k');
      const cumulativeWords = getCumulativeWords('hiragana-linha-k');
      const kKana = new Set(['か', 'き', 'く', 'け', 'こ']);
      const kRomaji = new Set(['ka', 'ki', 'ku', 'ke', 'ko']);

      const questions = generateExerciseQuestions(
        'mixed',
        20,
        cumulativeChars,
        cumulativeWords,
        { currentModuleId: 'hiragana-linha-k' }
      );

      expect(questions).toHaveLength(20);
      for (const q of questions) {
        // Every question must feature at least one Linha K character in prompt, correctAnswer or accepted
        const inPrompt = [...q.prompt].some((ch) => kKana.has(ch) || kRomaji.has(ch)) || kRomaji.has(q.prompt);
        const inCorrect = [...q.correctAnswer].some((ch) => kKana.has(ch) || kRomaji.has(ch)) || kRomaji.has(q.correctAnswer);
        const inAccepted = q.accepted.some((ans) => [...ans].some((ch) => kKana.has(ch) || kRomaji.has(ch)));
        expect(inPrompt || inCorrect || inAccepted).toBe(true);
      }
    });

    it('early questions (~65%) use pure Linha K syllables, late questions (~35%) mix vowels with Linha K', () => {
      const cumulativeChars = getCumulativeCharacters('hiragana-linha-k');
      const cumulativeWords = getCumulativeWords('hiragana-linha-k');
      const kKana = new Set(['か', 'き', 'く', 'け', 'こ']);
      const vowelKana = new Set(['あ', 'い', 'う', 'え', 'お']);

      // Sorteio: repete as rodadas para a regra "alguma palavra mista no final" não depender de uma única sorte.
      let sawMixedWord = false;
      for (let run = 0; run < 30; run++) {
      const questions = generateExerciseQuestions(
        'word',
        14,
        cumulativeChars,
        cumulativeWords,
        { currentModuleId: 'hiragana-linha-k' }
      );

      const earlyCount = Math.floor(14 * 0.65); // 9 questions
      const early = questions.slice(0, earlyCount);
      const late = questions.slice(earlyCount);

      // In early word questions, only pure Linha K words should appear
      for (const q of early) {
        const kana = q.type === 'char_to_romaji' ? q.prompt : q.correctAnswer;
        if (typeof kana === 'string' && /^[あいうえおかきくけこ]+$/.test(kana)) {
          // Pure word: every kana must be Linha K
          for (const ch of kana) {
            expect(kKana.has(ch)).toBe(true);
            expect(vowelKana.has(ch)).toBe(false);
          }
        }
      }

      // In late questions, mixed words (Linha K + vowels) appear
      for (const q of late) {
        const kana = q.type === 'char_to_romaji' ? q.prompt : q.correctAnswer;
        if (typeof kana === 'string' && [...kana].some((ch) => vowelKana.has(ch))) {
          sawMixedWord = true;
        }
      }
      }
      expect(sawMixedWord).toBe(true);
    });

  describe('generateTimeModeQuestion with scoped characters and words', () => {
    it('restricts questions to vogais only when passed vogais cumulative pool', () => {
      const chars = getCumulativeCharacters('hiragana-vogais');
      const words = getCumulativeWords('hiragana-vogais');
      const allowedKana = new Set(chars.map((c) => c.japanese_character));
      const allowedRomaji = new Set(chars.map((c) => c.romaji));
      const allowedWordRomaji = new Set(words.map((w) => w.romaji));

      for (let i = 0; i < 25; i++) {
        const q = generateTimeModeQuestion(`q_v_${i}`, chars, words);
        if (q.format === 'tiles') {
          q.options.forEach((opt) => expect(allowedKana.has(opt)).toBe(true));
        } else if (q.kind === 'char-choice-romaji') {
          q.options.forEach((opt) => expect(allowedRomaji.has(opt)).toBe(true));
          expect(allowedKana.has(q.prompt)).toBe(true);
        } else if (q.kind === 'romaji-choice-char') {
          q.options.forEach((opt) => expect(allowedKana.has(opt)).toBe(true));
          expect(allowedRomaji.has(q.prompt)).toBe(true);
        } else if (q.kind === 'word-choice-romaji') {
          q.options.forEach((opt) => expect(allowedWordRomaji.has(opt)).toBe(true));
        }
      }
    });

    it('generates questions including Linha K when passed Linha K cumulative pool', () => {
      const chars = getCumulativeCharacters('hiragana-linha-k');
      const words = getCumulativeWords('hiragana-linha-k');
      const allowedKana = new Set(chars.map((c) => c.japanese_character));
      const kKana = new Set(['か', 'き', 'く', 'け', 'こ']);

      let sawLinhaK = false;
      for (let i = 0; i < 50; i++) {
        const q = generateTimeModeQuestion(`q_k_${i}`, chars, words);
        if (q.format === 'tiles') {
          q.options.forEach((opt) => expect(allowedKana.has(opt)).toBe(true));
          if (q.options.some((opt) => kKana.has(opt))) sawLinhaK = true;
        } else if (q.kind === 'char-choice-romaji' || q.kind === 'romaji-choice-char') {
          if (kKana.has(q.correctAnswer) || kKana.has(q.prompt)) sawLinhaK = true;
        }
      }
      expect(sawLinhaK).toBe(true);
    });
  });
});
