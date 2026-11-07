import { describe, expect, it } from 'vitest';
import { rankingExerciseTitle } from '../exercise-title';

describe('rankingExerciseTitle', () => {
  it('usa os nomes do mapa da jornada', () => {
    expect(rankingExerciseTitle({ id: 'ex-hiragana-vowels-char-to-romaji', title: 'x', exercise_type: 'char_to_romaji' }, 'hiragana-vogais')).toBe('Quiz');
    expect(rankingExerciseTitle({ id: 'ex-hiragana-vowels-romaji-to-char', title: 'x', exercise_type: 'romaji_to_char' }, 'hiragana-vogais')).toBe('Romaji');
    expect(rankingExerciseTitle({ id: 'ex-hiragana-k-words-speedrun', title: 'x', exercise_type: 'word' }, 'hiragana-linha-k')).toBe('Velocidade');
    expect(rankingExerciseTitle({ id: 'ex-hiragana-k-final', title: 'x', exercise_type: 'mixed' }, 'hiragana-linha-k')).toBe('Desafio final');
  });
  it('sem etapa achada cai no tipo do exercício', () => {
    expect(rankingExerciseTitle({ id: 'novo', title: 'x', exercise_type: 'char_to_romaji' }, 'hiragana-vogais')).toBe('Quiz');
    expect(rankingExerciseTitle({ id: 'novo', title: 'Outro (a)', exercise_type: 'other' }, 'hiragana-vogais')).toBe('Outro');
  });
});
