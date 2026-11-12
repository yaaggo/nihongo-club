import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { VocabularyCard } from '../VocabularyCard';
import type { Character, Word } from '@/types';
import * as speech from '@/lib/audio/speech';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const word = {
  id: 'w', module_id: 'm', kana: 'あかい', romaji: 'akai', meaning: 'vermelho', kanji: '赤い',
  example: { japanese: 'あかいかさです。', romaji: 'Akai kasa desu.', translation: 'É um guarda-chuva vermelho.', tip: 'あかい vem antes do substantivo.',
    vocabulary: [{ text: 'あかい', meaning: 'vermelho' }, { text: 'かさ', meaning: 'guarda-chuva' }, { text: 'です', meaning: 'é' }] },
} as unknown as Word;
const characters = ['あ', 'か', 'い'].map((c, i) => ({ id: c, module_id: 'm', japanese_character: c, romaji: ['a', 'ka', 'i'][i] })) as unknown as Character[];
const setup = (extra: Partial<React.ComponentProps<typeof VocabularyCard>> = {}) =>
  render(<VocabularyCard word={word} characters={characters} index={0} count={14} onPrev={() => undefined} onNext={() => undefined} {...extra} />);
describe('tela de vocabulário', () => {
  it('destaca o trecho e o item de vocabulário juntos ao passar o mouse em qualquer um', () => {
    setup();
    const fragment = screen.getByRole('button', { name: 'Ouvir trecho: かさ' });
    const chip = screen.getByRole('button', { name: /かさ = guarda-chuva/ });
    fireEvent.mouseEnter(chip);
    expect(fragment.className).toContain('bg-[#ff8a8e]');
    fireEvent.mouseLeave(chip);
    expect(fragment.className).not.toContain('bg-[#ff8a8e]');
    fireEvent.mouseEnter(fragment);
    expect(chip.className).toContain('bg-[#ff8a8e]');
  });
  it('reproduz o mesmo trecho pela frase e pela lista, e sincroniza o destaque fixado', () => {
    const play = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);
    setup();
    const fragment = screen.getByRole('button', { name: 'Ouvir trecho: です' });
    const chip = screen.getByRole('button', { name: /です = é/ });
    fireEvent.click(fragment);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(fragment.getAttribute('aria-pressed')).toBe('false');
    expect(play.mock.calls).toEqual([['です'], ['です']]);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir frase de exemplo' }));
    expect(play).toHaveBeenLastCalledWith('あかいかさです。');
  });
  it('preserva os espaços e a pontuação, e lê a partícula は como wa', () => {
    const play = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);
    setup({ word: { ...word, example: {
      ...word.example!,
      japanese: 'きょうは はれです。',
      vocabulary: [{ text: 'きょう', meaning: 'hoje' }, { text: 'は', meaning: 'marca o tópico' }, { text: 'はれ', meaning: 'tempo limpo' }],
    } } });
    const sentence = screen.getByTestId('example-sentence');
    expect(sentence.textContent).toBe('きょうは はれです。');
    expect(within(sentence).getAllByRole('button').map(button => button.textContent)).toEqual(['きょう', 'は', 'はれ']);
    fireEvent.click(within(sentence).getByRole('button', { name: 'Ouvir trecho: は' }));
    expect(play).toHaveBeenCalledWith('わ');
  });
  it('tem o botão de vidro para pular a apresentação e ir para a prática', () => {
    const onSkip = vi.fn();
    setup({ onSkip });
    fireEvent.click(screen.getByRole('button', { name: /Pular a apresentação/ }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
  it('usa as setas para navegar entre as palavras sem iniciar a prática', () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    setup({ index: 0, count: 2, onPrev, onNext });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true });
    expect(onPrev).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onNext).toHaveBeenCalledTimes(1);

    cleanup();
    setup({ index: 1, count: 2, onPrev, onNext });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).toHaveBeenCalledTimes(1);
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
