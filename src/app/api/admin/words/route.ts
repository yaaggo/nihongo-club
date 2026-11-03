import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { createWord, updateWord, deleteWord } from '@/lib/content/data';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.username !== 'admin') {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.module_id || !body.kana || !body.romaji || !body.meaning) {
      return NextResponse.json({ error: 'Módulo, kana, romaji e significado são obrigatórios' }, { status: 400 });
    }

    const newWord = createWord({
      module_id: body.module_id,
      kana: body.kana,
      romaji: body.romaji,
      meaning: body.meaning,
      aliases: Array.isArray(body.aliases) ? body.aliases : (body.aliases || '').split(',').map((s: string) => s.trim()).filter(Boolean),
    });

    return NextResponse.json({ success: true, data: newWord });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao criar palavra';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.username !== 'admin') {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: 'ID da palavra obrigatório' }, { status: 400 });
    }

    if (body.aliases && typeof body.aliases === 'string') {
      body.aliases = body.aliases.split(',').map((s: string) => s.trim()).filter(Boolean);
    }

    const updated = updateWord(body.id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Palavra não encontrada' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar palavra';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.username !== 'admin') {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID da palavra obrigatório' }, { status: 400 });
    }

    const deleted = deleteWord(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Palavra não encontrada' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao excluir palavra';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
