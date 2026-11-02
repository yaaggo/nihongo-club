import { describe, it, expect } from 'vitest';
import { strokeToPath, Point } from '../brush';

describe('strokeToPath', () => {
  it('returns empty string without enough points', () => {
    expect(strokeToPath([])).toBe('');
    expect(strokeToPath([{ x: 10, y: 10 }])).toBe('');
  });

  it('returns empty string when all points are the same', () => {
    expect(strokeToPath([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }])).toBe('');
  });

  it('builds a closed path for a simple line', () => {
    const d = strokeToPath([{ x: 0, y: 0 }, { x: 20, y: 20 }, { x: 40, y: 40 }]);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(d).not.toContain('NaN');
  });

  it('rounds coordinates to one decimal place', () => {
    const pts: Point[] = Array.from({ length: 30 }, (_, i) => ({ x: i * 3.337, y: Math.sin(i / 3) * 20 + 100 }));
    expect(strokeToPath(pts)).not.toMatch(/\d+\.\d{2,}/);
  });

  it('keeps a long stroke compact', () => {
    const pts: Point[] = Array.from({ length: 60 }, (_, i) => ({ x: i * 4, y: 150 + Math.sin(i / 4) * 30 }));
    expect(strokeToPath(pts).length).toBeLessThan(1500);
  });

  it('keeps a slow, dense stroke small', () => {
    const pts: Point[] = Array.from({ length: 600 }, (_, i) => ({ x: 40 + i * 0.4, y: 150 + Math.sin(i / 40) * 60 + Math.sin(i * 12.9898) * 1.2 }));
    expect(strokeToPath(pts).length).toBeLessThan(3500);
  });
});
