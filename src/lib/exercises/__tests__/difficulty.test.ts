import { describe, expect, it } from 'vitest';
import { CHARACTERS, EXERCISES, WORDS } from '@/lib/content/data';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion } from '../generator';
import { finalQuestionCount, QUESTION_DIFFICULTY, RULE_QUESTION_KINDS } from '../difficulty';
import { isAnswerCorrect } from '../answers';

describe('progressive assessments', () => {
  it.each(['hiragana-vogais', 'hiragana-linha-k'])('covers the complete curriculum in increasing difficulty: %s', (moduleId) => {
    const exercise = EXERCISES.find((e) => e.module_id === moduleId && e.exercise_type === 'mixed')!;
    const chars = getCumulativeCharacters(moduleId);
    const words = getCumulativeWords(moduleId);
    const questions = generateExerciseQuestions('mixed', exercise.question_count, chars, words, { profile: 'progressive' });
    expect(questions).toHaveLength(moduleId === 'hiragana-vogais' ? 32 : 40);
    expect(new Set(questions.map((q) => q.kind)).size).toBe(Object.keys(QUESTION_DIFFICULTY).length - RULE_QUESTION_KINDS.length - (moduleId === 'hiragana-vogais' ? 1 : 0)); // vogais não têm palavras suficientes para esconder numa grade
    const levels = questions.map((q) => q.difficulty!);
    expect(levels).toEqual([...levels].sort());
    expect(new Set(levels)).toEqual(new Set([1, 2, 3, 4]));
    for (const question of questions) {
      expect(isAnswerCorrect(question.format, question.correctAnswer, question.accepted)).toBe(true);
      expect(toClientQuestion(question)).not.toHaveProperty('accepted');
      expect(toClientQuestion(question)).not.toHaveProperty('correctAnswer');
      if (question.kind === 'sequence-type-romaji' || question.kind === 'audio-type-sequence') {
        expect([...question.prompt]).toHaveLength(3);
        expect([...question.prompt].every((kana) => chars.some((char) => char.japanese_character === kana))).toBe(true);
      }
    }
    if (moduleId === 'hiragana-linha-k') {
      expect(chars.filter((char) => char.module_id === 'hiragana-vogais')).toHaveLength(5);
      expect(chars).toHaveLength(10);
      expect(words.some((word) => word.module_id === 'hiragana-vogais')).toBe(true);
    }
  });

  it('keeps the words assessment exclusively about vocabulary and covers all fourteen kinds', () => {
    // Vinte questões: cinco por nível, o suficiente para o nível mais cheio (cinco tipos).
    const questions = generateExerciseQuestions('word', 20, CHARACTERS, WORDS, { profile: 'progressive', currentModuleId: 'hiragana-linha-r' });
    expect(new Set(questions.map((q) => q.kind)).size).toBe(14);
    expect(questions.every((q) => WORDS.some((word) => q.id.endsWith(`_${word.id}`)))).toBe(true);
    expect(questions.filter((q) => q.difficulty === 4 && q.kind !== 'word-search').every((q) => Boolean(q.audioPrompt) && (q.options.length === 0 || q.kind === 'audio-tiles-word'))).toBe(true);
  });

  it('caps future finals and safely supports modules without words', () => {
    expect([1, 2, 3, 4, 5, 20].map(finalQuestionCount)).toEqual([32, 40, 48, 56, 56, 56]);
    expect(generateExerciseQuestions('mixed', 32, CHARACTERS, [], { profile: 'progressive' })).toHaveLength(32);
  });
});
