import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { hashAnswer } from '@/lib/exercises/answers';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer } from '../QuestionAnswer';

afterEach(cleanup);
const question: ClientQuestion = {
  id: 'q', kind: 'word-choice-meaning', format: 'choice', type: 'char_to_romaji', prompt: 'あさ',
  options: ['manhã', 'pedra', 'sal', 'vaca'], acceptedHashes: [hashAnswer('manhã', 'choice')],
};
const states = (container: HTMLElement) => Object.fromEntries([...container.querySelectorAll('button')].map(b => [b.textContent!.replace(/^\d+/, ''), b.dataset.state ?? (b.dataset.dim ? 'dim' : 'idle')]));

describe('feedback das alternativas', () => {
  it('antes de responder, todas são iguais', () => {
    const { container } = render(<QuestionAnswer question={question} onAnswer={() => undefined} />);
    expect(Object.values(states(container)).every(s => s === 'idle')).toBe(true);
  });

  it('o acerto estoura em verde e as demais esmaecem', () => {
    const { container } = render(<QuestionAnswer question={question} onAnswer={() => undefined} disabled highlight={{ value: 'manhã', isCorrect: true }} />);
    expect(states(container)).toEqual({ manhã: 'correct', pedra: 'dim', sal: 'dim', vaca: 'dim' });
    expect(container.querySelector('[aria-label="Resposta certa"]')).not.toBeNull();
  });

  it('no erro, a escolha errada fica vermelha e a resposta certa aparece em verde ao lado', () => {
    const { container } = render(<QuestionAnswer question={question} onAnswer={() => undefined} disabled highlight={{ value: 'sal', isCorrect: false }} />);
    expect(states(container)).toEqual({ manhã: 'reveal', pedra: 'dim', sal: 'wrong', vaca: 'dim' });
    expect(container.querySelector('[aria-label="Resposta errada"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Esta era a resposta certa"]')).not.toBeNull();
  });

  it('em modo competitivo (sem hashes), não revela a resposta certa', () => {
    const { container } = render(<QuestionAnswer question={{ ...question, acceptedHashes: undefined }} onAnswer={() => undefined} disabled highlight={{ value: 'sal', isCorrect: false }} />);
    expect(states(container).manhã).toBe('dim');
  });
});
