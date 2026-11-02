import { describe, it, expect } from 'vitest';
import { compressImageToFitLimit } from '../client-compress';

describe('Client Image Compression', () => {
  it('returns non-raster images as-is (e.g. svg)', async () => {
    const file = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });
    const result = await compressImageToFitLimit(file);
    expect(result).toBe(file);
  });

  it('is exported and callable with File objects', () => {
    expect(typeof compressImageToFitLimit).toBe('function');
  });
});
