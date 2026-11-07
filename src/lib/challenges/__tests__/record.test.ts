import { describe, expect, it } from 'vitest';
import { beatsRecord } from '../record';

describe('beatsRecord', () => {
  it('sem acertos nunca é recorde', () => {
    expect(beatsRecord({ correct_answers: 0, duration_ms: 5000 }, null)).toBe(false);
  });
  it('primeira partida com acertos é recorde', () => {
    expect(beatsRecord({ correct_answers: 3, duration_ms: 20000 }, null)).toBe(true);
  });
  it('mais acertos vence, menos acertos não', () => {
    const prev = { correct_answers: 10, duration_ms: 30000 };
    expect(beatsRecord({ correct_answers: 11, duration_ms: 60000 }, prev)).toBe(true);
    expect(beatsRecord({ correct_answers: 9, duration_ms: 10000 }, prev)).toBe(false);
  });
  it('empate de acertos desempata pelo menor tempo', () => {
    const prev = { correct_answers: 10, duration_ms: 30000 };
    expect(beatsRecord({ correct_answers: 10, duration_ms: 29000 }, prev)).toBe(true);
    expect(beatsRecord({ correct_answers: 10, duration_ms: 30000 }, prev)).toBe(false);
  });
});
