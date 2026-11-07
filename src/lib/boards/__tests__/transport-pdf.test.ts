import { describe, expect, it } from 'vitest';
import { createAssembler, splitMessage } from '../transport';
import { buildPdf } from '../pdf';
import type { BoardMessage, ImageItem } from '../types';

describe('mensagens grandes em pedaços', () => {
  const big: ImageItem = { id: 'i', type: 'image', author: 'a', src: 'data:image/webp;base64,' + 'A'.repeat(150_000), w: 10, h: 10, tf: { x: 0, y: 0, r: 0, s: 1 } };
  const message: BoardMessage = { t: 'add', item: big };
  it('mensagem pequena vai inteira', () => {
    const wire = splitMessage({ t: 'bye', id: 'x' }, 'm1');
    expect(wire).toEqual([{ kind: 'm', message: { t: 'bye', id: 'x' } }]);
  });
  it('mensagem grande é partida em pedaços pequenos e remontada, mesmo fora de ordem', () => {
    const wire = splitMessage(message, 'm2', 60_000);
    expect(wire.length).toBeGreaterThan(2);
    for (const part of wire) expect(part.kind === 'c' ? part.data.length : 0).toBeLessThanOrEqual(60_000);
    const assemble = createAssembler();
    const chunks = wire.filter((w): w is Extract<typeof w, { kind: 'c' }> => w.kind === 'c').reverse();
    let done: BoardMessage | null = null;
    chunks.forEach((chunk, index) => { const result = assemble(chunk); if (index < chunks.length - 1) expect(result).toBeNull(); else done = result; });
    expect(done).toEqual(message);
  });
});

describe('PDF', () => {
  it('gera um PDF válido de uma página com a imagem embutida', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = buildPdf(jpeg, 800, 600, 300, 225);
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 300.00 225.00]');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    const startxref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(5);
    offsets.forEach((offset, i) => expect(text.slice(offset, offset + 7)).toBe(`${i + 1} 0 obj`));
  });
});
