import { NextResponse } from 'next/server';
import { createUser, UsernameTakenError } from '@/lib/db';
import { validateUsername, validatePassword, validateDisplayName } from '@/lib/auth/validation';
import { hashPasswordAsync } from '@/lib/auth/password';
import { openSession } from '@/lib/auth/store';
import { setSessionCookie } from '@/lib/auth/cookie';
import { limitAuthRequest } from '@/lib/auth/rate-limit';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';

export async function POST(request: Request) {
  try {
    const { username, password, confirmPassword, displayName } = await readJson(request, 8192);
    const usernameResult = validateUsername(username), passwordResult = validatePassword(password, confirmPassword);
    if (!usernameResult.valid || typeof username !== 'string') throw new RequestError(usernameResult.error!);
    if (['admin', 'adm'].includes(username.trim().toLowerCase())) throw new RequestError('Nome de usuário reservado.');
    if (!passwordResult.valid || typeof password !== 'string' || typeof confirmPassword !== 'string') throw new RequestError(passwordResult.error || 'Confirme a senha.');
    const name = displayName === undefined ? username : displayName;
    const nameResult = validateDisplayName(name);
    if (!nameResult.valid || typeof name !== 'string') throw new RequestError(nameResult.error!);
    await limitAuthRequest(request, 'register', username);
    const hash = await hashPasswordAsync(password);
    const profile = await createUser(username, hash, name);
    const user = { id: profile.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url };
    return setSessionCookie(NextResponse.json({ success: true, user }), await openSession(user, hash));
  } catch (error) {
    if (error instanceof UsernameTakenError) return NextResponse.json({ error: error.message }, { status: 409 });
    return requestErrorResponse(error, 'Não foi possível criar sua conta agora. Tente novamente.');
  }
}
