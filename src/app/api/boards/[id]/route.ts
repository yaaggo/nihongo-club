import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { deleteBoard } from '@/lib/boards/service';

/** O dono encerra o quadro. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  try {
    if (!(await deleteBoard(id, user.id))) return NextResponse.json({ error: 'Só o dono pode encerrar o quadro.' }, { status: 403 });
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ error: 'Não foi possível encerrar o quadro.' }, { status: 503 }); }
}
