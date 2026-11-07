import type { BoardItem, Transform } from './types';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Pt { x: number; y: number }

/**
 * Retângulo (no espaço local do item, antes da transformação) que contém o item.
 * Os itens são imutáveis (mudar = criar outro objeto), então o resultado fica guardado por objeto: sem isso, cada quadro
 * desenhado percorria todos os pontos de todos os traços só para achar o centro de cada um.
 */
const boundsCache = new WeakMap<BoardItem, Rect>();
export function localBounds(item: BoardItem): Rect {
  let rect = boundsCache.get(item);
  if (!rect) { rect = computeLocalBounds(item); boundsCache.set(item, rect); }
  return rect;
}
function computeLocalBounds(item: BoardItem): Rect {
  if (item.type === 'stroke') {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < item.pts.length; i += 2) {
      minX = Math.min(minX, item.pts[i]); maxX = Math.max(maxX, item.pts[i]);
      minY = Math.min(minY, item.pts[i + 1]); maxY = Math.max(maxY, item.pts[i + 1]);
    }
    if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
    const pad = item.size / 2;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + item.size, h: maxY - minY + item.size };
  }
  if (item.type === 'rect') { const pad = item.size / 2; return { x: -pad, y: -pad, w: item.w + item.size, h: item.h + item.size }; }
  return { x: 0, y: 0, w: item.w, h: item.h };
}

export const centerOf = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Ponto local → ponto no quadro: gira e escala em torno do centro do item e depois o desloca. */
export function toWorld(tf: Transform, c: Pt, p: Pt): Pt {
  const dx = (p.x - c.x) * tf.s, dy = (p.y - c.y) * tf.s;
  const cos = Math.cos(tf.r), sin = Math.sin(tf.r);
  return { x: c.x + tf.x + dx * cos - dy * sin, y: c.y + tf.y + dx * sin + dy * cos };
}

/** Ponto no quadro → ponto local do item (inverso de `toWorld`). */
export function toLocal(tf: Transform, c: Pt, p: Pt): Pt {
  const dx = p.x - c.x - tf.x, dy = p.y - c.y - tf.y;
  const cos = Math.cos(-tf.r), sin = Math.sin(-tf.r);
  const s = tf.s || 1;
  return { x: c.x + (dx * cos - dy * sin) / s, y: c.y + (dx * sin + dy * cos) / s };
}

/** Os quatro cantos do item, já transformados, no quadro. */
export function worldCorners(item: BoardItem): Pt[] {
  const b = localBounds(item), c = centerOf(b);
  return [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }].map((p) => toWorld(item.tf, c, p));
}

/** Retângulo (alinhado aos eixos) que contém o item transformado. */
export function worldBounds(item: BoardItem): Rect {
  const cs = worldCorners(item);
  const xs = cs.map((p) => p.x), ys = cs.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function unionBounds(items: readonly BoardItem[]): Rect | null {
  if (!items.length) return null;
  const all = items.map(worldBounds);
  const x = Math.min(...all.map((r) => r.x)), y = Math.min(...all.map((r) => r.y));
  return { x, y, w: Math.max(...all.map((r) => r.x + r.w)) - x, h: Math.max(...all.map((r) => r.y + r.h)) - y };
}

const distToSegment = (p: Pt, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2));
  return Math.hypot(p.x - (ax + t * dx), p.y - (ay + t * dy));
};

/** O ponto (no quadro) acerta o item? `slack` = folga em unidades do quadro (para dedos e zoom pequeno). */
export function hitItem(item: BoardItem, point: Pt, slack: number): boolean {
  const b = localBounds(item), c = centerOf(b);
  const p = toLocal(item.tf, c, point);
  const tol = slack / (item.tf.s || 1);
  if (p.x < b.x - tol || p.x > b.x + b.w + tol || p.y < b.y - tol || p.y > b.y + b.h + tol) return false;   // fora da caixa: nem testa os segmentos
  if (item.type === 'stroke') {
    const reach = item.size / 2 + tol;
    if (item.pts.length === 2) return Math.hypot(p.x - item.pts[0], p.y - item.pts[1]) <= reach;
    for (let i = 0; i + 3 < item.pts.length; i += 2) {
      if (distToSegment(p, item.pts[i], item.pts[i + 1], item.pts[i + 2], item.pts[i + 3]) <= reach) return true;
    }
    return false;
  }
  return true;
}

/** O retângulo de seleção (marquee) toca o item? Usa o retângulo que contém o item transformado. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

export const normalizeRect = (a: Pt, b: Pt): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

/** Visão do quadro: `x`,`y` = canto superior esquerdo visível (no quadro) e `zoom`. */
export interface View { x: number; y: number; zoom: number }
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 6;
export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
export const screenToWorld = (view: View, sx: number, sy: number): Pt => ({ x: view.x + sx / view.zoom, y: view.y + sy / view.zoom });
/** Muda o zoom mantendo o ponto da tela (sx, sy) parado. */
export function zoomAt(view: View, sx: number, sy: number, zoom: number): View {
  const next = clampZoom(zoom);
  const w = screenToWorld(view, sx, sy);
  return { zoom: next, x: w.x - sx / next, y: w.y - sy / next };
}
