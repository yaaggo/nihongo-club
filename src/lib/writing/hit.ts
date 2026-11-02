import { Point } from './brush';

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Verdadeiro se o ponto está a até `radius` de alguma parte do traço. */
export function strokeHitsPoint(points: Point[], p: Point, radius: number): boolean {
  if (points.length === 0) return false;
  if (points.length === 1) return Math.hypot(p.x - points[0].x, p.y - points[0].y) <= radius;
  for (let i = 0; i < points.length - 1; i++) {
    if (distanceToSegment(p, points[i], points[i + 1]) <= radius) return true;
  }
  return false;
}
