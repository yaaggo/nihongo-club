import { describe, it, expect } from 'vitest';
import {
  generateExerciseQuestions,
  generateSingleChallengeQuestion,
  generateTimeModeQuestion,
  toClientQuestion,
  GeneratedQuestion,
} from '../generator';
import { isAnswerCorrect } from '../answers';
import { splitKana } from '../kana';
import { WORDS, EXERCISES, CHARACTERS } from '@/lib/content/data';

const KANA = ['あ', 'い', 'う', 'え', 'お'];

function expectValidShape(q: GeneratedQuestion) {
  expect(q.accepted.length).toBeGreaterThan(0);
  expect(q.correctAnswer).toBe(q.accepted[0]);
  expect(isAnswerCorrect(q.format, q.correctAnswer, q.accepted)).toBe(true);

  if (q.format === 'choice') {
    expect(q.options.length).toBeGreaterThanOrEqual(2);
    expect(q.options).toContain(q.correctAnswer);
    expect(new Set(q.options).size).toBe(q.options.length);
  } else if (q.format === 'typed') {
    expect(q.options).toEqual([]);
  } else if (q.format === 'search') {
    // Caça-palavras: grade 5x5 com 4 palavras, sem opções nem peças.
    expect(q.options).toEqual([]);
    expect(q.wordSearch!.cells).toHaveLength(25);
    expect(q.wordSearch!.words).toHaveLength(4);  } else if (q.format === 'connections') {
    // Fios: 4 pares em 8 peças; conexões: grade de 16 peças.
    expect(q.connections!.tiles).toHaveLength(q.kind?.endsWith('-wires') ? 8 : 16);
    expect(q.connections!.requiredPairs).toBe(4);
  } else {
    // tiles: a resposta precisa ser formável com as peças (contando repetições)
    const pool = [...q.options];
    for (const ch of splitKana(q.correctAnswer, q.options)) {
      const i = pool.indexOf(ch);
      expect(i).toBeGreaterThanOrEqual(0);
      pool.splice(i, 1);
    }
    expect(q.options.length).toBeGreaterThan(q.correctAnswer.length);
  }
}

describe('Exercise question generators', () => {
  it('char_to_romaji mixes clicking and typing the romaji of a character', () => {
    const questions = generateExerciseQuestions('char_to_romaji', 6, CHARACTERS.filter((c) => c.module_id === 'hiragana-vogais'));
    expect(questions).toHaveLength(6);
    questions.forEach((q) => {
      expectValidShape(q);
      expect(['choice', 'typed', 'connections']).toContain(q.format);
      if (q.format !== 'connections') {
        expect(KANA).toContain(q.prompt);
        expect(['a', 'i', 'u', 'e', 'o']).toContain(q.correctAnswer);
      }
    });
    expect(new Set(questions.map((q) => q.format)).size).toBe(3);
  });

  it('romaji_to_char mixes clicking and building with hiragana tiles', () => {
    const questions = generateExerciseQuestions('romaji_to_char', 6, CHARACTERS, WORDS, { currentModuleId: 'hiragana-linha-r' });
    questions.forEach((q) => {
      expectValidShape(q);
      expect(['choice', 'tiles', 'connections']).toContain(q.format);
      if(q.format !== 'connections') expect(q.type).toBe('romaji_to_char');
    });
    expect(new Set(questions.map((q) => q.format)).size).toBe(3);
  });

  it('word covers reading, translation, construction and listening formats', () => {
    // Catorze tipos de palavra (com fios e caça-palavras): uma questão de cada, para a verificação abaixo nunca depender do sorteio.
    const questions = generateExerciseQuestions('word', 14, CHARACTERS, WORDS, { currentModuleId: 'hiragana-linha-r' });
    expect(new Set(questions.map((q) => q.kind)).size).toBe(14);
    questions.forEach(expectValidShape);

    const typedMeaning = questions.find((q) => q.kind === 'word-type-meaning');
    const word = WORDS.find((w) => w.kana === typedMeaning?.prompt);
    expect(word).toBeDefined();
    expect(typedMeaning!.accepted).toEqual(expect.arrayContaining([word!.meaning, ...(word!.aliases ?? [])]));
  });

  it('mixed uses every format', () => {
    const questions = generateExerciseQuestions('mixed', 10, CHARACTERS, WORDS, { currentModuleId: 'hiragana-linha-r' });
    expect(questions).toHaveLength(10);
    questions.forEach(expectValidShape);
    expect(new Set(questions.map((q) => q.format))).toEqual(new Set(['choice', 'typed', 'tiles', 'connections', 'search']));
  });

  it('gives each question a unique id', () => {
    const ids = generateExerciseQuestions('mixed', 10).map((q) => q.id);
    expect(new Set(ids).size).toBe(10);
  });

  it('strips answers before sending a question to the client', () => {
    const q = generateExerciseQuestions('word', 5)[0];
    const client = toClientQuestion(q) as unknown as Record<string, unknown>;
    expect(client.accepted).toBeUndefined();
    expect(client.correctAnswer).toBeUndefined();
    expect(client.format).toBe(q.format);
  });

  it('keeps the survival challenge generator multiple-choice only', () => {
    for (let i = 0; i < 20; i++) {
      const q = generateSingleChallengeQuestion();
      expect(q.format).toBe('choice');
      expect(q.options).toContain(q.correctAnswer);
    }
    const q1 = generateSingleChallengeQuestion();
    const q2 = generateSingleChallengeQuestion(q1.id.split('_')[0]);
    expect(q2.options).toContain(q2.correctAnswer);
  });

  it('time mode produces valid questions of every format over many draws', () => {
    const formats = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < 200; i++) {
      const q = generateTimeModeQuestion(last);
      expectValidShape(q);
      expect(q.id).not.toBe(last);
      formats.add(q.format);
      last = q.id;
    }
    expect(formats).toEqual(new Set(['choice', 'typed', 'tiles', 'connections']));
  });

  it('registers the words exercise as available', () => {
    const ex = EXERCISES.find((e) => e.id === 'ex-hiragana-vowels-words-speedrun');
    expect(ex?.exercise_type).toBe('word');
    expect(ex?.is_available).toBe(true);
    expect(CHARACTERS.length).toBeGreaterThan(0);
  });
});
