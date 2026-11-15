import { beforeEach, describe, expect, it } from 'vitest';
import { getKanaKeyboardEnabled, KANA_KEYBOARD_STORAGE_KEY, resetKanaKeyboardCache, setKanaKeyboardEnabled, subscribeKanaKeyboard } from '../kana-keyboard-settings';

beforeEach(() => { localStorage.clear(); resetKanaKeyboardCache(); });

describe('preferência do teclado de kana', () => {
  it('vem ligada por padrão', () => {
    expect(getKanaKeyboardEnabled()).toBe(true);
  });

  it('desligar fica guardado e avisa quem acompanha', () => {
    let calls = 0;
    const stop = subscribeKanaKeyboard(() => { calls++; });
    setKanaKeyboardEnabled(false);
    expect(getKanaKeyboardEnabled()).toBe(false);
    expect(localStorage.getItem(KANA_KEYBOARD_STORAGE_KEY)).toBe('off');
    expect(calls).toBe(1);
    resetKanaKeyboardCache();
    expect(getKanaKeyboardEnabled()).toBe(false);  // lido de novo do armazenamento
    setKanaKeyboardEnabled(true);
    expect(getKanaKeyboardEnabled()).toBe(true);
    stop();
    setKanaKeyboardEnabled(false);
    expect(calls).toBe(2);
  });
});
