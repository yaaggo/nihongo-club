import { describe, expect, it } from 'vitest';
import { hitItem, localBounds, rectsOverlap, screenToWorld, toLocal, toWorld, unionBounds, worldBounds, zoomAt } from '../geometry';
import type { BoardItem, ImageItem, StrokeItem } from '../types';

const tf = (extra = {}) => ({ x: 0, y: 0, r: 0, s: 1, ...extra });
const stroke = (pts: number[], extra: Partial<StrokeItem> = {}): StrokeItem => ({ id: 's', type: 'stroke', author: 'a', color: '#fff', size: 4, pts, tf: tf(), ...extra });
const image = (extra: Partial<ImageItem> = {}): ImageItem => ({ id: 'i', type: 'image', author: 'a', src: 'x', w: 100, h: 50, tf: tf(), ...extra });

describe('geometria do quadro', () => {
  it('toWorld e toLocal são inversas, com rotação, escala e deslocamento', () => {
    const t = tf({ x: 30, y: -10, r: 0.7, s: 1.6 });
    const c = { x: 50, y: 25 };
    for (const p of [{ x: 0, y: 0 }, { x: 100, y: 50 }, { x: 13, y: 41 }]) {
      const back = toLocal(t, c, toWorld(t, c, p));
      expect(back.x).toBeCloseTo(p.x, 6); expect(back.y).toBeCloseTo(p.y, 6);
    }
  });
  it('o centro do item vai para centro + deslocamento, mesmo girado e escalado', () => {
    const t = tf({ x: 30, y: 40, r: 1.2, s: 2 });
    const w = toWorld(t, { x: 50, y: 25 }, { x: 50, y: 25 });
    expect(w).toEqual({ x: 80, y: 65 });
  });
  it('limites de traço incluem a espessura; imagem usa w e h', () => {
    expect(localBounds(stroke([10, 10, 30, 20]))).toEqual({ x: 8, y: 8, w: 24, h: 14 });
    expect(localBounds(image())).toEqual({ x: 0, y: 0, w: 100, h: 50 });
  });
  it('limites no quadro acompanham a rotação (90 graus troca largura e altura)', () => {
    const b = worldBounds(image({ tf: tf({ r: Math.PI / 2 }) }));
    expect(b.w).toBeCloseTo(50, 6); expect(b.h).toBeCloseTo(100, 6);
  });
  it('acerto: traço pela distância ao desenho, imagem pela área, ambos com a transformação', () => {
    const s = stroke([0, 0, 100, 0], { size: 6 });
    expect(hitItem(s, { x: 50, y: 2 }, 0)).toBe(true);
    expect(hitItem(s, { x: 50, y: 20 }, 0)).toBe(false);
    expect(hitItem(s, { x: 50, y: 12 }, 10)).toBe(true);
    const img = image({ tf: tf({ x: 200, y: 0 }) });
    expect(hitItem(img, { x: 250, y: 25 }, 0)).toBe(true);
    expect(hitItem(img, { x: 50, y: 25 }, 0)).toBe(false);
    const turned = image({ tf: tf({ r: Math.PI / 2 }) });
    expect(hitItem(turned, { x: 50, y: 70 }, 0)).toBe(true);
    expect(hitItem(turned, { x: 5, y: 25 }, 0)).toBe(false);
  });
  it('união de limites e sobreposição', () => {
    const items: BoardItem[] = [image(), image({ id: 'j', tf: tf({ x: 300, y: 100 }) })];
    expect(unionBounds(items)).toEqual({ x: 0, y: 0, w: 400, h: 150 });
    expect(unionBounds([])).toBeNull();
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 5, w: 10, h: 10 })).toBe(false);
  });
  it('zoom em um ponto mantém esse ponto parado na tela', () => {
    const view = { x: 120, y: -40, zoom: 1.3 };
    const before = screenToWorld(view, 300, 200);
    const next = zoomAt(view, 300, 200, 2.4);
    const after = screenToWorld(next, 300, 200);
    expect(after.x).toBeCloseTo(before.x, 6); expect(after.y).toBeCloseTo(before.y, 6);
    expect(zoomAt(view, 0, 0, 99).zoom).toBe(6);
    expect(zoomAt(view, 0, 0, 0.0001).zoom).toBe(0.1);
  });
});

describe('limites guardados por item', () => {
  it('o mesmo objeto devolve o mesmo retângulo; item novo (atualizado) é recalculado', () => {
    const a = stroke([0, 0, 10, 0]);
    expect(localBounds(a)).toBe(localBounds(a));
    const moved = { ...a, pts: [0, 0, 50, 0] };
    expect(localBounds(moved).w).toBeGreaterThan(localBounds(a).w);
  });
  it('acerto fora da caixa do traço é recusado sem testar segmentos', () => {
    const a = stroke([0, 0, 100, 0]);
    expect(hitItem(a, { x: 50, y: 1 }, 2)).toBe(true);
    expect(hitItem(a, { x: 50, y: 40 }, 2)).toBe(false);
  });
});
