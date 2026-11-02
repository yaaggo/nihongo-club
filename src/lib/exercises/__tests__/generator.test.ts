import { describe, it, expect } from 'vitest';
import { generateExerciseQuestions, generateSingleChallengeQuestion } from '../generator';
import { WORDS, EXERCISES } from '@/lib/content/data';

describe('Exercise & Challenge Question Generators', () => {
  it('generates the specified count of questions for char_to_romaji', () => {
    const questions = generateExerciseQuestions('char_to_romaji', 5);
    expect(questions.length).toBe(5);

    questions.forEach((q) => {
      expect(q.type).toBe('char_to_romaji');
      expect(q.options.length).toBe(5);
      expect(q.options).toContain(q.correctAnswer);
      expect(['あ', 'い', 'う', 'え', 'お']).toContain(q.prompt);
    });
  });

  it('generates questions for romaji_to_char', () => {
    const questions = generateExerciseQuestions('romaji_to_char', 5);
    expect(questions.length).toBe(5);

    questions.forEach((q) => {
      expect(q.type).toBe('romaji_to_char');
      expect(q.options.length).toBe(5);
      expect(q.options).toContain(q.correctAnswer);
      expect(['a', 'i', 'u', 'e', 'o']).toContain(q.prompt);
    });
  });

  it('generates mixed mode questions with alternating directions', () => {
    const questions = generateExerciseQuestions('mixed', 4);
    expect(questions.length).toBe(4);
    expect(questions[0].type).toBe('char_to_romaji');
    expect(questions[1].type).toBe('romaji_to_char');
  });

  it('generates single challenge question avoiding last character when possible', () => {
    const q1 = generateSingleChallengeQuestion();
    expect(q1.options.length).toBe(5);
    expect(q1.options).toContain(q1.correctAnswer);

    // Call again passing q1 character id
    const q2 = generateSingleChallengeQuestion(q1.id.split('_')[0]);
    expect(q2.options).toContain(q2.correctAnswer);
  });

  it('generates word questions from the module words', () => {
    const questions = generateExerciseQuestions('word', 5);
    expect(questions.length).toBe(5);

    questions.forEach((q) => {
      expect(q.options).toContain(q.correctAnswer);
      expect(new Set(q.options).size).toBe(q.options.length);
      if (q.type === 'char_to_romaji') {
        expect(WORDS.map((w) => w.kana)).toContain(q.prompt);
      } else {
        expect(WORDS.map((w) => w.romaji)).toContain(q.prompt);
      }
    });
  });

  it('registers the words exercise as available', () => {
    const ex = EXERCISES.find((e) => e.id === 'ex-hiragana-vowels-words');
    expect(ex?.exercise_type).toBe('word');
    expect(ex?.is_available).toBe(true);
  });
});
