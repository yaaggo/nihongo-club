// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ user: null as null | { id: string; username: string; display_name: string } }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => state.user }));
vi.mock('@/lib/flashcards/service', () => ({
  flashcardDeck: async () => ({ words: [{ id: 'w1', kana: 'ねこ', romaji: 'neko', meaning: 'gato', aliases: [] }], modules: [] }),
  flashcardStats: async () => ({ w1: { seen: 1, box: 1 } }),
}));
import { GET } from '../route';

beforeEach(() => { state.user = { id: 'u1', username: 'yago', display_name: 'Yago' }; });

describe('API do baralho de flashcards', () => {
  it('exige login', async () => {
    state.user = null;
    expect((await GET()).status).toBe(401);
  });
  it('devolve usuário, palavras, módulos e estatísticas sem cache', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body.user).toEqual({ id: 'u1', username: 'yago', displayName: 'Yago' });
    expect(body.words[0].kana).toBe('ねこ');
    expect(body.stats.w1.box).toBe(1);
  });
});
