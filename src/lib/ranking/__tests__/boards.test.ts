import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db/client', () => ({ supabase: null }));
vi.mock('@/lib/duels/service', () => ({ duelRecords: async () => new Map(), completedDuelModules: async () => [] }));
vi.mock('@/lib/content/repository', () => ({ getContent: async () => ({}) }));
const { rankBoard, boardId } = await import('../boards');

const row = (id: string, name: string, value: number, secondary: number) => ({ user_id: id, username: id, display_name: name, avatar_url: null, value, secondary });
describe('quadros de classificação', () => {
  it('ordena pelo valor, desempata pelo secundário (exercícios) e numera; quem tem zero fica de fora', () => {
    const ranked = rankBoard([row('a', 'Ana', 3, 10), row('b', 'Bia', 5, 1), row('c', 'Caio', 3, 40), row('d', 'Davi', 0, 99)]);
    expect(ranked.map((r) => [r.display_name, r.position])).toEqual([['Bia', 1], ['Caio', 2], ['Ana', 3]]);
  });
  it('aceita só abas conhecidas', () => {
    expect(boardId('duelo')).toBe('duelo');
    expect(boardId('estudos')).toBe('estudos');
    expect(boardId('xyz')).toBe('geral');
    expect(boardId(undefined)).toBe('geral');
  });
});
