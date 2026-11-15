import { describe, expect, it } from 'vitest';
import { appendKana, backspace, cycleMark, toggleSmall } from '../kana-input';
import { KANA_ROWS, KEYS, keyLabel, visibleChoices } from '../layout';

describe('regras de digitação do teclado de kana', () => {
  it('apaga e respeita o limite de tamanho', () => {
    expect(backspace('ねこ')).toBe('ね');
    expect(backspace('')).toBe('');
    expect(appendKana('ね', 'こ')).toBe('ねこ');
    expect(appendKana('ねこ', 'さ', 2)).toBe('ねこ');
  });

  it('゛゜ gira o último kana: か → が → か e は → ば → ぱ → は', () => {
    expect(cycleMark('か')).toBe('が');
    expect(cycleMark('が')).toBe('か');
    expect(cycleMark('は')).toBe('ば');
    expect(cycleMark('ば')).toBe('ぱ');
    expect(cycleMark('ぱ')).toBe('は');
    expect(cycleMark('がか')).toBe('がが');
  });

  it('゛゜ não mexe em kana sem ciclo nem em texto vazio', () => {
    expect(cycleMark('あ')).toBe('あ');
    expect(cycleMark('')).toBe('');
  });

  it('小 alterna grande e pequeno: つ ↔ っ, や ↔ ゃ', () => {
    expect(toggleSmall('がつ')).toBe('がっ');
    expect(toggleSmall('がっ')).toBe('がつ');
    expect(toggleSmall('きや')).toBe('きゃ');
    expect(toggleSmall('か')).toBe('か');
  });
});

describe('layout do teclado de kana', () => {
  it('tem as dez linhas básicas, com ん junto de わ を', () => {
    expect(KANA_ROWS.map(row => row.face).join('')).toBe('あかさたなはまやらわ');
    expect(KANA_ROWS.find(row => row.id === 'w')!.choices.map(c => c.char)).toEqual(['わ', 'を', 'ん']);
    expect(KANA_ROWS.find(row => row.id === 'y')!.choices.map(c => c.char)).toEqual(['や', 'ゆ', 'よ']);
    expect(KANA_ROWS.find(row => row.id === 'a')!.choices).toHaveLength(5);
  });

  it('nenhuma tecla ocupa a mesma casa da grade', () => {
    const taken = new Set<string>();
    for (const key of KEYS) {
      for (let r = key.row; r < key.row + (key.rowSpan ?? 1); r++) {
        for (let c = key.col; c < key.col + (key.colSpan ?? 1); c++) {
          const cell = `${r}:${c}`;
          expect(taken.has(cell), cell).toBe(false);
          taken.add(cell);
        }
      }
    }
    expect(taken.size).toBe(16);
  });

  it('só mostra os kana aprendidos', () => {
    const k = KANA_ROWS.find(row => row.id === 'k')!;
    expect(visibleChoices(k, ['か', 'き']).map(c => c.char)).toEqual(['か', 'き']);
    expect(visibleChoices(k, ['あ'])).toEqual([]);
    expect(visibleChoices(k)).toHaveLength(5);
    const key = KEYS.find(item => item.id === 'k')!;
    expect(keyLabel(key, ['か', 'き'])).toBe('ka · ki');
  });
});
