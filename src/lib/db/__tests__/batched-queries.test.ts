// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, calls: [] as { table: string; filters: [string, unknown][]; range?: [number, number] }[] }));

/** Mínimo do cliente do Supabase: filtros encadeados + `range`, que devolve a página pedida. */
vi.mock('../client', () => ({
  supabase: {
    from(table: string) {
      const call = { table, filters: [] as [string, unknown][], range: undefined as [number, number] | undefined };
      state.calls.push(call);
      const builder = {
        select: () => builder, order: () => builder,
        eq: (column: string, value: unknown) => { call.filters.push([column, value]); return builder; },
        gt: (column: string, value: unknown) => { call.filters.push([`${column}>`, value]); return builder; },
        range: async (from: number, to: number) => { call.range = [from, to]; return { data: state.tables[table].slice(from, to + 1), error: null }; },
      };
      return builder;
    },
  },
}));

import { getStoredSteps, getUserPerfectBests } from '../index';

beforeEach(() => { state.calls.length = 0; });

describe('consultas em lote (o Supabase não recebe uma consulta por exercício)', () => {
  it('melhor tentativa de cada exercício vem de poucas consultas paginadas, ficando a primeira (mais rápida) de cada um', async () => {
    // 2.500 tentativas perfeitas já ordenadas por tempo; 100 exercícios, cada um com várias tentativas.
    state.tables.exercise_attempts = Array.from({ length: 2500 }, (_, i) => ({ id: `a${i}`, user_id: 'u1', exercise_id: `ex-${i % 100}`, duration_ms: 1000 + i, correct_answers: 8, incorrect_answers: 0 }));
    const best = await getUserPerfectBests('u1');
    expect(best.size).toBe(100);
    expect(best.get('ex-7')).toMatchObject({ id: 'a7', duration_ms: 1007 });
    expect(state.calls).toHaveLength(3);
    expect(state.calls.map((call) => call.range)).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
    // Mesmo filtro de "tentativa sem erros" das consultas individuais.
    expect(state.calls[0].filters).toEqual([['user_id', 'u1'], ['status', 'completed'], ['is_completed', true], ['incorrect_answers', 0], ['correct_answers>', 0]]);
  });
  it('sem tentativas devolve um mapa vazio com uma única consulta', async () => {
    state.tables.exercise_attempts = [];
    expect((await getUserPerfectBests('u1')).size).toBe(0);
    expect(state.calls).toHaveLength(1);
  });
  it('etapas manuais de todos os módulos numa consulta; módulo sem etapas devolve lista vazia', async () => {
    state.tables.module_step_progress = [
      { module_id: 'm1', step: 'learn' }, { module_id: 'm1', step: 'writing' }, { module_id: 'm2', step: 'learn' },
    ];
    expect(await getStoredSteps('u1', 'm1')).toEqual(['learn', 'writing']);
    expect(await getStoredSteps('u1', 'm3')).toEqual([]);
    expect(state.calls.every((call) => call.table === 'module_step_progress' && call.filters.length === 1 && call.filters[0][1] === 'u1')).toBe(true);
  });
});
