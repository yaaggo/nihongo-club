import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KANA_TYPE_LOOKAHEAD, extendKanaTypeDeck, kanaTypeBank, kanaTypeInput, shuffleKanaTypeWords } from '@/lib/duels/kana-type';
import { KanaType } from '../KanaType';

const bank = [
  { hiragana: 'ねこ', romaji: 'neko' },
  { hiragana: 'ほん', romaji: 'hon' },
  { hiragana: 'きゃく', romaji: 'kyaku' },
];

function setup() {
  const requests = vi.fn(async () => Response.json({ previousBest: null }));
  vi.stubGlobal('fetch', requests);
  const initialDeck = extendKanaTypeDeck(bank, bank, KANA_TYPE_LOOKAHEAD);
  render(<KanaType bank={bank} initialDeck={initialDeck} />);
  return screen.getByRole<HTMLInputElement>('textbox');
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('KanaType', () => {
  it('embarca apenas grafias disponíveis e percorre o vocabulário antes de repetir', () => {
    expect(kanaTypeBank([
      { kana: 'ねこ', romaji: 'NEKO' }, { kana: 'ねこ', romaji: 'neko' },
      { kana: 'ネコ', romaji: 'neko' }, { kana: '猫', romaji: 'neko' },
    ])).toEqual([bank[0]]);
    const deck = extendKanaTypeDeck([], bank, 10);
    for (let i = 0; i < deck.length; i += bank.length) {
      expect(new Set(deck.slice(i, i + bank.length))).toEqual(new Set(bank));
      if (i > 0) expect(deck[i]).not.toBe(deck[i - 1]);
    }
    expect(shuffleKanaTypeWords(bank, { ...bank[0] })[0]).not.toBe(bank[0]);
  });

  it('aceita a leitura ensinada quando a grafia difere da conversão literal', () => {
    const greeting = { hiragana: 'こんにちは', romaji: 'konnichiwa' };
    expect(kanaTypeInput('konnichiwa', greeting, 'hiragana', false)).toBe('こんにちは');
    expect(kanaTypeInput('konnichiha', greeting, 'hiragana', true)).toBe('こんにちは');
    expect(kanaTypeInput('konnichiha', greeting, 'romaji', true)).toBe('konnichiha');
  });

  it('começa ao digitar, volta à palavra anterior ao apagar o espaço e reinicia com Tab', async () => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const input = setup();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ previousBest: 100 }));
    const meter = screen.getByLabelText('Tempo restante');
    act(() => { vi.advanceTimersByTime(12_000); });
    expect(meter.textContent).toBe('10s');
    fireEvent.change(input, { target: { value: 'neko ' } });
    expect(document.querySelector('.kanatype-word[data-active]')?.textContent).toBe('hon');
    fireEvent.change(input, { target: { value: 'neko' } });
    expect(document.querySelector('.kanatype-word[data-active]')?.textContent).toBe('neko');
    act(() => { vi.advanceTimersByTime(1_100); });
    expect(meter.textContent).toBe('9s');
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input.value).toBe('');
    expect(document.querySelector('.kanatype-word[data-active]')?.textContent).not.toBe('neko');
    act(() => { vi.advanceTimersByTime(12_000); });
    expect(meter.textContent).toBe('10s');
    fireEvent.change(input, { target: { value: 'h' } });
    await act(async () => { vi.advanceTimersByTime(10_000); });
    const results = screen.getByRole('region', { name: 'Resultado do treino' });
    expect(within(results).getByText('Desempenho')).toBeTruthy();
    expect(within(results).getByText('Tempo por palavra')).toBeTruthy();
    expect(within(results).queryByTitle('Novo recorde pessoal')).toBeNull();
    expect(within(results).getByRole('status').textContent).toContain('Recorde mantido');
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, request] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/duels/kana-type');
    expect(JSON.parse(String(request?.body)).result.summary.elapsedMs).toBe(10_000);
  });

  it('usa cada palavra uma vez em Todas e aceita a digitação em romaji para mostrar hiragana', async () => {
    const input = setup();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Frases' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Palavras' }));
    fireEvent.click(screen.getByRole('button', { name: 'Todas as 3 palavras' }));
    fireEvent.click(screen.getByRole('button', { name: /Japonês.*Romaji/ }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Katakana' }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Kanji' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Hiragana' }));
    const prompts = Array.from(document.querySelectorAll('.kanatype-word')).map((word) => word.textContent);
    expect(new Set(prompts)).toEqual(new Set(bank.map((word) => word.hiragana)));
    const keys = prompts.map((prompt) => bank.find((word) => word.hiragana === prompt)!.romaji);
    fireEvent.change(input, { target: { value: keys[0][0] } });
    expect(document.querySelector('.kanatype-pending')?.textContent).toBe(keys[0][0]);
    fireEvent.change(input, { target: { value: keys[0] } });
    expect(document.querySelectorAll('.kanatype-letter[data-state=correct]').length).toBe(prompts[0]?.length);
    await act(async () => { fireEvent.change(input, { target: { value: keys.join(' ') } }); });
    const results = screen.getByRole('region', { name: 'Resultado do treino' });
    expect(within(results).getByText('Kana')).toBeTruthy();
    expect(results.textContent).toContain('100%');
    expect(within(results).getByTitle('Novo recorde pessoal').parentElement?.textContent).toBe('KPM');
    expect(within(results).getByRole('status').textContent).toBe('Novo recorde pessoal');
  });
});
