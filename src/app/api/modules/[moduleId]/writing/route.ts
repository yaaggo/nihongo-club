import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { MODULES } from '@/lib/content/data';
import { getWritingDrawings } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const { moduleId } = await params;
  const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
  if (!moduleItem) {
    return NextResponse.json({ error: 'Módulo não encontrado.' }, { status: 404 });
  }

  return NextResponse.json({ drawings: await getWritingDrawings(user.id, moduleItem.id) });
}
