import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { validatePassword, PASSWORD_MAX_LENGTH } from '@/lib/auth/validation';
import { hashPasswordAsync, verifyPasswordAsync } from '@/lib/auth/password';
import { getUserById, updateUserPassword } from '@/lib/db';
import { openSession } from '@/lib/auth/store';
import { setSessionCookie } from '@/lib/auth/cookie';
import { takeRateLimit } from '@/lib/auth/rate-limit';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    const body = await readJson(request, 8192);
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Não autorizado.', 401);
    const { currentPassword, newPassword, confirmPassword } = body;
    if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > PASSWORD_MAX_LENGTH || typeof newPassword !== 'string' || typeof confirmPassword !== 'string') throw new RequestError('Preencha a senha atual, a nova senha e a confirmação.');
    const result = validatePassword(newPassword, confirmPassword);
    if (!result.valid) throw new RequestError(result.error!);
    if (newPassword === currentPassword) throw new RequestError('A nova senha precisa ser diferente da atual.');
    await takeRateLimit('password', user.id, 5, 600);
    const account = await getUserById(user.id);
    if (!account) throw new RequestError('Conta não encontrada.', 404);
    if (!(await verifyPasswordAsync(currentPassword, account.password_hash))) throw new RequestError('A senha atual está incorreta.', 403);
    const hash = await hashPasswordAsync(newPassword);
    if (!(await updateUserPassword(user.id, hash, account.password_hash))) throw new RequestError('A senha foi alterada em outra sessão. Entre novamente.', 409);
    return setSessionCookie(NextResponse.json({ success: true }), await openSession(user, hash));
  } catch (error) { return requestErrorResponse(error, 'Não foi possível trocar a senha agora. Tente novamente.'); }
}
