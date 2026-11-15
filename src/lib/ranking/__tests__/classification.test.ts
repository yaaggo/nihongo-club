import { describe, expect, it } from 'vitest';
import { classify, RANKS, TRACKS, DAKUTEN_FAMILY_BUDGET, COMBO_SUB_BUDGET, COMBO_SUB_LAST_BUDGET } from '../config';
import { RULE_BUDGET } from '@/lib/content/regras';
import { comparePlayers, rankingPage } from '../service';
import { existsSync } from 'node:fs';

const complete = Object.fromEntries(TRACKS.map((t) => [t.id,t.modules]));
describe('rank configuration and educational gates', () => {
  it('defines exactly 21 ordered ranks with all image assets', () => {
    expect(RANKS).toHaveLength(21);
    RANKS.forEach((r, i) => { expect(r.index).toBe(i); expect(existsSync(`public${r.image}`)).toBe(true); });
    // Hiragana: 10 módulos de 150 RP + 3 módulos de regra de leitura (3 × 40 = 120) + Dakuten (5 × 60 = 300) + Combinações (10 × 36 + 40 = 400) = 2.320.
    expect(TRACKS.reduce((sum,t) => sum + t.budget * t.modules,0) - 5 * (150 - DAKUTEN_FAMILY_BUDGET) - 10 * (150 - COMBO_SUB_BUDGET) - (150 - COMBO_SUB_LAST_BUDGET) - 3 * (150 - RULE_BUDGET)).toBe(27420);
  });
  it.each(RANKS.map((r) => [r.minimum,r.id]))('promotes at %i RP to %s with educational requirements met', (points,id) => {
    expect(classify(Number(points),complete).current.id).toBe(id);
  });
  it('never mistakes completion of the two available modules for completion of the entire track', () => {
    const result = classify(5600, { hiragana: 2 });
    expect(result.current.id).toBe('platina-3');
    expect(result.remaining).toBe(0);
    expect(result.pending).toEqual([{ track: 'Hiragana', completed: 2, required: 29 }, { track: 'Katakana', completed: 0, required: 12 }]);
  });
  it('caps classification, retains excess points, promotes after requirements and demotes after bonus loss', () => {
    expect(classify(5600, { hiragana:29,katakana:12 }).current.id).toBe('diamante-1');
    expect(classify(5600, complete).current.id).toBe('diamante-2');
    expect(classify(200).current.id).toBe('bronze-2');
    expect(classify(199).current.id).toBe('bronze-1');
    expect(classify(29000,complete).next).toBeNull();
    expect(classify(-100).current.id).toBe('bronze-1');
  });
  it('validates pagination and all deterministic tie breakers', () => {
    expect(['0','-1','no','1.5',undefined].map(rankingPage)).toEqual([1,1,1,1,1]);
    expect(rankingPage('2')).toBe(2);
    const a = { base_rp:100,fixed_earned:50,base_reached_at:'2026-01-01',user_id:'a' };
    expect(comparePlayers(a,{...a,base_rp:101})).toBeGreaterThan(0);
    expect(comparePlayers(a,{...a,fixed_earned:51})).toBeGreaterThan(0);
    expect(comparePlayers(a,{...a,base_reached_at:'2026-01-02'})).toBeLessThan(0);
    expect(comparePlayers(a,{...a,user_id:'b'})).toBeLessThan(0);
  });
});
