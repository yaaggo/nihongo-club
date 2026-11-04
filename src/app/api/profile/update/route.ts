import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { updateProfile } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const body = await request.json();
    const { displayName } = body;

    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2) {
      return NextResponse.json(
        { error: 'O nome de exibição deve ter pelo menos 2 caracteres.' },
        { status: 400 }
      );
    }

    const updated = await updateProfile(user.id, {
      display_name: displayName.trim().slice(0, 50),
    });

    return NextResponse.json({
      success: true,
      profile: updated,
    });
  } catch (error: unknown) {
    console.error('Update profile error:', error);
    return NextResponse.json(
      { error: 'Erro ao atualizar perfil.' },
      { status: 500 }
    );
  }
}
