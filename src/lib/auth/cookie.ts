import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE } from './session';

export function setSessionCookie(response: NextResponse, token: string): NextResponse {
  response.headers.set('Cache-Control', 'no-store');
  response.cookies.set({ name: SESSION_COOKIE_NAME, value: token, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: token ? SESSION_MAX_AGE : 0 });
  return response;
}
