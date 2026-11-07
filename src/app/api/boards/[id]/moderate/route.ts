import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { moderateBoard } from '@/lib/boards/service';

/** O dono silencia, libera ou expulsa alguém: `{ action: 'mute' | 'unmute' | 'kick', userId }`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  const body = await request.json().catch(() => null) as { action?: unknown; userId?: unknown } | null;
  if (!['mute', 'unmute', 'kick'].includes(body?.action as string) || typeof body?.userId !== 'string' || body.userId.length > 64) {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }
  try {
    if (!(await moderateBoard(id, user.id, body.action as 'mute' | 'unmute' | 'kick', body.userId))) {
      return NextResponse.json({ error: 'Só o dono do quadro pode fazer isso.' }, { status: 403 });
    }
    return NextResponse.json({ success: true });
  } catch { return NextResponse.json({ error: 'Não foi possível aplicar a ação.' }, { status: 503 }); }
}
