import getStroke from 'perfect-freehand';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

const BRUSH = {
  size: 14,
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
export function strokeToPath(points: Point[]): string {
  const distinct = points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
  if (distinct.length < 2) return '';

  const outline = getStroke(
    distinct.map((p) => [p.x, p.y, p.pressure ?? 0.5]),
    BRUSH
  );
  if (outline.length < 3) return '';

  const parts: string[] = [`M ${r1(outline[0][0])} ${r1(outline[0][1])} Q`];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    parts.push(`${r1(x0)} ${r1(y0)} ${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}
