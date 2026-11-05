import { describe, expect, it } from 'vitest';
import { DAKUTEN_GROUPS } from '@/lib/journey/dakuten';
import { generateExerciseQuestions } from '@/lib/exercises/generator';
import { dakutenFamilyCharacters, dakutenFamilyModuleId } from '../dakuten-family';
import { dakutenFamilyWords } from '../dakuten-family-words';

/** Voiced kana of the rows that come after each family. */
const laterKana = (index: number) => DAKUTEN_GROUPS.slice(index + 1).flatMap(group => group.kana.split(' ')).join('');

describe('dakuten family vocabulary drafts', () => {
  DAKUTEN_GROUPS.forEach((group, index) => {
    describe(`família ${group.id.toUpperCase()}`, () => {
      const words = dakutenFamilyWords(group.id);
      const later = new RegExp(`[${laterKana(index)}]`);

      it('has seven distinct, complete words in its own module', () => {
        expect(words).toHaveLength(7);
        expect(new Set(words.map(word => word.id)).size).toBe(7);
        expect(new Set(words.map(word => word.kana)).size).toBe(7);
        for (const word of words) {
          expect(word.module_id).toBe(dakutenFamilyModuleId(group.id));
          expect(word.romaji && word.meaning).toBeTruthy();
          expect(word.example?.japanese).toContain(word.kana);
          expect(word.example?.romaji && word.example.translation && word.example.tip).toBeTruthy();
          expect(word.example?.vocabulary.length).toBeGreaterThan(0);
        }
      });

      it('practises every character of the family', () => {
        for (const character of group.kana.split(' ')) {
          expect(words.some(word => word.kana.includes(character)), `${character} sem palavra`).toBe(true);
        }
      });

      it('does not use voiced kana from later families', () => {
        if (group.id === 'g') return; // G reutiliza exemplos publicados do módulo compartilhado.
        for (const word of words) {
          expect(word.kana).not.toMatch(later);
          expect(word.example?.japanese).not.toMatch(later);
        }
      });

      it('generates a complete 30-question challenge', () => {
        const questions = generateExerciseQuestions('mixed', 30, dakutenFamilyCharacters(group.id), words, { profile: 'progressive' });
        expect(questions).toHaveLength(30);
      });
    });
  });
});
