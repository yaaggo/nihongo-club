import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { getCurrentUser } from '@/lib/auth/get-user';
import { clearPresence } from '@/lib/profile/service';

export async function POST() {
  try { const user = await getCurrentUser(); if (user) await clearPresence(user.id); } catch { /* Signing out must remain available if presence is unavailable. */ }
  const response = NextResponse.json({ success: true });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return response;
}
