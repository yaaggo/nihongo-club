import { describe, expect, it } from 'vitest';
import { safeNextPath } from '../next-path';

describe('destino depois do login', () => {
  it('aceita caminhos internos', () => {
    expect(safeNextPath('/flashcards/mini?shell=desktop')).toBe('/flashcards/mini?shell=desktop');
  });
  it('recusa outros sites e valores estranhos', () => {
    for (const bad of ['https://mal.com', '//mal.com', '/\\mal.com', 'flashcards', '', undefined, 5, '/a\nb']) expect(safeNextPath(bad)).toBe('/dashboard');
  });
});
