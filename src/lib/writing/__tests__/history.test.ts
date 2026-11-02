import { describe, it, expect } from 'vitest';
import { createHistory, addStroke, eraseStroke, clearAll, undo, redo, Stroke } from '../history';

const s = (id: string): Stroke => ({ id, points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] });

describe('writing history', () => {
  it('undoes and redoes added strokes', () => {
    let h = addStroke(addStroke(createHistory(), s('a')), s('b'));
    expect(h.strokes.map((x) => x.id)).toEqual(['a', 'b']);
    h = undo(h);
    expect(h.strokes.map((x) => x.id)).toEqual(['a']);
    h = redo(h);
    expect(h.strokes.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('is a no-op to undo or redo an empty history', () => {
    const h = createHistory();
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });

  it('drops the redo stack when a new stroke follows an undo', () => {
    let h = addStroke(addStroke(createHistory(), s('a')), s('b'));
    h = addStroke(undo(h), s('c'));
    expect(h.strokes.map((x) => x.id)).toEqual(['a', 'c']);
    expect(redo(h)).toBe(h);
  });

  it('erases only the requested stroke and can undo it', () => {
    let h = addStroke(addStroke(createHistory(), s('a')), s('b'));
    h = eraseStroke(h, 'a');
    expect(h.strokes.map((x) => x.id)).toEqual(['b']);
    expect(undo(h).strokes.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('ignores erasing an unknown stroke', () => {
    const h = addStroke(createHistory(), s('a'));
    expect(eraseStroke(h, 'zzz')).toBe(h);
  });

  it('clears everything and can undo it; clearing empty is a no-op', () => {
    const empty = createHistory();
    expect(clearAll(empty)).toBe(empty);
    let h = addStroke(addStroke(empty, s('a')), s('b'));
    h = clearAll(h);
    expect(h.strokes).toEqual([]);
    expect(undo(h).strokes.map((x) => x.id)).toEqual(['a', 'b']);
  });
});
