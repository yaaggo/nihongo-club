import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { QuestionAnswer } from '../QuestionAnswer';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { resetKanaKeyboardCache, setKanaKeyboardEnabled } from '@/lib/exercises/kana-keyboard-settings';

// O teclado observa o próprio tamanho; o jsdom não tem ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

beforeEach(() => { localStorage.clear(); resetKanaKeyboardCache(); });
afterEach(cleanup);

const KANA = ['あ', 'い', 'う', 'え', 'お', 'か', 'き'];
const tiles = (extra: Partial<ClientQuestion> = {}): ClientQuestion => ({
  id: 'q', kind: 'romaji-tiles-chars', format: 'tiles', type: 'romaji_to_char', prompt: 'aoi', options: KANA, ...extra,
});
const show = (question: ClientQuestion) => render(<QuestionAnswer question={question} onAnswer={() => {}} />).container;

describe('montagem: teclado de kana ou grade de peças', () => {
  it('com a lista de kana liberados usa o teclado e some o botão Apagar (o teclado tem o dele)', () => {
    const view = show(tiles({ keyboard: KANA }));
    expect(view.querySelector('.kk')).not.toBeNull();
    expect(view.querySelector('[data-tap]')).toBeNull();
    expect(view.querySelector('[aria-label="Apagar a última peça"]')).toBeNull();
    expect(view.querySelector('[aria-label="Limpar tudo"]')).not.toBeNull();
  });

  it('linhas sem kana liberado ficam apagadas, e as teclas ゛゜ e 小 também', () => {
    const view = show(tiles({ keyboard: KANA }));
    const key = (label: string) => view.querySelector(`[aria-label="${label}"]`)!;
    expect(key('Linha あ').hasAttribute('data-off')).toBe(false);
    expect(key('Linha か').hasAttribute('data-off')).toBe(false);
    expect(key('Linha さ').hasAttribute('data-off')).toBe(true);
    expect(key('Dakuten e handakuten').hasAttribute('data-off')).toBe(true);
    expect(key('Kana pequeno').hasAttribute('data-off')).toBe(true);
  });

  it('ゃ e っ nas peças liberam a tecla 小, e が libera ゛゜', () => {
    const view = show(tiles({ keyboard: [...KANA, 'や', 'つ', 'っ', 'きゃ', 'が'] }));
    expect(view.querySelector('[aria-label="Kana pequeno"]')!.hasAttribute('data-off')).toBe(false);
    expect(view.querySelector('[aria-label="Dakuten e handakuten"]')!.hasAttribute('data-off')).toBe(false);
  });

  it('com o teclado desligado no perfil, volta a grade de peças', () => {
    setKanaKeyboardEnabled(false);
    const view = show(tiles({ keyboard: KANA }));
    expect(view.querySelector('.kk')).toBeNull();
    expect(view.querySelectorAll('[data-tap]').length).toBe(KANA.length);
    expect(view.querySelector('[aria-label="Apagar a última peça"]')).not.toBeNull();
  });

  it('desligar enquanto a questão está aberta troca na hora', () => {
    const view = show(tiles({ keyboard: KANA }));
    expect(view.querySelector('.kk')).not.toBeNull();
    act(() => setKanaKeyboardEnabled(false));
    expect(view.querySelector('.kk')).toBeNull();
    expect(view.querySelector('[data-tap]')).not.toBeNull();
  });

  it('frases (peças longas) e questões sem a lista continuam na grade', () => {
    const phrase = show(tiles({ options: ['いきます', 'たべます', 'わたし'], keyboard: ['いきます', 'たべます', 'わたし'] }));
    expect(phrase.querySelector('.kk')).toBeNull();
    expect(phrase.querySelector('[data-tap]')).not.toBeNull();
    cleanup();
    const noList = show(tiles());
    expect(noList.querySelector('.kk')).toBeNull();
    expect(noList.querySelectorAll('[data-tap]').length).toBe(KANA.length);
  });

  it('katakana continua na grade (o teclado é só de hiragana por enquanto)', () => {
    const view = show(tiles({ options: ['ア', 'イ'], keyboard: ['ア', 'イ'] }));
    expect(view.querySelector('.kk')).toBeNull();
  });
});
