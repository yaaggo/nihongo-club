import { Point } from './brush';

export interface Stroke {
  id: string;
  points: Point[];
  /** Contorno já calculado (traços restaurados do servidor não têm os pontos brutos). */
  d?: string;
}

export interface History {
  strokes: Stroke[];
  /** Estados anteriores de `strokes` (para desfazer). */
  past: Stroke[][];
  /** Estados desfeitos (para refazer). */
  future: Stroke[][];
}

export function createHistory(): History {
  return { strokes: [], past: [], future: [] };
}

function commit(h: History, strokes: Stroke[]): History {
  return { strokes, past: [...h.past, h.strokes], future: [] };
}

export function addStroke(h: History, stroke: Stroke): History {
  return commit(h, [...h.strokes, stroke]);
}

export function eraseStroke(h: History, id: string): History {
  if (!h.strokes.some((s) => s.id === id)) return h;
  return commit(h, h.strokes.filter((s) => s.id !== id));
}

export function clearAll(h: History): History {
  if (h.strokes.length === 0) return h;
  return commit(h, []);
}

export function undo(h: History): History {
  if (h.past.length === 0) return h;
  const previous = h.past[h.past.length - 1];
  return { strokes: previous, past: h.past.slice(0, -1), future: [...h.future, h.strokes] };
}

export function redo(h: History): History {
  if (h.future.length === 0) return h;
  const next = h.future[h.future.length - 1];
  return { strokes: next, past: [...h.past, h.strokes], future: h.future.slice(0, -1) };
}
