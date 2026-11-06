import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VocabularyCard, highlightSentence } from '../VocabularyCard';
import type { Character, Word } from '@/types';

afterEach(cleanup);

const word = {
  id: 'w', module_id: 'm', kana: 'あかい', romaji: 'akai', meaning: 'vermelho', kanji: '赤い',
  example: { japanese: 'あかいかさです。', romaji: 'Akai kasa desu.', translation: 'É um guarda-chuva vermelho.', tip: 'あかい vem antes do substantivo.',
    vocabulary: [{ text: 'あかい', meaning: 'vermelho' }, { text: 'かさ', meaning: 'guarda-chuva' }, { text: 'です', meaning: 'é' }] },
} as unknown as Word;
const characters = ['あ', 'か', 'い'].map((c, i) => ({ id: c, module_id: 'm', japanese_character: c, romaji: ['a', 'ka', 'i'][i] })) as unknown as Character[];
const setup = (extra: Partial<React.ComponentProps<typeof VocabularyCard>> = {}) =>
  render(<VocabularyCard word={word} characters={characters} index={0} count={14} onPrev={() => undefined} onNext={() => undefined} {...extra} />);
const markers = () => [...document.querySelectorAll('[data-testid=example-sentence] span')].map(span => `${span.getAttribute('data-marker')}:${span.textContent}`);

describe('destaque da frase', () => {
  it('marca a palavra estudada e, separado, o trecho do vocabulário em foco', () => {
    expect(highlightSentence('あかいかさです。', 'あかい', null)).toEqual([{ text: 'あかい', marker: 'word' }, { text: 'かさです。', marker: 'plain' }]);
    expect(highlightSentence('あかいかさです。', 'あかい', 'かさ')).toEqual([{ text: 'あかい', marker: 'word' }, { text: 'かさ', marker: 'hover' }, { text: 'です。', marker: 'plain' }]);
    expect(highlightSentence('あかいかさです。', 'あかい', 'あかい')).toEqual([{ text: 'あかい', marker: 'hover' }, { text: 'かさです。', marker: 'plain' }]);
    expect(highlightSentence('あかいかさです。', 'あかい', 'ほし')).toHaveLength(2);
  });
});

describe('tela de vocabulário', () => {
  it('passar o mouse num item do vocabulário pinta o trecho na frase; tirar o mouse volta ao normal', () => {
    setup();
    expect(markers()).toEqual(['word:あかい', 'plain:かさです。']);
    const chip = screen.getByRole('button', { name: /かさ = guarda-chuva/ });
    fireEvent.mouseEnter(chip);
    expect(markers()).toEqual(['word:あかい', 'hover:かさ', 'plain:です。']);
    fireEvent.mouseLeave(chip);
    expect(markers()).toEqual(['word:あかい', 'plain:かさです。']);
  });
  it('tocar fixa o destaque (celular) e tocar de novo solta', () => {
    setup();
    const chip = screen.getByRole('button', { name: /です = é/ });
    fireEvent.click(chip);
    expect(markers()).toContain('hover:です。'.replace('。', ''));
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(markers()).toEqual(['word:あかい', 'plain:かさです。']);
  });
  it('tem o botão de vidro para pular a apresentação e ir para a prática', () => {
    const onSkip = vi.fn();
    setup({ onSkip });
    fireEvent.click(screen.getByRole('button', { name: /Pular a apresentação/ }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
  it('não mostra o botão de pular quando não há para onde ir, e não tem o antigo indicador em retângulos', () => {
    setup();
    expect(screen.queryByRole('button', { name: /Pular/ })).toBeNull();
    expect(document.querySelectorAll('[class*="rounded-full"][class*="h-1"]').length).toBe(0);
  });
  it('mantém composição, exemplo, dica e navegação', () => {
    setup();
    expect(screen.getByText('Composição da palavra')).toBeTruthy();
    expect(screen.getByText('Exemplo de uso')).toBeTruthy();
    expect(screen.getByText('Dica')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Próxima palavra/ })).toBeTruthy();
    expect((screen.getByRole('button', { name: /Anterior/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
