import { describe, it, expect } from 'vitest';
import { buildSvg, extractPaths, pathToPoints, MAX_STROKES, MAX_SVG_BYTES } from '../svg';

describe('svg helpers', () => {
  it('round-trips valid paths', () => {
    expect(extractPaths(buildSvg(['M0 0L1 1Z', 'M2 2 Q 3 3 4 4Z']))).toEqual(['M0 0L1 1Z', 'M2 2 Q 3 3 4 4Z']);
  });

  it('returns an empty list for an empty string', () => {
    expect(extractPaths('')).toEqual([]);
  });

  it('drops scripts and event handlers when rebuilt', () => {
    const hostile = '<svg><script>alert(1)</script><path onload="x()" d="M0 0L5 5Z"/></svg>';
    const rebuilt = buildSvg(extractPaths(hostile)!);
    expect(rebuilt).not.toContain('script');
    expect(rebuilt).not.toContain('onload');
    expect(rebuilt).toContain('M0 0L5 5Z');
  });

  it('rejects a path with text in d', () => {
    expect(extractPaths('<svg><path d="M0 0 alert(1)"/></svg>')).toBeNull();
  });

  it('rejects too many strokes', () => {
    const paths = Array.from({ length: MAX_STROKES + 1 }, () => 'M0 0L1 1Z');
    expect(extractPaths(buildSvg(paths))).toBeNull();
  });

  it('rejects oversized input', () => {
    expect(extractPaths('x'.repeat(MAX_SVG_BYTES + 1))).toBeNull();
  });

  it('reads outline vertices from a path', () => {
    expect(pathToPoints('M 10 20 Q 30.5 40 50 60 Z')).toEqual([
      { x: 10, y: 20 }, { x: 30.5, y: 40 }, { x: 50, y: 60 },
    ]);
  });

  it('accepts a realistic drawing of long, slow strokes', () => {
    const slow = 'M ' + Array.from({ length: 1400 }, (_, i) => `${i % 300}.5 ${i % 200}.5`).join(' ') + ' Z';
    expect(slow.length).toBeGreaterThan(8000);
    expect(extractPaths(buildSvg([slow, slow, slow, slow]))).toHaveLength(4);
  });
});
