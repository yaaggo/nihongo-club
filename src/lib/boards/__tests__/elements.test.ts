import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BOARD_ELEMENTS, elementIndex, freeElement, withElement } from '../elements';
import { createBoard, deleteBoard, listSavedBoards } from '../service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(() => { (globalThis as { __nihongoBoards?: unknown }).__nihongoBoards = undefined; });

describe('elementos dos quadros salvos', () => {
  it('são 4 (火 水 風 地), cada um com sua cor', () => {
    expect(BOARD_ELEMENTS.map((e) => e.kanji)).toEqual(['火', '水', '風', '地']);
    expect(new Set(BOARD_ELEMENTS.map((e) => e.color)).size).toBe(4);
  });
  it('o elemento vai no id, que continua um UUID válido', () => {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 20; k++) {
      const id = withElement(randomUUID(), i);
      expect(id).toMatch(UUID);
      expect(elementIndex(id)).toBe(i);
    }
  });
  it('o novo quadro pega o primeiro elemento livre', () => {
    expect(freeElement([])).toBe(0);
    expect(freeElement([withElement(randomUUID(), 0), withElement(randomUUID(), 2)])).toBe(1);
  });
  it('excluir libera o elemento para o próximo quadro, sem mexer nos outros', async () => {
    const owner = { id: 'u1', name: 'Eu', avatar: null };
    const ids = [];
    for (let i = 0; i < 4; i++) ids.push(await createBoard(owner, `Q${i}`, 'saved'));
    expect(ids.map(elementIndex)).toEqual([0, 1, 2, 3]);
    await deleteBoard(ids[1], 'u1');
    const next = await createBoard(owner, 'Novo', 'saved');
    expect(elementIndex(next)).toBe(1);
    expect((await listSavedBoards('u1')).map((b) => elementIndex(b.id)).sort()).toEqual([0, 1, 2, 3]);
  });
});
