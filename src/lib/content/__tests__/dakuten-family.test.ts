import { describe, expect, it } from 'vitest';
import { DAKUTEN_GROUPS } from '@/lib/journey/dakuten';
import { generateExerciseQuestions } from '@/lib/exercises/generator';
import { DAKUTEN_FAMILY_WORDS, DAKUTEN_G_WORDS, dakutenFamilyCharacters, dakutenFamilyExercises, dakutenFamilyJourney, dakutenFamilyModule } from '../dakuten-family';

describe('independent dakuten family draft', () => {
  it('defines five independent journeys with five characters and a 30-question final', () => {
    const ids = DAKUTEN_GROUPS.map(group => dakutenFamilyModule(group.id).id);
    expect(new Set(ids).size).toBe(5);
    for (const group of DAKUTEN_GROUPS) {
      const family = dakutenFamilyModule(group.id);
      const characters = dakutenFamilyCharacters(group.id);
      const exercises = dakutenFamilyExercises(group.id);
      const steps = dakutenFamilyJourney(group.id);
      expect(family.is_available).toBe(true);
      expect(characters.map(item => item.japanese_character)).toEqual(group.kana.split(' '));
      expect(characters.every(item => item.module_id === family.id)).toBe(true);
      expect(steps.map(step => step.key)).toEqual(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']);
      expect(steps.filter(step => step.exerciseId).every(step => exercises.some(exercise => exercise.id === step.exerciseId))).toBe(true);
      expect(exercises.find(exercise => exercise.id === steps.at(-1)?.exerciseId)?.question_count).toBe(30);
    }
  });

  it('provides seven fully illustrated G words without later voiced families', () => {
    expect(DAKUTEN_G_WORDS).toHaveLength(DAKUTEN_FAMILY_WORDS);
    expect(new Set(DAKUTEN_G_WORDS.map(word => word.kana)).size).toBe(7);
    for (const word of DAKUTEN_G_WORDS) {
      expect(word.module_id).toBe('hiragana-dakuten-g');
      expect(word.kana).not.toMatch(/[ざじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/);
      expect(word.example?.japanese).toContain(word.kana);
      expect(word.example?.romaji).toBeTruthy();
      expect(word.example?.translation).toBeTruthy();
      expect(word.example?.vocabulary.length).toBeGreaterThan(0);
      expect(word.example?.tip).toBeTruthy();
    }
  });

  it('generates a complete progressive 30-question challenge with the G content', () => {
    const questions = generateExerciseQuestions('mixed', 30, dakutenFamilyCharacters('g'), DAKUTEN_G_WORDS, { profile: 'progressive' });
    expect(questions).toHaveLength(30);
    expect(questions.every(question => question.prompt && (question.format === 'connections' ? !!question.connections : question.accepted.length > 0))).toBe(true);
    expect(new Set(questions.map(question => question.difficulty))).toEqual(new Set([1, 2, 3, 4]));
  });
});
