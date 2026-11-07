import { describe, expect, it } from 'vitest';
import { BoardDoc, History, applyHistory } from '../doc';
import type { BoardItem, StrokeItem } from '../types';

const stroke = (id: string, extra: Partial<StrokeItem> = {}): StrokeItem => ({ id, type: 'stroke', author: 'a', color: '#fff', size: 4, pts: [0, 0, 10, 10], tf: { x: 0, y: 0, r: 0, s: 1 }, ...extra });

describe('BoardDoc', () => {
  it('guarda a ordem de desenho, atualiza transformação e cor e remove', () => {
    const doc = new BoardDoc();
    doc.add(stroke('1')); doc.add(stroke('2'));
    expect(doc.items.map((i) => i.id)).toEqual(['1', '2']);
    doc.update('1', { x: 40, color: '#f00' });
    expect(doc.get('1')).toMatchObject({ color: '#f00', tf: { x: 40, y: 0, r: 0, s: 1 } });
    doc.remove(['1']);
    expect(doc.items.map((i) => i.id)).toEqual(['2']);
    doc.update('zzz', { x: 1 });
  });
  it('traço em andamento de outra pessoa cresce por pedaços e some quando o traço final chega', () => {
    const doc = new BoardDoc();
    doc.applyRemote({ t: 'live', id: 'x', by: 'b', color: '#fff', size: 4, pts: [0, 0, 1, 1] });
    doc.applyRemote({ t: 'live', id: 'x', by: 'b', color: '#fff', size: 4, pts: [2, 2] });
    expect(doc.live.get('x')?.pts).toEqual([0, 0, 1, 1, 2, 2]);
    doc.applyRemote({ t: 'add', item: stroke('x') });
    expect(doc.live.size).toBe(0);
    expect(doc.has('x')).toBe(true);
  });
  it('notifica quem assina a cada mudança', () => {
    const doc = new BoardDoc(); let calls = 0;
    const off = doc.subscribe(() => { calls++; });
    doc.add(stroke('1')); doc.remove(['1']); off(); doc.add(stroke('2'));
    expect(calls).toBe(2);
  });
});

describe('desfazer e refazer', () => {
  it('desfaz e refaz adição e movimento, devolvendo as mensagens para os outros', () => {
    const doc = new BoardDoc(), history = new History();
    const a = stroke('a');
    doc.add(a); history.push({ kind: 'add', items: [a] });
    doc.update('a', { x: 50 }); history.push({ kind: 'upd', changes: [{ id: 'a', before: { x: 0 }, after: { x: 50 } }] });

    let out = applyHistory(doc, history.popUndo()!, 'undo', 'me');
    expect(doc.get('a')?.tf.x).toBe(0);
    expect(out).toEqual([{ t: 'upd', id: 'a', by: 'me', patch: { x: 0 } }]);
    out = applyHistory(doc, history.popUndo()!, 'undo', 'me');
    expect(doc.has('a')).toBe(false);
    expect(out).toEqual([{ t: 'del', ids: ['a'], by: 'me' }]);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(true);
    applyHistory(doc, history.popRedo()!, 'redo', 'me');
    expect(doc.has('a')).toBe(true);
  });
  it('desfazer uma remoção traz o item de volta; uma nova ação limpa o refazer', () => {
    const doc = new BoardDoc(), history = new History();
    const a: BoardItem = stroke('a');
    history.push({ kind: 'del', items: [a] });
    applyHistory(doc, history.popUndo()!, 'undo', 'me');
    expect(doc.has('a')).toBe(true);
    expect(history.canRedo).toBe(true);
    history.push({ kind: 'add', items: [a] });
    expect(history.canRedo).toBe(false);
  });
});

describe('caches do quadro', () => {
  it('items reaproveita a lista até um item mudar (traço ao vivo não invalida)', () => {
    const doc = new BoardDoc();
    doc.add(stroke('1'));
    const first = doc.items;
    expect(doc.items).toBe(first);
    doc.liveStroke('z', 'b', '#fff', 4, [0, 0, 1, 1]);
    expect(doc.items).toBe(first);
    doc.update('1', { x: 5 });
    expect(doc.items).not.toBe(first);
    expect(doc.items[0].tf.x).toBe(5);
  });
});

describe('traços em andamento presos', () => {
  it('um del com o id do traço em andamento o tira da tela (traço cancelado no meio)', () => {
    const doc = new BoardDoc();
    doc.applyRemote({ t: 'live', id: 'x', by: 'b', color: '#fff', size: 4, pts: [0, 0, 1, 1], reset: true });
    doc.applyRemote({ t: 'del', ids: ['x'], by: 'b' });
    expect(doc.live.size).toBe(0);
  });
  it('descarta traços parados há muito tempo e os de quem saiu', () => {
    const doc = new BoardDoc();
    doc.applyRemote({ t: 'live', id: 'old', by: 'a', color: '#fff', size: 4, pts: [0, 0, 1, 1], reset: true });
    doc.applyRemote({ t: 'live', id: 'mine', by: 'b', color: '#fff', size: 4, pts: [0, 0, 1, 1], reset: true });
    doc.live.get('old')!.at -= 10_000;
    doc.pruneLive(8000);
    expect([...doc.live.keys()]).toEqual(['mine']);
    doc.pruneLive(Infinity, 'b');
    expect(doc.live.size).toBe(0);
  });
});

describe('editar texto já colocado', () => {
  it('troca texto e medidas do item de texto (e desfazer volta), sem mexer em traços', () => {
    const doc = new BoardDoc();
    doc.add({ id: 't', type: 'text', author: 'a', color: '#fff', size: 20, text: 'oi', w: 20, h: 25, tf: { x: 5, y: 5, r: 0, s: 1 } });
    doc.add(stroke('s'));
    doc.applyRemote({ t: 'upd', id: 't', by: 'a', patch: { text: 'olá mundo', w: 90, h: 25 } });
    expect(doc.get('t')).toMatchObject({ text: 'olá mundo', w: 90, tf: { x: 5, y: 5 } });
    doc.update('s', { text: 'x', w: 1 });
    expect(doc.get('s')).not.toHaveProperty('text');
    const history = new History();
    history.push({ kind: 'upd', changes: [{ id: 't', before: { text: 'oi', w: 20, h: 25 }, after: { text: 'olá mundo', w: 90, h: 25 } }] });
    applyHistory(doc, history.popUndo()!, 'undo', 'a');
    expect(doc.get('t')).toMatchObject({ text: 'oi', w: 20 });
  });
});
