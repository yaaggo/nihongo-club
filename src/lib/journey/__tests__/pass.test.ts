import { describe, expect, it } from 'vitest';
import { FINAL_PASS_PERCENT, finalMaxErrors, finalMinCorrect, passesFinal } from '../pass';

describe('aprovação no desafio final (90%)', () => {
  it('90% é o limite, arredondado para cima', () => {
    expect(FINAL_PASS_PERCENT).toBe(90);
    for (const [count, min, errors] of [[56, 51, 5], [48, 44, 4], [30, 27, 3], [24, 22, 2], [20, 18, 2], [12, 11, 1], [9, 9, 0], [6, 6, 0], [10, 9, 1]] as const) {
      expect([count, finalMinCorrect(count), finalMaxErrors(count)]).toEqual([count, min, errors]);
    }
  });
  it('passa com exatamente o mínimo e não passa com um acerto a menos', () => {
    expect(passesFinal(51, 56)).toBe(true);
    expect(passesFinal(50, 56)).toBe(false);
    expect(passesFinal(56, 56)).toBe(true);
    expect(passesFinal(18, 20)).toBe(true);
    expect(passesFinal(17, 20)).toBe(false);
  });
  it('mesma conta do banco: correct * 10 >= total * 9', () => {
    for (let total = 1; total <= 60; total++) for (let correct = 0; correct <= total; correct++) expect(passesFinal(correct, total), `${correct}/${total}`).toBe(correct * 10 >= total * 9);
  });
  it('questões zeradas nunca aprovam', () => { expect(passesFinal(0, 0)).toBe(false); });
});
