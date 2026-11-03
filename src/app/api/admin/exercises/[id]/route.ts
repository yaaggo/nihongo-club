import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { updateExercise } from '@/lib/content/data';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.username !== 'admin') {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const updated = updateExercise(id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Exercício não encontrado' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar exercício';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
