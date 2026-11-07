import { describe, expect, it } from 'vitest';
import { BRUSH_DEFAULT, BRUSH_MAX, BRUSH_MIN, strokeToPath } from '../brush';

/** Área do contorno (fórmula do cadarço) sobre os pontos finais de cada segmento do caminho. */
function area(path: string) {
  const nums = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  let sum = 0;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; sum += x0 * y1 - x1 * y0; }
  return Math.abs(sum) / 2;
}

describe('traços curtos e rápidos continuam visíveis', () => {
  const sparse = [{ x: 184, y: 136 }, { x: 325, y: 174.5 }, { x: 466, y: 213 }];   // um arrasto rápido: poucos pontos, muito espaçados
  for (const size of [BRUSH_MIN, BRUSH_DEFAULT, BRUSH_MAX]) {
    it(`espessura ${size}: o contorno tem área (não vira uma linha sem largura)`, () => {
      expect(area(strokeToPath(sparse, size))).toBeGreaterThan(size * 40);
    });
  }
});
