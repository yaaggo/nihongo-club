import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { saveUserCharacterMnemonic } from '@/lib/db';
import { getContent } from '@/lib/content/repository';

export async function PUT(
  request: Request,
  context: { params: Promise<{ characterId: string }> }
) {
  try {
    const user = await getCurrentUser();
  const { CHARACTERS } = await getContent();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { characterId } = await context.params;
    const characterExists = CHARACTERS.some((c) => c.id === characterId);
    if (!characterExists) {
      return NextResponse.json({ error: 'Caractere não encontrado.' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const mnemonic = typeof body.mnemonic === 'string' ? body.mnemonic : '';

    await saveUserCharacterMnemonic(user.id, characterId, mnemonic);

    return NextResponse.json({
      success: true,
      mnemonic: mnemonic.trim(),
    });
  } catch (error: unknown) {
    console.error('Update character mnemonic error:', error);
    return NextResponse.json(
      { error: 'Erro ao salvar mnemônica.' },
      { status: 500 }
    );
  }
}
