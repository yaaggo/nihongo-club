import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, readSessionToken } from '@/lib/auth/session';
import { setSessionCookie } from '@/lib/auth/cookie';
import { revokeSessions } from '@/lib/auth/store';
import { clearPresence } from '@/lib/profile/service';
import { assertSameOrigin, requestErrorResponse } from '@/lib/http/request';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const claims = readSessionToken((await cookies()).get(SESSION_COOKIE_NAME)?.value);
    if (claims) {
      await revokeSessions(claims.user.id, claims.sid);
      try { await clearPresence(claims.user.id); } catch { /* Presence does not control authentication. */ }
    }
    return setSessionCookie(NextResponse.json({ success: true }), '');
  } catch (error) { return requestErrorResponse(error, 'Não foi possível encerrar sua sessão. Tente novamente.'); }
}
