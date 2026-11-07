import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanName, createBoard, deleteBoard, getBoard, joinBoard, leaveBoard, listBoards, moderateBoard, MEMBER_TTL_MS, NEW_ROOM_GRACE_MS } from '../service';
import { MAX_PEOPLE } from '../types';

const person = (n: number) => ({ id: `user-${n}`, name: `Pessoa ${n}`, avatar: null });

beforeEach(() => { (globalThis as { __nihongoBoards?: unknown }).__nihongoBoards = undefined; vi.useRealTimers(); });

describe('salas de quadros (em memória)', () => {
  it('valida o nome', () => {
    expect(cleanName('  Hiragana   livre ')).toBe('Hiragana livre');
    expect(cleanName('')).toBeNull();
    expect(cleanName('x'.repeat(41))).toBeNull();
    expect(cleanName(12)).toBeNull();
  });

  it('cria, lista (recém-criada aparece) e mostra quem está presente', async () => {
    const id = await createBoard(person(1), 'Kanji N5');
    expect(await listBoards()).toMatchObject([{ id, name: 'Kanji N5', count: 0, owner: { id: 'user-1' } }]);
    await joinBoard(id, person(1)); await joinBoard(id, person(2));
    const [room] = await listBoards();
    expect(room.count).toBe(2);
    expect(room.members.map((m) => m.id).sort()).toEqual(['user-1', 'user-2']);
    await leaveBoard(id, 'user-2');
    expect((await listBoards())[0].count).toBe(1);
  });

  it('sala vazia some da lista depois da carência, mas volta se alguém entrar', async () => {
    vi.useFakeTimers();
    const id = await createBoard(person(1), 'Vazia');
    vi.advanceTimersByTime(NEW_ROOM_GRACE_MS + 1000);
    expect(await listBoards()).toHaveLength(0);
    expect(await joinBoard(id, person(2))).toEqual({ ok: true });
    expect(await listBoards()).toHaveLength(1);
    vi.advanceTimersByTime(MEMBER_TTL_MS + 1000);        // parou de enviar sinal: deixa de contar como presente
    expect(await listBoards()).toHaveLength(0);
  });

  it('limita a sala a 10 pessoas, mas quem já está dentro continua entrando', async () => {
    const id = await createBoard(person(0), 'Cheia');
    for (let n = 0; n < MAX_PEOPLE; n++) expect(await joinBoard(id, person(n))).toEqual({ ok: true });
    expect(await joinBoard(id, person(99))).toEqual({ ok: false, reason: 'full' });
    expect(await joinBoard(id, person(3))).toEqual({ ok: true });
    expect((await listBoards())[0].full).toBe(true);
  });

  it('só o dono silencia, libera e expulsa; expulso não volta; o dono não é alvo', async () => {
    const id = await createBoard(person(1), 'Aula');
    await joinBoard(id, person(2));
    expect(await moderateBoard(id, 'user-2', 'mute', 'user-3')).toBe(false);          // não é o dono
    expect(await moderateBoard(id, 'user-1', 'mute', 'user-1')).toBe(false);          // o dono não pode ser alvo
    expect(await moderateBoard(id, 'user-1', 'mute', 'user-2')).toBe(true);
    expect((await getBoard(id))?.muted).toEqual(['user-2']);
    expect(await moderateBoard(id, 'user-1', 'unmute', 'user-2')).toBe(true);
    expect((await getBoard(id))?.muted).toEqual([]);
    expect(await moderateBoard(id, 'user-1', 'kick', 'user-2')).toBe(true);
    expect(await joinBoard(id, person(2))).toEqual({ ok: false, reason: 'banned' });
    expect((await getBoard(id))?.banned).toEqual(['user-2']);
  });

  it('encerrar é só do dono; sala inexistente é recusada', async () => {
    const id = await createBoard(person(1), 'Fim');
    expect(await deleteBoard(id, 'user-2')).toBe(false);
    expect(await deleteBoard(id, 'user-1')).toBe(true);
    expect(await getBoard(id)).toBeNull();
    expect(await joinBoard(id, person(1))).toEqual({ ok: false, reason: 'missing' });
  });
});
