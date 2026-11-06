import { describe, expect, it } from 'vitest';
import { sortReviews } from '../config';

const now = Date.parse('2026-11-05T12:00:00Z');
const review = (module_id: string, hours: number) => ({ module_id, due_at: new Date(now + hours * 3600000).toISOString() });

describe('ordem das revisões', () => {
  it('coloca as pendentes no topo, da mais atrasada para a mais recente', () => {
    const sorted = sortReviews([review('futura-curta', 5), review('pendente-nova', -2), review('futura-longa', 40), review('pendente-antiga', -30)], now);
    expect(sorted.map(item => item.module_id)).toEqual(['pendente-antiga', 'pendente-nova', 'futura-curta', 'futura-longa']);
  });

  it('trata o horário exato como pendente e desempata pelo módulo, sem alterar a lista original', () => {
    const original = [review('b', 0), review('a', 0), review('c', 3)];
    const sorted = sortReviews(original, now);
    expect(sorted.map(item => item.module_id)).toEqual(['a', 'b', 'c']);
    expect(original.map(item => item.module_id)).toEqual(['b', 'a', 'c']);
  });

  it('mantém pendentes acima mesmo com muitas revisões acumuladas', () => {
    const many = Array.from({ length: 40 }, (_, i) => review(`m${String(i).padStart(2, '0')}`, i % 3 === 0 ? -(i + 1) : i + 1));
    const sorted = sortReviews(many, now);
    const firstFuture = sorted.findIndex(item => Date.parse(item.due_at) > now);
    expect(sorted.slice(0, firstFuture).every(item => Date.parse(item.due_at) <= now)).toBe(true);
    expect(sorted.slice(firstFuture).every(item => Date.parse(item.due_at) > now)).toBe(true);
  });
});
