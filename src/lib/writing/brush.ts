import getStroke from 'perfect-freehand';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

/** Espessura do pincel (unidades do quadro): o usuário escolhe entre MIN e MAX; o padrão é fino. */
export const BRUSH_MIN = 3;
export const BRUSH_MAX = 16;
export const BRUSH_DEFAULT = 8;

const BRUSH = {
  size: BRUSH_DEFAULT,
  thinning: 0.65,
  smoothing: 0.6,
  streamline: 0.5,
  simulatePressure: true,
  start: { taper: 14 },
  end: { taper: 14 },
  last: true,
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Converte os pontos de um traço no contorno SVG do pincel (variável com a velocidade). */
export function strokeToPath(points: Point[], size: number = BRUSH_DEFAULT): string {
  const distinct = points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
  if (distinct.length < 2) return '';

  const outline = getStroke(
    distinct.map((p) => [p.x, p.y, p.pressure ?? 0.5]),
    { ...BRUSH, size, start: { taper: size }, end: { taper: size } }
  );
  if (outline.length < 3) return '';
  // Pincel fino gera quase o dobro de pontos no contorno; pega um sim, um não (a curva é suavizada depois) para o traço continuar leve.
  // Só nos traços longos: num traço curto ou rápido (poucos pontos) tirar pontos juntaria os dois lados do contorno e o traço sumiria.
  const kept = size <= 10 && outline.length > 60 ? outline.filter((_, i) => i % 2 === 0 || i === outline.length - 1) : outline;

  const parts: string[] = [`M ${r1(kept[0][0])} ${r1(kept[0][1])} Q`];
  for (let i = 0; i < kept.length; i++) {
    const [x0, y0] = kept[i];
    const [x1, y1] = kept[(i + 1) % kept.length];
    parts.push(`${r1(x0)} ${r1(y0)} ${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}
