import { describe, it, expect } from 'vitest';
import { buildSvg, extractPaths, MAX_STROKES, MAX_SVG_BYTES } from '../svg';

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
});
