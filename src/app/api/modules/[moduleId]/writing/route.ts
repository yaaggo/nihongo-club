import { isStepUnlocked } from '@/lib/journey/service';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getWritingDrawings } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const user = await getCurrentUser();
  const { MODULES } = await getContent();
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const { moduleId } = await params;
    if (!(await isStepUnlocked(user.id, moduleId, 'writing'))) return NextResponse.json({ error: 'Etapa ainda bloqueada.' }, { status: 409 });
  const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
  if (!moduleItem) {
    return NextResponse.json({ error: 'Módulo não encontrado.' }, { status: 404 });
  }

  return NextResponse.json({ drawings: await getWritingDrawings(user.id, moduleItem.id) });
}
