import { describe, expect, it } from 'vitest';
import { CURSOR_COLORS, cursorInterval, defaultCursorColor, resolveCursorColors } from '../cursors';
import { MAX_PEOPLE } from '../types';

describe('cores de cursor', () => {
  it('há cores para a sala cheia', () => {
    expect(CURSOR_COLORS.length).toBeGreaterThanOrEqual(MAX_PEOPLE);
    expect(new Set(CURSOR_COLORS).size).toBe(CURSOR_COLORS.length);
  });
  it('quem pediu primeiro fica com a cor; o outro recebe uma que ninguém pediu', () => {
    const out = resolveCursorColors([
      { id: 'b', color: '#ff6b6b', cs: 20 },
      { id: 'a', color: '#ff6b6b', cs: 10 },
      { id: 'c', color: '#ff9f43', cs: 30 },
    ]);
    expect(out.get('a')).toBe('#ff6b6b');
    expect(out.get('c')).toBe('#ff9f43');
    expect(out.get('b')).not.toMatch(/#ff6b6b|#ff9f43/);
  });
  it('no mesmo instante desempata pelo id, e todo mundo calcula igual em qualquer ordem', () => {
    const claims = [{ id: 'y', color: '#4dabf7', cs: 5 }, { id: 'x', color: '#4dabf7', cs: 5 }, { id: 'z', cs: 1 }];
    const one = resolveCursorColors(claims), two = resolveCursorColors([...claims].reverse());
    expect(one.get('x')).toBe('#4dabf7');
    expect([...one]).toEqual(expect.arrayContaining([...two]));
  });
  it('nunca repete cor, mesmo com todos pedindo a mesma', () => {
    const claims = Array.from({ length: MAX_PEOPLE }, (_, i) => ({ id: `u${i}`, color: '#ffd43b', cs: i }));
    const colors = [...resolveCursorColors(claims).values()];
    expect(new Set(colors).size).toBe(MAX_PEOPLE);
  });
  it('aceita direto os usuários da sala (BoardUser usa o mesmo campo `cs`)', () => {
    const users = [{ id: 'me', name: 'Eu', avatar: null, color: '#ff6b6b', cs: 500 }, { id: 'old', name: 'Velho', avatar: null, color: '#ff6b6b', cs: 1 }];
    expect(resolveCursorColors(users).get('old')).toBe('#ff6b6b');
    expect(resolveCursorColors(users).get('me')).not.toBe('#ff6b6b');
  });
  it('quem não pediu nada recebe a cor derivada do id; cor inválida é ignorada', () => {
    expect(resolveCursorColors([{ id: 'k' }]).get('k')).toBe(defaultCursorColor('k'));
    expect(resolveCursorColors([{ id: 'k', color: 'red', cs: 1 }]).get('k')).toBe(defaultCursorColor('k'));
  });
  it('envio do cursor: nada sozinho, mais espaçado com a sala cheia', () => {
    expect(cursorInterval(0)).toBe(Infinity);
    expect(cursorInterval(1)).toBe(66);
    expect(cursorInterval(4)).toBe(160);
    expect(cursorInterval(9)).toBe(250);
  });
});
