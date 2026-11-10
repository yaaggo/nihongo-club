import { cache } from 'react';
import { cookies } from 'next/headers';
import { readSessionToken, SESSION_COOKIE_NAME } from './session';
import { sessionIsActive } from './store';
import { SessionUser } from '@/types';
import { getProfileById } from '@/lib/db';
import {RequestError} from '@/lib/http/request';

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Keep Next.js request-time rendering signals outside the authentication fallback.
  const cookieStore = await cookies();
  try {
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) return null;

    const session = readSessionToken(sessionCookie);
    if (!session) return null;

    // Fetch latest profile to ensure up-to-date display_name and avatar_url
    const [profile, active] = await Promise.all([getProfileById(session.user.id), sessionIsActive(session.sid, session.user.id)]);
    if (!profile || !active) return null;

    return {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      role: profile.role ?? 'student',
    };
  } catch {
    throw new RequestError('Não foi possível verificar sua sessão. Tente novamente em instantes.',503);
  }
});
