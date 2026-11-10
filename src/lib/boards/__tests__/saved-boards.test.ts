import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BoardContentError, BoardLimitError, createBoard, deleteBoard, getBoard, IDLE_DELETE_MS, joinBoard, listBoards, listSavedBoards,
  loadBoardContent, MAX_SAVED_BOARDS, moderateBoard, packContent, saveBoardContent,
  listBoardRevisions,restoreBoardRevision,
} from '../service';

const person = (n: number) => ({ id: `user-${n}`, name: `Pessoa ${n}`, avatar: null });
const stroke = (id: string) => ({ id, type: 'stroke', author: 'user-1', color: '#fff', size: 4, pts: [0, 0, 10.5, 3.2], tf: { x: 0, y: 0, r: 0, s: 1 } });
const body = (items: unknown[]) => gzipSync(JSON.stringify(items));

beforeEach(() => { (globalThis as { __nihongoBoards?: unknown }).__nihongoBoards = undefined; vi.useRealTimers(); });

describe('quadros salvos (em memória)', () => {
  it('restaura uma versão anterior criando um novo salvamento e só permite ao dono',async()=>{
    const id=await createBoard(person(1),'Histórico','saved');
    await saveBoardContent(id,'user-1',body([stroke('first')]),true);
    const first=(await listBoardRevisions(id,'user-1')).revisions[0];
    await saveBoardContent(id,'user-1',body([stroke('second')]),true);
    await expect(restoreBoardRevision(id,'user-2',first.id,2)).rejects.toMatchObject({reason:'forbidden'});
    const restored=await restoreBoardRevision(id,'user-1',first.id,2);
    expect(restored.version).toBe(3);
    expect(JSON.parse(await loadBoardContent(id,'user-1'))[0].id).toBe('first');
    expect((await listBoardRevisions(id,'user-1')).revisions.map(r=>r.version)).toEqual([3,2,1]);
  });
  it('recusa uma versão atrasada e recupera o mesmo salvamento depois de resposta perdida',async()=>{
    const id=await createBoard(person(1),'Versionado','saved');
    const revisionId='00000000-0000-4000-8000-000000000001';
    const options={expectedVersion:0,revisionId};
    const first=await saveBoardContent(id,'user-1',body([stroke('v1')]),true,options);
    expect(first.version).toBe(1);
    expect(await saveBoardContent(id,'user-1',body([stroke('v1')]),true,options)).toEqual(first);
    await expect(saveBoardContent(id,'user-1',body([stroke('stale')]),true,{expectedVersion:0})).rejects.toMatchObject({reason:'conflict'});
    expect(JSON.parse(await loadBoardContent(id,'user-1'))[0].id).toBe('v1');
  });
  it('até 4 por pessoa; públicos não contam', async () => {
    for (let i = 0; i < MAX_SAVED_BOARDS; i++) await createBoard(person(1), `Salvo ${i}`, 'saved');
    await expect(createBoard(person(1), 'Mais um', 'saved')).rejects.toBeInstanceOf(BoardLimitError);
    await expect(createBoard(person(1), 'Público', 'public')).resolves.toBeTruthy();
    await expect(createBoard(person(2), 'De outra pessoa', 'saved')).resolves.toBeTruthy();
    expect(await listSavedBoards('user-1')).toHaveLength(MAX_SAVED_BOARDS);
  });

  it('não aparece em Quadros ativos e não é apagado por inatividade (o público é)', async () => {
    vi.useFakeTimers();
    const saved = await createBoard(person(1), 'Meu', 'saved');
    const pub = await createBoard(person(1), 'Aberto');
    expect((await listBoards()).map((b) => b.id)).toEqual([pub]);
    vi.advanceTimersByTime(IDLE_DELETE_MS + 60_000);
    await listBoards();
    expect(await getBoard(pub)).toBeNull();
    expect(await getBoard(saved)).toMatchObject({ kind: 'saved' });
  });

  it('salva e carrega o conteúdo (comprimido ou não); vazio enquanto não salvo', async () => {
    const id = await createBoard(person(1), 'Aula', 'saved');
    expect(await loadBoardContent(id, 'user-2')).toBe('[]');
    const result = await saveBoardContent(id, 'user-1', body([stroke('a'), stroke('b')]), true);
    expect(result.bytes).toBeGreaterThan(0);
    expect(JSON.parse(await loadBoardContent(id, 'user-2')).map((i: { id: string }) => i.id)).toEqual(['a', 'b']);
    await saveBoardContent(id, 'user-1', Buffer.from(JSON.stringify([stroke('c')])), false);
    expect(JSON.parse(await loadBoardContent(id, 'user-1'))).toHaveLength(1);
    const [listed] = await listSavedBoards('user-1');
    expect(listed.savedAt).toBeTruthy();
    expect(listed.bytes).toBeGreaterThan(0);
  });

  it('salva: o dono sempre; outra pessoa só se está na sala e não está silenciada; expulso nem abre', async () => {
    const id = await createBoard(person(1), 'Turma', 'saved');
    await expect(saveBoardContent(id, 'user-2', body([]), true)).rejects.toMatchObject({ reason: 'forbidden' });
    await joinBoard(id, person(2));
    await expect(saveBoardContent(id, 'user-2', body([stroke('x')]), true)).resolves.toBeTruthy();
    await moderateBoard(id, 'user-1', 'mute', 'user-2');
    await expect(saveBoardContent(id, 'user-2', body([]), true)).rejects.toMatchObject({ reason: 'forbidden' });
    await moderateBoard(id, 'user-1', 'kick', 'user-2');
    await expect(loadBoardContent(id, 'user-2')).rejects.toMatchObject({ reason: 'forbidden' });
  });

  it('quadro público não tem conteúdo salvo', async () => {
    const id = await createBoard(person(1), 'Aberto');
    await expect(saveBoardContent(id, 'user-1', body([]), true)).rejects.toMatchObject({ reason: 'missing' });
    await expect(loadBoardContent(id, 'user-1')).rejects.toMatchObject({ reason: 'missing' });
  });

  it('recusa o que não é quadro, imagens de fora e arquivo que descomprime em algo gigante', () => {
    expect(() => packContent(body([{ nope: 1 }]), true)).toThrow(BoardContentError);
    expect(() => packContent(Buffer.from('{"a":1}'), false)).toThrow(BoardContentError);
    expect(() => packContent(body([{ ...stroke('i'), type: 'image', src: 'https://x/y.png' }]), true)).toThrow(BoardContentError);
    expect(() => packContent(Buffer.from('não é gzip'), true)).toThrow(BoardContentError);
    const bomb = gzipSync(Buffer.alloc(40 * 1024 * 1024, 32));   // 40 MB de espaços em poucos KB
    expect(() => packContent(bomb, true)).toThrow(BoardContentError);
  });

  it('excluir é só do dono', async () => {
    const id = await createBoard(person(1), 'Fim', 'saved');
    expect(await deleteBoard(id, 'user-2')).toBe(false);
    expect(await deleteBoard(id, 'user-1')).toBe(true);
    expect(await listSavedBoards('user-1')).toEqual([]);
  });
});
