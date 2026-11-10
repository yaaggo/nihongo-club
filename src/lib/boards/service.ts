import { randomUUID, createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { supabase } from '@/lib/db/client';
import { MAX_PEOPLE, type BoardKind, type BoardUser } from './types';
import { freeElement, withElement } from './elements';
import {isBoardItem} from './messages';

/** Quanto tempo sem sinal até a pessoa deixar de contar como "presente". */
export const MEMBER_TTL_MS = 45_000;
/** Sala recém-criada aparece na lista mesmo antes do primeiro sinal de presença. */
export const NEW_ROOM_GRACE_MS = 90_000;
/** Sala sem ninguém por tanto tempo é apagada. */
export const IDLE_DELETE_MS = 30 * 60_000;
export const MAX_NAME = 40;
/** Quadros salvos por pessoa (o banco também garante, ver a migration `saved_boards`). */
export const MAX_SAVED_BOARDS = 4;
/** Conteúdo salvo, já comprimido (combina com o limite do bucket e fica abaixo do limite de corpo da Vercel). */
export const MAX_SAVED_BYTES = 4 * 1024 * 1024;
/** Conteúdo descomprimido aceito (o giz arredondado comprime ~3×; imagens quase nada). */
export const MAX_CONTENT_CHARS = 12 * 1024 * 1024;
export const MAX_SAVED_ITEMS = 6000;
const BUCKET = 'board-content';
const contentKey = (id: string) => `${id}.json.gz`;

export interface BoardSummary {
  id: string; name: string; createdAt: string;
  owner: BoardUser; members: BoardUser[]; count: number; full: boolean;
}
/** Um dos "Meus quadros": salvo, só entra quem tem o link. */
export interface SavedBoardSummary { id: string; name: string; createdAt: string; savedAt: string | null; bytes: number; members: BoardUser[]; count: number }
export interface BoardDetails { id: string; name: string; owner: BoardUser; banned: string[]; muted: string[]; kind: BoardKind; accessVersion:number; contentVersion:number; contentKey:string|null }
export type JoinResult = { ok: true } | { ok: false; reason: 'missing' | 'banned' | 'full' };
export class BoardLimitError extends Error { constructor() { super(`Você já tem ${MAX_SAVED_BOARDS} quadros salvos. Exclua um para criar outro.`); } }

interface MemoryBoard {
  id: string; name: string; owner: BoardUser; banned: string[]; muted: string[]; createdAt: number; lastActiveAt: number;
  members: Map<string, { user: BoardUser; seen: number }>; kind: BoardKind; content?: Buffer; savedAt?: number; accessVersion?:number; contentVersion?:number; revisions?:{id:string;version:number;writer:string;digest:string;content:Buffer;savedAt:number}[];
}
const memory = globalThis as typeof globalThis & { __nihongoBoards?: Map<string, MemoryBoard> };
const rooms = ():Map<string,MemoryBoard> => (memory.__nihongoBoards ??= new Map<string,MemoryBoard>());

export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= MAX_NAME ? name : null;
}

type ProfileRow = { id: string; display_name: string | null; username: string; avatar_url: string | null };
const toUser = (row: ProfileRow): BoardUser => ({ id: row.id, name: row.display_name || row.username, avatar: row.avatar_url });

async function profilesById(ids: string[]): Promise<Map<string, BoardUser>> {
  const out = new Map<string, BoardUser>();
  if (!ids.length || !supabase) return out;
  const { data, error } = await supabase.from('profiles').select('id, display_name, username, avatar_url').in('id', [...new Set(ids)]);
  if (error) throw new Error('Não foi possível carregar as pessoas.');
  for (const row of (data ?? []) as ProfileRow[]) out.set(row.id, toUser(row));
  return out;
}

/** Cria uma sala. `saved` conta no limite de quadros salvos da pessoa (lança `BoardLimitError`). */
export async function createBoard(owner: BoardUser, name: string, kind: BoardKind = 'public'): Promise<string> {
  if (!supabase) {
    const mine = [...rooms().values()].filter((r) => r.kind === 'saved' && r.owner.id === owner.id).map((r) => r.id);
    if (kind === 'saved' && mine.length >= MAX_SAVED_BOARDS) throw new BoardLimitError();
    const id = kind === 'saved' ? withElement(randomUUID(), freeElement(mine)) : randomUUID(), now = Date.now();
    rooms().set(id, { id, name, owner, banned: [], muted: [], createdAt: now, lastActiveAt: now, members: new Map(), kind });
    return id;
  }
  let id: string | undefined;
  if (kind === 'saved') {
    const { data: mine, error } = await supabase.from('boards').select('id').eq('owner_id', owner.id).eq('kind', 'saved');
    if (error) throw new Error('Não foi possível criar o quadro.');
    if ((mine ?? []).length >= MAX_SAVED_BOARDS) throw new BoardLimitError();
    // o elemento (火 水 風 地) vai no próprio id: o primeiro livre entre os quadros salvos da pessoa
    id = withElement(randomUUID(), freeElement((mine ?? []).map((b) => b.id as string)));
  }
  const { data, error } = await supabase.from('boards').insert({ ...(id ? { id } : {}), name, owner_id: owner.id, kind }).select('id').single();
  if (error?.message?.includes('saved_board_limit')) throw new BoardLimitError();
  if (error || !data) throw new Error('Não foi possível criar o quadro.');
  return data.id as string;
}

/** Os quadros salvos da pessoa, do mais novo para o mais antigo, com quem está dentro agora. */
export async function listSavedBoards(ownerId: string): Promise<SavedBoardSummary[]> {
  const now = Date.now();
  if (!supabase) {
    return [...rooms().values()].filter((r) => r.kind === 'saved' && r.owner.id === ownerId).sort((a, b) => b.createdAt - a.createdAt).map((r) => {
      const members = [...r.members.values()].filter((m) => now - m.seen < MEMBER_TTL_MS).map((m) => m.user);
      return { id: r.id, name: r.name, createdAt: new Date(r.createdAt).toISOString(), savedAt: r.savedAt ? new Date(r.savedAt).toISOString() : null, bytes: r.content?.length ?? 0, members, count: members.length };
    });
  }
  const { data: boards, error } = await supabase.from('boards').select('id, name, created_at, saved_at, content_bytes')
    .eq('owner_id', ownerId).eq('kind', 'saved').order('created_at', { ascending: false }).limit(MAX_SAVED_BOARDS * 2);
  if (error) throw new Error('Não foi possível listar seus quadros.');
  if (!boards?.length) return [];
  const { data: seen, error: membersError } = await supabase.from('board_members').select('board_id, user_id')
    .in('board_id', boards.map((b) => b.id as string)).gt('last_seen_at', new Date(now - MEMBER_TTL_MS).toISOString());
  if (membersError) throw new Error('Não foi possível listar seus quadros.');
  const people = await profilesById((seen ?? []).map((m) => m.user_id as string));
  return boards.map((board) => {
    const members = (seen ?? []).filter((m) => m.board_id === board.id).map((m) => people.get(m.user_id as string)).filter((u): u is BoardUser => !!u);
    return { id: board.id as string, name: board.name as string, createdAt: board.created_at as string, savedAt: (board.saved_at as string | null) ?? null, bytes: (board.content_bytes as number) ?? 0, members, count: members.length };
  });
}

/** Quadros com gente (ou recém-criados), do mais novo para o mais antigo. Apaga de passagem os abandonados. */
export async function listBoards(): Promise<BoardSummary[]> {
  const now = Date.now();
  const alive = (createdAt: number, members: BoardUser[]) => members.length > 0 || now - createdAt < NEW_ROOM_GRACE_MS;

  if (!supabase) {
    const out: BoardSummary[] = [];
    for (const [id, room] of rooms()) {
      if (room.kind !== 'public') continue;   // quadros salvos não aparecem na lista nem são apagados por inatividade
      if (now - room.lastActiveAt > IDLE_DELETE_MS) { rooms().delete(id); continue; }
      const members = [...room.members.values()].filter((m) => now - m.seen < MEMBER_TTL_MS).map((m) => m.user);
      if (alive(room.createdAt, members)) out.push({ id, name: room.name, createdAt: new Date(room.createdAt).toISOString(), owner: room.owner, members, count: members.length, full: members.length >= MAX_PEOPLE });
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Só as salas PÚBLICAS abandonadas são apagadas: os quadros salvos ficam até o dono excluir.
  await supabase.from('boards').delete().eq('kind', 'public').lt('last_active_at', new Date(now - IDLE_DELETE_MS).toISOString());
  const { data: boards, error } = await supabase.from('boards').select('id, name, owner_id, created_at').eq('kind', 'public').order('created_at', { ascending: false }).limit(60);
  if (error) throw new Error('Não foi possível listar os quadros.');
  if (!boards?.length) return [];
  const { data: seen, error: membersError } = await supabase.from('board_members').select('board_id, user_id')
    .in('board_id', boards.map((b) => b.id as string)).gt('last_seen_at', new Date(now - MEMBER_TTL_MS).toISOString());
  if (membersError) throw new Error('Não foi possível listar os quadros.');
  const people = await profilesById([...boards.map((b) => b.owner_id as string), ...(seen ?? []).map((m) => m.user_id as string)]);
  const out: BoardSummary[] = [];
  for (const board of boards) {
    const members = (seen ?? []).filter((m) => m.board_id === board.id).map((m) => people.get(m.user_id as string)).filter((u): u is BoardUser => !!u);
    const owner = people.get(board.owner_id as string);
    if (!owner || !alive(Date.parse(board.created_at as string), members)) continue;
    out.push({ id: board.id as string, name: board.name as string, createdAt: board.created_at as string, owner, members, count: members.length, full: members.length >= MAX_PEOPLE });
  }
  return out;
}

export async function getBoard(id: string): Promise<BoardDetails | null> {
  if (!supabase) {
    const room = rooms().get(id);
    return room ? { id, name: room.name, owner: room.owner, banned: [...room.banned], muted: [...room.muted], kind: room.kind,accessVersion:room.accessVersion??0,contentVersion:room.contentVersion??0,contentKey:null } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase.from('boards').select('id, name, owner_id, banned, muted, kind, access_version, content_version, content_key').eq('id', id).maybeSingle();
  if (error) throw new Error('Não foi possível abrir o quadro.');
  if (!data) return null;
  const owner = (await profilesById([data.owner_id as string])).get(data.owner_id as string);
  return owner ? { id, name: data.name as string, owner, banned: (data.banned ?? []) as string[], muted: (data.muted ?? []) as string[], kind: data.kind === 'saved' ? 'saved' : 'public',accessVersion:Number(data.access_version??0),contentVersion:Number(data.content_version??0),contentKey:data.content_key as string|null } : null;
}

/** Quem está na sala agora (sinal de presença recente). */
async function isPresent(id: string, userId: string): Promise<boolean> {
  const now = Date.now();
  if (!supabase) { const m = rooms().get(id)?.members.get(userId); return !!m && now - m.seen < MEMBER_TTL_MS; }
  const { data, error } = await supabase.from('board_members').select('user_id').eq('board_id', id).eq('user_id', userId)
    .gt('last_seen_at', new Date(now - MEMBER_TTL_MS).toISOString()).maybeSingle();
  if (error) throw new Error('Não foi possível verificar a presença.');
  return !!data;
}

export type ContentError = 'missing' | 'forbidden' | 'invalid' | 'too-large' | 'conflict';
export class BoardContentError extends Error { constructor(readonly reason: ContentError) { super(reason); } }

/**
 * Confere o conteúdo enviado (lista de itens do quadro). Não reconstrói cada item: só barra o que não é um quadro,
 * o que é grande demais e o excesso de imagens. Quem recebe o quadro só desenha os tipos conhecidos.
 */
export function validateContent(json: string): void {
  if (json.length > MAX_CONTENT_CHARS) throw new BoardContentError('too-large');
  let items: unknown;
  try { items = JSON.parse(json); } catch { throw new BoardContentError('invalid'); }
  if (!Array.isArray(items) || items.length > MAX_SAVED_ITEMS) throw new BoardContentError('invalid');
  let images = 0;
  for (const item of items as Record<string, unknown>[]) {
    if(!isBoardItem(item))throw new BoardContentError('invalid');
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || item.id.length > 80 || !['stroke', 'text', 'rect', 'image'].includes(item.type as string)) throw new BoardContentError('invalid');
    if (!item.tf || typeof item.tf !== 'object') throw new BoardContentError('invalid');
    if (item.type === 'image' && (++images > 8 || typeof item.src !== 'string' || !item.src.startsWith('data:image/'))) throw new BoardContentError('invalid');
  }
}

/** Abre o comprimido enviado pelo navegador (ou comprime o JSON puro), sem deixar um arquivo pequeno virar gigabytes. */
export function packContent(body: Buffer, gzipped: boolean): { gz: Buffer; json: string } {
  if (body.length > MAX_SAVED_BYTES) throw new BoardContentError('too-large');
  let json: string;
  try { json = gzipped ? gunzipSync(body, { maxOutputLength: MAX_CONTENT_CHARS }).toString('utf8') : body.toString('utf8'); }
  catch { throw new BoardContentError(gzipped ? 'too-large' : 'invalid'); }
  validateContent(json);
  const gz = gzipped ? body : gzipSync(json);
  if (gz.length > MAX_SAVED_BYTES) throw new BoardContentError('too-large');
  return { gz, json };
}

/**
 * Salva o conteúdo de um quadro salvo. Pode salvar: o dono, ou quem está na sala agora sem estar silenciado
 * (na sala, só UMA pessoa salva por vez: o dono, se estiver, senão quem tem o menor id entre os que podem desenhar).
 */
export async function saveBoardContent(id:string,userId:string,body:Buffer,gzipped:boolean,options:{expectedVersion?:number;revisionId?:string}={}):Promise<{bytes:number;savedAt:string;version:number}> {
  const board=await getBoard(id);
  if(!board||board.kind!=='saved')throw new BoardContentError('missing');
  const owner=board.owner.id===userId;
  if(board.banned.includes(userId)||(!owner&&(board.muted.includes(userId)||!(await isPresent(id,userId)))))throw new BoardContentError('forbidden');
  const {gz}=packContent(body,gzipped),digest=createHash('sha256').update(gz).digest('hex');
  const revisionId=options.revisionId??randomUUID(),expected=options.expectedVersion??board.contentVersion;
  if(!supabase){
    const room=rooms().get(id)!,old=room.revisions?.find(r=>r.id===revisionId);
    if(old){if(old.writer!==userId||old.digest!==digest)throw new BoardContentError('conflict');return{bytes:old.content.length,savedAt:new Date(old.savedAt).toISOString(),version:old.version};}
    if((room.contentVersion??0)!==expected)throw new BoardContentError('conflict');
    if(!owner){const eligible=[...room.members.values()].filter(m=>Date.now()-m.seen<MEMBER_TTL_MS&&!room.banned.includes(m.user.id)&&!room.muted.includes(m.user.id)).map(m=>m.user.id).sort((a,b)=>Number(b===room.owner.id)-Number(a===room.owner.id)||a.localeCompare(b));if(eligible[0]!==userId)throw new BoardContentError('forbidden');}
    const savedAt=Date.now(),version=(room.contentVersion??0)+1;
    room.content=gz;room.savedAt=savedAt;room.contentVersion=version;
    room.revisions=[...(room.revisions??[]),{id:revisionId,version,writer:userId,digest,content:gz,savedAt}].slice(-10);
    return{bytes:gz.length,savedAt:new Date(savedAt).toISOString(),version};
  }
  const key=id+'/revisions/'+revisionId+'.json.gz';
  const {error:uploadError}=await supabase.storage.from(BUCKET).upload(key,gz,{contentType:'application/gzip',upsert:false,cacheControl:'0'});
  if(uploadError){
    const {data,error}=await supabase.storage.from(BUCKET).download(key);
    if(error||!data)throw new Error('Não foi possível enviar a versão do quadro.');
    if(createHash('sha256').update(Buffer.from(await data.arrayBuffer())).digest('hex')!==digest)throw new BoardContentError('conflict');
  }
  const {data,error}=await supabase.rpc('commit_board_revision',{p_board_id:id,p_user_id:userId,p_expected_version:expected,p_revision_id:revisionId,p_storage_key:key,p_digest:digest,p_bytes:gz.length});
  if(error||!data)throw new Error('Não foi possível confirmar o salvamento. Reenvie para recuperar o resultado.');
  const result=data as{error?:ContentError;bytes:number;savedAt:string;version:number;prunedKeys?:string[]};
  if(result.error)throw new BoardContentError(result.error);
  if(result.prunedKeys?.length)await supabase.storage.from(BUCKET).remove(result.prunedKeys).catch(()=>undefined);
  return{bytes:result.bytes,savedAt:result.savedAt,version:result.version};
}

/** Conteúdo salvo (JSON da lista de itens; `[]` se ainda não foi salvo). Expulsos não abrem. */
export async function loadBoardSnapshot(id: string, userId: string): Promise<{json:string;version:number}> {
  const board = await getBoard(id);
  if (!board || board.kind !== 'saved') throw new BoardContentError('missing');
  if (board.banned.includes(userId)) throw new BoardContentError('forbidden');
  let gz: Buffer | null = null;
  if (!supabase) gz = rooms().get(id)?.content ?? null;
  else {
    const { data, error } = await supabase.storage.from(BUCKET).download(board.contentKey??contentKey(id));
    if (error) {
      // ainda não salvo: o arquivo não existe
      if(!board.contentKey&&board.contentVersion===0&&((error as { statusCode?: string | number }).statusCode === 404 || (error as { status?: number }).status === 404 || /not found|does not exist/i.test(error.message))) return {json:'[]',version:board.contentVersion};
      throw new Error('Não foi possível abrir o quadro salvo.');
    }
    gz = Buffer.from(await data.arrayBuffer());
  }
  return {json:gz ? gunzipSync(gz, { maxOutputLength: MAX_CONTENT_CHARS }).toString('utf8') : '[]',version:board.contentVersion};
}

export async function loadBoardContent(id:string,userId:string):Promise<string>{return(await loadBoardSnapshot(id,userId)).json;}

export interface BoardRevisionSummary{id:string;version:number;savedAt:string;bytes:number}
export async function listBoardRevisions(id:string,userId:string):Promise<{version:number;revisions:BoardRevisionSummary[]}>{
  const board=await getBoard(id);if(!board||board.kind!=='saved')throw new BoardContentError('missing');
  if(board.owner.id!==userId)throw new BoardContentError('forbidden');
  if(!supabase)return{version:board.contentVersion,revisions:[...(rooms().get(id)?.revisions??[])].reverse().map(r=>({id:r.id,version:r.version,savedAt:new Date(r.savedAt).toISOString(),bytes:r.content.length}))};
  const {data,error}=await supabase.from('board_revisions').select('id,version,created_at,bytes').eq('board_id',id).order('version',{ascending:false}).limit(10);
  if(error)throw new Error('Não foi possível carregar o histórico.');
  return{version:board.contentVersion,revisions:(data??[]).map(r=>({id:r.id as string,version:r.version as number,savedAt:r.created_at as string,bytes:r.bytes as number}))};
}
export async function restoreBoardRevision(id:string,userId:string,revisionId:string,expectedVersion:number){
  const board=await getBoard(id);if(!board||board.kind!=='saved')throw new BoardContentError('missing');
  if(board.owner.id!==userId)throw new BoardContentError('forbidden');
  let body:Buffer;
  if(!supabase){const revision=rooms().get(id)?.revisions?.find(r=>r.id===revisionId);if(!revision)throw new BoardContentError('missing');body=revision.content;}
  else{
    const row=await supabase.from('board_revisions').select('storage_key').eq('id',revisionId).eq('board_id',id).maybeSingle();
    if(row.error||!row.data)throw new BoardContentError('missing');
    const file=await supabase.storage.from(BUCKET).download(row.data.storage_key as string);if(file.error||!file.data)throw new Error('Não foi possível abrir a versão.');body=Buffer.from(await file.data.arrayBuffer());
  }
  return saveBoardContent(id,userId,body,true,{expectedVersion});
}

/** Entrar/renovar a presença. Recusa quem foi expulso e salas cheias (a lotação conta só quem tem sinal recente). */
export async function joinBoard(id: string, user: BoardUser): Promise<JoinResult> {
  const now = Date.now();
  if (!supabase) {
    const room = rooms().get(id);
    if (!room) return { ok: false, reason: 'missing' };
    if (room.banned.includes(user.id)) return { ok: false, reason: 'banned' };
    const active = [...room.members.entries()].filter(([, m]) => now - m.seen < MEMBER_TTL_MS);
    if (!active.some(([key]) => key === user.id) && active.length >= MAX_PEOPLE) return { ok: false, reason: 'full' };
    room.members.set(user.id, { user, seen: now }); room.lastActiveAt = now;
    return { ok: true };
  }
  const {data,error}=await supabase.rpc('join_board_room',{p_board_id:id,p_user_id:user.id});
  if(error)throw new Error('Não foi possível entrar no quadro.');
  return data==='ok'?{ok:true}:{ok:false,reason:data as 'missing'|'banned'|'full'};
}

export async function leaveBoard(id: string, userId: string): Promise<void> {
  if (!supabase) { rooms().get(id)?.members.delete(userId); return; }
  await supabase.from('board_members').delete().eq('board_id', id).eq('user_id', userId);
}

export type Moderation = 'mute' | 'unmute' | 'kick';
/** Só o dono modifica; o dono não pode ser alvo. Expulsar também silencia a presença na lista. */
export async function moderateBoard(id: string, ownerId: string, action: Moderation, targetId: string): Promise<boolean> {
  const board = await getBoard(id);
  if (!board || board.owner.id !== ownerId || targetId === ownerId) return false;
  const muted = new Set(board.muted), banned = new Set(board.banned);
  if (action === 'mute') muted.add(targetId);
  if (action === 'unmute') muted.delete(targetId);
  if (action === 'kick') banned.add(targetId);
  if (!supabase) {
    const room = rooms().get(id)!;
    room.muted = [...muted]; room.banned = [...banned]; room.accessVersion=(room.accessVersion??0)+1;
    if (action === 'kick') room.members.delete(targetId);
    return true;
  }
  const {data,error}=await supabase.rpc('moderate_board_room',{p_board_id:id,p_owner_id:ownerId,p_action:action,p_target_id:targetId});
  if(error)throw new Error('Não foi possível aplicar a ação.');
  if(!data)return false;
  return true;
}

export async function deleteBoard(id: string, ownerId: string): Promise<boolean> {
  const board = await getBoard(id);
  if (!board || board.owner.id !== ownerId) return false;
  if (!supabase) return rooms().delete(id);
  const revisions=board.kind==='saved'?await supabase.from('board_revisions').select('storage_key').eq('board_id',id):null;
  if(revisions?.error)throw new Error('Não foi possível consultar as versões do quadro.');
  const { error } = await supabase.from('boards').delete().eq('id', id);
  if (error) throw new Error('Não foi possível encerrar o quadro.');
  if (board.kind === 'saved') await supabase.storage.from(BUCKET).remove([...new Set([contentKey(id),...(revisions?.data??[]).map(row=>row.storage_key as string)])]).catch(() => undefined);
  return true;
}
