import { createHmac } from 'node:crypto';
import { supabase } from '@/lib/db/client';
import { getBoard, joinBoard, MEMBER_TTL_MS } from './service';
import type { BoardUser } from './types';
import { RequestError } from '@/lib/http/request';

export function signBoardToken(userId:string,sessionId:string,boardId:string,epoch:number):string{
  const secret=process.env.SUPABASE_JWT_SECRET;
  if(!secret||secret.length<32)throw new RequestError('O tempo real está temporariamente indisponível.',503);
  const now=Math.floor(Date.now()/1000);
  const header=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
  const payload=Buffer.from(JSON.stringify({sub:userId,role:'authenticated',aud:'authenticated',iss:`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1`,iat:now,exp:now+60,board_id:boardId,board_epoch:epoch,session_id:sessionId})).toString('base64url');
  const content=`${header}.${payload}`;
  return `${content}.${createHmac('sha256',secret).update(content).digest('base64url')}`;
}

export interface BoardConnection { token:string;userId:string;ownerId:string;epoch:number;muted:string[];members:BoardUser[] }
export async function boardConnection(user:BoardUser,sessionId:string,boardId:string):Promise<BoardConnection>{
  if(!supabase)throw new RequestError('O tempo real está indisponível.',503);
  const joined=await joinBoard(boardId,user);
  if(!joined.ok)throw new RequestError(joined.reason==='banned'?'Você foi removido deste quadro.':'Não foi possível entrar neste quadro.',joined.reason==='banned'?403:409);
  const board=await getBoard(boardId);if(!board)throw new RequestError('Quadro não encontrado.',404);
  const {data,error}=await supabase.from('board_members').select('user_id').eq('board_id',boardId).gt('last_seen_at',new Date(Date.now()-MEMBER_TTL_MS).toISOString());
  if(error)throw new Error('Não foi possível carregar a sala.');
  const ids=[...new Set([user.id,...(data??[]).map(row=>row.user_id as string)])];
  const profiles=await supabase.from('profiles').select('id,display_name,username,avatar_url').in('id',ids);
  if(profiles.error)throw new Error('Não foi possível carregar as pessoas.');
  const members=(profiles.data??[]).filter(row=>!board.banned.includes(row.id as string)).map(row=>({id:row.id as string,name:(row.display_name||row.username) as string,avatar:row.avatar_url as string|null}));
  return{token:signBoardToken(user.id,sessionId,boardId,board.accessVersion),userId:user.id,ownerId:board.owner.id,epoch:board.accessVersion,muted:board.muted,members};
}
