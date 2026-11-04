import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { validateAvatarFile, uploadAvatar } from '@/lib/storage';
import { updateProfile } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'Nenhum arquivo de imagem foi enviado.' },
        { status: 400 }
      );
    }

    const validation = validateAvatarFile({
      type: file.type,
      size: file.size,
    });

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const avatarUrl = await uploadAvatar(user.id, buffer, file.type, file.name);
    await updateProfile(user.id, { avatar_url: avatarUrl });

    return NextResponse.json({
      success: true,
      avatarUrl,
    });
  } catch (error: unknown) {
    console.error('Avatar upload error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : '') || 'Erro ao fazer upload da imagem.' },
      { status: 500 }
    );
  }
}
