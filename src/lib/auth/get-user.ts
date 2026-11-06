import { cache } from 'react';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE_NAME } from './session';
import { SessionUser } from '@/types';
import { getProfileById } from '@/lib/db';

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Keep Next.js request-time rendering signals outside the authentication fallback.
  const cookieStore = await cookies();
  try {
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) return null;

    const session = verifySessionToken(sessionCookie);
    if (!session) return null;

    // Fetch latest profile to ensure up-to-date display_name and avatar_url
    const profile = await getProfileById(session.id);
    if (!profile) return null;

    return {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      role: profile.role ?? 'student',
    };
  } catch {
    return null;
  }
});
