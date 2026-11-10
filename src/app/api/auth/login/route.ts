import { NextResponse } from 'next/server';
import { getUserByUsername, getProfileById } from '@/lib/db';
import { validateUsername, PASSWORD_MAX_LENGTH } from '@/lib/auth/validation';
import { verifyPasswordAsync } from '@/lib/auth/password';
import { openSession } from '@/lib/auth/store';
import { setSessionCookie } from '@/lib/auth/cookie';
import { limitAuthRequest } from '@/lib/auth/rate-limit';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';

export async function POST(request: Request) {
  try {
    const { username, password } = await readJson(request, 8192);
    if (!validateUsername(username).valid || typeof username !== 'string' || typeof password !== 'string' || !password || password.length > PASSWORD_MAX_LENGTH) throw new RequestError('Informe o usuário e a senha.');
    await limitAuthRequest(request, 'login', username);
    const account = await getUserByUsername(username);
    const valid = await verifyPasswordAsync(password, account?.password_hash);
    if (!account || !valid) throw new RequestError('Usuário ou senha incorretos.', 401);
    const profile = await getProfileById(account.id);
    if (!profile) throw new Error('Perfil indisponível.');
    const user = { id: account.id, username: account.username, display_name: profile.display_name, avatar_url: profile.avatar_url };
    return setSessionCookie(NextResponse.json({ success: true, user }), await openSession(user, account.password_hash));
  } catch (error) { return requestErrorResponse(error, 'Não foi possível entrar agora. Tente novamente.'); }
}
