import { NextResponse } from 'next/server';
import {
  validateUsername,
  validatePassword,
  hashPassword,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
} from '@/lib/auth/session';
import { getUserByUsername, createUser } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password, confirmPassword, displayName } = body;

    const usernameVal = validateUsername(username);
    if (!usernameVal.valid) {
      return NextResponse.json({ error: usernameVal.error }, { status: 400 });
    }

    const name = username.trim().toLowerCase();
    if (name === 'admin' || name === 'adm') {
      return NextResponse.json({ error: 'Nome de usuário reservado.' }, { status: 400 });
    }

    const passwordVal = validatePassword(password, confirmPassword);
    if (!passwordVal.valid) {
      return NextResponse.json({ error: passwordVal.error }, { status: 400 });
    }

    // Check if username already exists
    const existing = await getUserByUsername(username);
    if (existing) {
      return NextResponse.json(
        { error: 'Este nome de usuário já está em uso.' },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const profile = await createUser(username, passwordHash, displayName || username);

    const sessionUser = {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
    };

    const token = createSessionToken(sessionUser);

    const response = NextResponse.json({
      success: true,
      user: sessionUser,
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    return response;
  } catch (error: unknown) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Ocorreu um erro interno durante o cadastro.' },
      { status: 500 }
    );
  }
}
