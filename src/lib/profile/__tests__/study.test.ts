import { describe, expect, it } from 'vitest';
import { StudyClock, creditedSeconds, formatStudyTime } from '../study';

describe('creditedSeconds', () => {
  it('aceita o relatado quando cabe no tempo que passou', () => {
    expect(creditedSeconds(60, 60)).toBe(60);
    expect(creditedSeconds(45, 61.2)).toBe(45);
  });
  it('nunca passa do tempo real decorrido (mais 2 s de folga)', () => {
    expect(creditedSeconds(120, 10)).toBe(12);
    expect(creditedSeconds(60, 0)).toBe(2);
  });
  it('limita cada envio a 125 s e o primeiro envio a 60 s', () => {
    expect(creditedSeconds(9999, 100000)).toBe(125);
    expect(creditedSeconds(100, null)).toBe(60);
    expect(creditedSeconds(30, null)).toBe(30);
  });
  it('ignora valores inválidos ou negativos', () => {
    for (const bad of [-5, NaN, Infinity, '60', null, undefined, {}]) expect(creditedSeconds(bad, 100)).toBe(0);
  });
});

describe('formatStudyTime', () => {
  it('formata minutos e horas', () => {
    expect(formatStudyTime(0)).toBe('0 min');
    expect(formatStudyTime(59)).toBe('0 min');
    expect(formatStudyTime(60 * 45)).toBe('45 min');
    expect(formatStudyTime(3600)).toBe('1h');
    expect(formatStudyTime(3725)).toBe('1h 02min');
    expect(formatStudyTime(3600 * 12 + 60 * 30)).toBe('12h 30min');
    expect(formatStudyTime(-10)).toBe('0 min');
  });
});

describe('StudyClock', () => {
  const S = 1000;
  it('conta o tempo com gestos e para sozinho depois de 90 s parado', () => {
    const clock = new StudyClock(true);
    clock.input(0);
    clock.input(30 * S);
    expect(clock.take(60 * S)).toBe(60);       // gesto em 30 s mantém a contagem até 120 s
    expect(clock.take(200 * S)).toBe(60);      // 60→120 s; depois ocioso
    expect(clock.take(300 * S)).toBe(0);
  });
  it('não conta com a aba escondida e volta a contar ao voltar', () => {
    const clock = new StudyClock(true);
    clock.input(0);
    clock.setVisible(false, 20 * S);
    expect(clock.take(100 * S)).toBe(20);
    clock.setVisible(true, 100 * S);
    expect(clock.take(130 * S)).toBe(30);
  });
  it('zera a cada coleta e ignora relógio que anda para trás', () => {
    const clock = new StudyClock(true);
    clock.input(100 * S);
    expect(clock.take(110 * S)).toBe(10);
    expect(clock.take(105 * S)).toBe(0);
  });
  it('começa parado se a aba abre escondida', () => {
    const clock = new StudyClock(false);
    clock.input(0);
    expect(clock.take(50 * S)).toBe(0);
  });
});
