import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { QuestionAnswer } from '../QuestionAnswer';
import { QuestionPrompt } from '../QuestionPrompt';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { hashAnswer } from '@/lib/exercises/answers';

afterEach(cleanup);
const choice = (options: string[], prompt = 'x'): ClientQuestion => ({ id: 'q', kind: 'char-choice-romaji', format: 'choice', type: 'char_to_romaji', prompt, options, acceptedHashes: [hashAnswer(options[0], 'choice')] });
const grid = (container: HTMLElement) => container.querySelector('.choice-grid-chars') as HTMLElement;

describe('combinações (きゃ, kya) cabem nas teclas', () => {
  it('opções em kana de duas letras usam 4 colunas no celular, ficam numa linha só e marcam a grade como larga', () => {
    const options = ['きゃ', 'しゅ', 'ちょ', 'にゃ', 'ひゅ', 'みょ', 'りゃ', 'ぎゅ', 'じょ', 'びゃ'];
    const { container } = render(<QuestionAnswer question={choice(options)} onAnswer={() => undefined} />);
    expect(grid(container).dataset.wide).toBe('kana');
    expect(grid(container).style.getPropertyValue('--cols')).toBe('4');
    expect(grid(container).style.getPropertyValue('--cols-sm')).toBe('5');
    for (const button of container.querySelectorAll('.choice-option')) expect(button.className).toContain('whitespace-nowrap');
  });
  it('romaji de três letras (kya) usa fonte menor e a grade larga', () => {
    const { container } = render(<QuestionAnswer question={choice(['kya', 'kyu', 'sha', 'ja', 'ka', 'ki'])} onAnswer={() => undefined} />);
    expect(grid(container).dataset.wide).toBe('romaji');
    expect(container.querySelector('.choice-option')!.className).toContain('text-[20px]');
  });
  it('kana e romaji simples não mudam', () => {
    const simples = render(<QuestionAnswer question={choice(['あ', 'い', 'う', 'え', 'お', 'か'])} onAnswer={() => undefined} />);
    expect(grid(simples.container).dataset.wide).toBeUndefined();
    cleanup();
    const romaji = render(<QuestionAnswer question={choice(['ka', 'ki', 'ku', 'ke', 'ko', 'sa'])} onAnswer={() => undefined} />);
    expect(grid(romaji.container).dataset.wide).toBeUndefined();
  });
  it('teclas da montagem com combinações ficam numa linha e menores', () => {
    const question: ClientQuestion = { id: 'q', kind: 'romaji-tiles-chars', format: 'tiles', type: 'romaji_to_char', prompt: 'kya', options: ['きゃ', 'あ', 'しゅ', 'い'] };
    const { container } = render(<QuestionAnswer question={question} onAnswer={() => undefined} />);
    const keys = [...container.querySelectorAll('button')].filter(b => ['きゃ', 'あ', 'しゅ', 'い'].includes(b.textContent ?? ''));
    expect(keys).toHaveLength(4);
    const combo = keys.find(b => b.textContent === 'きゃ')!, single = keys.find(b => b.textContent === 'あ')!;
    expect(combo.className).toContain('whitespace-nowrap');
    expect(combo.className).toContain('text-[22px]');
    expect(single.className).toContain('text-[30px]');
  });
});

describe('teclas de caracteres ficam centralizadas', () => {
  it('com poucas opções, as colunas seguem a quantidade (nunca 5 colunas com 3 teclas coladas à esquerda)', () => {
    for (const [count, cols] of [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [7, '5'], [9, '5']] as const) {
      const options = ['ka', 'ki', 'ku', 'ke', 'ko', 'sa', 'shi', 'su', 'se'].slice(0, count);
      const { container } = render(<QuestionAnswer question={choice(options)} onAnswer={() => undefined} />);
      expect(grid(container).style.getPropertyValue('--cols-sm'), String(count)).toBe(cols);
      expect(grid(container).className).toContain('justify-center');
      cleanup();
    }
  });
});

describe('enunciado com combinação', () => {
  const prompt = (text: string, large = false) => render(<QuestionPrompt question={{ ...choice(['a']), prompt: text }} isPlayingAudio={false} onPlay={() => undefined} large={large} />);
  it('não quebra o par em duas linhas e aproxima o kana pequeno', () => {
    const { getByText } = prompt('ぴゅ');
    const text = getByText('ぴゅ');
    expect(text.className).toContain('whitespace-nowrap');
    expect(text.className).toContain('kana-tight');
  });
  it('kana simples não recebe o ajuste de combinação', () => {
    expect(prompt('あ').getByTestId('question-prompt').firstElementChild!.className).not.toContain('kana-tight');
  });
  it('par grande na digitação lateral encolhe em vez de estourar a coluna', () => {
    expect(prompt('きゃ', true).getByText('きゃ').className).toContain('min(18vh,34vw)');
    cleanup();
    expect(prompt('き', true).getByText('き').className).toContain('22vh');
  });
  it('romaji longo (pyokopyoko) é reduzido para caber na largura do celular', () => {
    expect(prompt('pyokopyoko').getByText('pyokopyoko').className).toContain('13vw');
  });
});
