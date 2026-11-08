import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { generateExerciseQuestions, toClientQuestion, type ClientQuestion } from '@/lib/exercises/generator';
import { openSealedAnswer, revealsTypedAnswer, sealAnswer } from '@/lib/exercises/answers';
import { QuestionAnswer } from '../QuestionAnswer';

const typed: ClientQuestion = { id: 't', kind: 'char-type-romaji', format: 'typed', type: 'char_to_romaji', prompt: 'き', options: [], revealSealed: sealAnswer('ki') };

describe('feedback de erro nas questões de digitar', () => {
  it('o gabarito embaralhado volta ao texto original, inclusive com acentos', () => {
    for (const text of ['ki', 'água', 'pão de queijo', 'きゃ']) expect(openSealedAnswer(sealAnswer(text))).toBe(text);
    expect(openSealedAnswer('%%%')).toBeUndefined();
  });

  it('só digitação leva o gabarito, e nunca em texto puro', () => {
    for (const q of generateExerciseQuestions('mixed', 40)) {
      const client = toClientQuestion(q);
      expect(revealsTypedAnswer(client)).toBe(q.format === 'typed');
      if (q.format === 'typed') {
        expect(openSealedAnswer(client.revealSealed)).toBe(q.correctAnswer);
        expect(JSON.stringify(client)).not.toContain(`"${q.correctAnswer}"`);
      }
    }
  });

  it('errou: mostra a resposta certa em verde abaixo do que foi escrito', () => {
    render(<QuestionAnswer question={typed} onAnswer={() => {}} disabled highlight={{ value: 'shi', isCorrect: false }} />);
    expect(screen.getByRole('status').textContent).toContain('Resposta certa');
    expect(screen.getByRole('status').textContent).toContain('ki');
    expect(screen.queryByTitle('Responder (Enter)')).toBeNull();
  });

  it('acertou ou ainda não respondeu: nada de gabarito', () => {
    const { rerender } = render(<QuestionAnswer question={typed} onAnswer={() => {}} highlight={null} />);
    expect(screen.queryByText('Resposta certa')).toBeNull();
    rerender(<QuestionAnswer question={typed} onAnswer={() => {}} disabled highlight={{ value: 'ki', isCorrect: true }} />);
    expect(screen.queryByText('Resposta certa')).toBeNull();
  });
});
