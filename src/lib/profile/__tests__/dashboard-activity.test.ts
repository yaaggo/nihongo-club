import { describe, expect, it } from 'vitest';
import { dashboardActivity, emptyActivityPoint, flameLevel, shiftDay } from '../dashboard-activity';

describe('sequência no Início', () => {
  it('recorta os dias anteriores ao início do histórico e mantém os dias sem atividade', () => {
    const today = '2026-11-12';
    const points = Array.from({ length: 30 }, (_, index) => emptyActivityPoint(shiftDay(today, index - 29)));
    const start = shiftDay(today, -3);
    points[26].exercisesAttempted = 2;
    points[29].duelsPlayed = 1;
    const history = dashboardActivity(today, [today], points).points;

    expect(history.map(point => point.day)).toEqual([start, shiftDay(today, -2), shiftDay(today, -1), today]);
    expect(history.map(point => point.exercisesAttempted)).toEqual([2, 0, 0, 0]);
    expect(dashboardActivity(today, [shiftDay(today, -40)], points).points).toHaveLength(30);
  });

  it('distingue uma conta sem histórico de uma conta com apenas um dia', () => {
    const today = '2026-11-12';
    const points = [emptyActivityPoint(shiftDay(today, -1)), emptyActivityPoint(today)];
    expect(dashboardActivity(today, [], points).points).toEqual([]);
    expect(dashboardActivity(today, [today], points).points).toEqual([points[1]]);
  });

  it('mantém as cores históricas de cada dia e começa a semana no domingo', () => {
    const today = '2026-11-12';
    const activeDays = Array.from({ length: 16 }, (_, index) => shiftDay(today, index - 15));
    const result = dashboardActivity(today, activeDays, []);
    expect(result.streak).toBe(16);
    expect(result.week.map(({ day }) => day)).toEqual([
      '2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14',
    ]);
    expect(result.week.map(({ streak }) => flameLevel(streak))).toEqual([2, 2, 2, 3, 3, 0, 0]);
    expect(result.week.find(day => day.today)?.day).toBe(today);
  });

  it('mantém a sequência de ontem, perde depois de um dia inteiro e cobre todas as faixas', () => {
    const active = ['2026-11-09', '2026-11-10'];
    expect(dashboardActivity('2026-11-11', active, []).streak).toBe(2);
    expect(dashboardActivity('2026-11-12', active, []).streak).toBe(0);
    expect([0, 1, 6, 7, 14, 15, 29, 30].map(flameLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
});
