import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { revokeSessions } from '@/lib/auth/store';
import { setSessionCookie } from '@/lib/auth/cookie';
import { assertSameOrigin, RequestError, requestErrorResponse } from '@/lib/http/request';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Não autorizado.', 401);
    await revokeSessions(user.id);
    return setSessionCookie(NextResponse.json({ success: true }), '');
  } catch (error) { return requestErrorResponse(error, 'Não foi possível encerrar as sessões. Tente novamente.'); }
}
