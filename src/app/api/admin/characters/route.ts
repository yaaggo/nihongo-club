import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { createCharacter, updateCharacter, deleteCharacter } from '@/lib/content/repository';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.module_id || !body.japanese_character || !body.romaji) {
      return NextResponse.json({ error: 'Módulo, caractere japonês e romaji são obrigatórios' }, { status: 400 });
    }

    const newChar = await createCharacter({
      module_id: body.module_id,
      japanese_character: body.japanese_character,
      romaji: body.romaji,
      pronunciation: body.pronunciation || '',
      mnemonic: body.mnemonic || '',
      stroke_count: Number(body.stroke_count) || 1,
      order_index: Number(body.order_index) || 1,
    });

    return NextResponse.json({ success: true, data: newChar });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao criar caractere';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: 'ID do caractere obrigatório' }, { status: 400 });
    }

    const updated = await updateCharacter(body.id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Caractere não encontrado' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar caractere';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID do caractere obrigatório' }, { status: 400 });
    }

    const deleted = await deleteCharacter(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Caractere não encontrado' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao excluir caractere';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
