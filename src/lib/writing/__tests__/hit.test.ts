import { describe, it, expect } from 'vitest';
import { strokeHitsPoint } from '../hit';

describe('strokeHitsPoint', () => {
  const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];

  it('hits a point near a segment', () => {
    expect(strokeHitsPoint(line, { x: 50, y: 3 }, 8)).toBe(true);
  });

  it('misses a point far from the segment', () => {
    expect(strokeHitsPoint(line, { x: 50, y: 30 }, 8)).toBe(false);
  });

  it('works with a single-point stroke', () => {
    expect(strokeHitsPoint([{ x: 10, y: 10 }], { x: 12, y: 12 }, 8)).toBe(true);
    expect(strokeHitsPoint([{ x: 10, y: 10 }], { x: 60, y: 60 }, 8)).toBe(false);
  });
});
