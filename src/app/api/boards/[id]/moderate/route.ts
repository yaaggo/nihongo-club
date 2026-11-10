import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { moderateBoard } from '@/lib/boards/service';
import {readJson,requestErrorResponse} from '@/lib/http/request';

/** O dono silencia, libera ou expulsa alguém: `{ action: 'mute' | 'unmute' | 'kick', userId }`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    const { id } = await params;
    const body = await readJson(request,2048);
    if (!['mute', 'unmute', 'kick'].includes(body?.action as string) || typeof body?.userId !== 'string' || body.userId.length > 64) {
      return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
    }
    if (!(await moderateBoard(id, user.id, body.action as 'mute' | 'unmute' | 'kick', body.userId))) {
      return NextResponse.json({ error: 'Só o dono do quadro pode fazer isso.' }, { status: 403 });
    }
    return NextResponse.json({ success: true });
  }catch(error){return requestErrorResponse(error,'Não foi possível aplicar a ação.');}
}
