import { describe, expect, it } from 'vitest';
import { BRUSH_DEFAULT, BRUSH_MAX, BRUSH_MIN, strokeToPath } from '../brush';

const line = Array.from({ length: 30 }, (_, i) => ({ x: 20 + i * 4, y: 50, pressure: 0.5 }));
/** Altura do contorno desenhado (a linha é horizontal, então a altura é a espessura). */
function thickness(path: string) {
  const ys = [...path.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]));
  return Math.max(...ys) - Math.min(...ys);
}

describe('espessura do pincel', () => {
  it('o padrão é mais fino que o antigo (14) e fica dentro dos limites', () => {
    expect(BRUSH_DEFAULT).toBeLessThan(14);
    expect(BRUSH_MIN).toBeLessThan(BRUSH_DEFAULT);
    expect(BRUSH_MAX).toBeGreaterThan(BRUSH_DEFAULT);
  });
  it('quanto maior o valor, mais grosso o traço', () => {
    const thin = thickness(strokeToPath(line, BRUSH_MIN));
    const normal = thickness(strokeToPath(line));
    const thick = thickness(strokeToPath(line, BRUSH_MAX));
    expect(thin).toBeLessThan(normal);
    expect(normal).toBeLessThan(thick);
  });
});
