import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db/client', () => ({ supabase: null }));
vi.mock('@/lib/duels/service', () => ({ duelRecords: async () => new Map(), completedDuelModules: async () => [] }));
vi.mock('@/lib/content/repository', () => ({ getContent: async () => ({}) }));
const streaks: Record<string, number> = { t1: 1, t2: 5 };
vi.mock('@/lib/profile/dashboard-activity-service', () => ({ getDashboardActivity: async (id: string) => ({ streak: streaks[id] ?? 0, week: [], points: [] }) }));
const { rankBoard, boardId, getBoard } = await import('../boards');

const row = (id: string, name: string, value: number, secondary: number) => ({ user_id: id, username: id, display_name: name, avatar_url: null, value, secondary });
describe('quadros de classificação', () => {
  it('ordena pelo valor, desempata pelo secundário (exercícios) e numera; quem tem zero fica de fora', () => {
    const ranked = rankBoard([row('a', 'Ana', 3, 10), row('b', 'Bia', 5, 1), row('c', 'Caio', 3, 40), row('d', 'Davi', 0, 99)]);
    expect(ranked.map((r) => [r.display_name, r.position])).toEqual([['Bia', 1], ['Caio', 2], ['Ana', 3]]);
  });
  it('aceita só abas conhecidas', () => {
    expect(boardId('duelo')).toBe('duelo');
    expect(boardId('estudos')).toBe('estudos');
    expect(boardId('tempo')).toBe('tempo');
    expect(boardId('xyz')).toBe('geral');
    expect(boardId(undefined)).toBe('geral');
  });
  it('tempo: soma o tempo de jogo, desempata pela sequência atual e deixa de fora quem tem menos de 1 minuto', async () => {
    const { localDb } = await import('@/lib/db');
    const profile = (id: string, name: string) => ({ id, username: id, display_name: name, avatar_url: null, role: 'student' });
    for (const p of [profile('t1', 'Tina'), profile('t2', 'Theo'), profile('t3', 'Tom')]) localDb.profiles.set(p.id, p as never);
    (globalThis as { __nihongoStudy?: Map<string, { days: Map<string, number>; lastTick: null }> }).__nihongoStudy = new Map([
      ['t1', { days: new Map([['2026-11-10', 1800], ['2026-11-11', 1800]]), lastTick: null }],
      ['t2', { days: new Map([['2026-11-12', 3600]]), lastTick: null }],
      ['t3', { days: new Map([['2026-11-12', 30]]), lastTick: null }],
    ]);
    const board = await getBoard('tempo', 't2');
    expect(board.entries.map((e) => [e.display_name, e.value, e.secondary, e.position])).toEqual([['Theo', 3600, 5, 1], ['Tina', 3600, 1, 2]]);
    expect(board.personal?.position).toBe(1);
  });
});
