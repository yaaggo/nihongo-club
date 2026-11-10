import { randomUUID } from 'node:crypto';
import { supabase } from '@/lib/db/client';
import { getUserById } from '@/lib/db';
import type { SessionUser } from '@/types';
import { createSessionToken, readSessionToken } from './session';
import { RequestError } from '@/lib/http/request';

const memory = globalThis as typeof globalThis & { __nihongoAuthSessions?: Map<string, { userId: string; expires: number }> };
const sessions = () => memory.__nihongoAuthSessions ??= new Map();

/** The account lock in SQL serializes session creation against password changes. */
export async function openSession(user: SessionUser, expectedHash: string): Promise<string> {
  const id = randomUUID(), token = createSessionToken(user, id), claims = readSessionToken(token)!;
  if (supabase) {
    const { data, error } = await supabase.rpc('open_auth_session', { p_id: id, p_user_id: user.id, p_expected_hash: expectedHash, p_expires_at: new Date(claims.exp * 1000).toISOString() });
    if (error) throw new Error('Não foi possível abrir sua sessão.');
    if (!data) throw new RequestError('A senha foi alterada. Entre novamente.', 401);
  } else {
    if ((await getUserById(user.id))?.password_hash !== expectedHash) throw new RequestError('A senha foi alterada. Entre novamente.', 401);
    for (const [key, value] of sessions()) if (value.expires <= Date.now()) sessions().delete(key);
    sessions().set(id, { userId: user.id, expires: claims.exp * 1000 });
  }
  return token;
}

export async function sessionIsActive(id: string, userId: string): Promise<boolean> {
  if (!supabase) {
    const session = sessions().get(id);
    return !!session && session.userId === userId && session.expires > Date.now();
  }
  const { data, error } = await supabase.from('auth_sessions').select('id').eq('id', id).eq('user_id', userId).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (error) throw new Error('Não foi possível verificar sua sessão.');
  return !!data;
}

export async function revokeSessions(userId: string, sessionId?: string): Promise<void> {
  if (supabase) {
    let query = supabase.from('auth_sessions').delete().eq('user_id', userId);
    if (sessionId) query = query.eq('id', sessionId);
    const { error } = await query;
    if (error) throw new Error('Não foi possível encerrar a sessão.');
  } else for (const [id, session] of sessions()) if (session.userId === userId && (!sessionId || id === sessionId)) sessions().delete(id);
}
