import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { joinBoard, leaveBoard } from '@/lib/boards/service';
import {readJson,requestErrorResponse} from '@/lib/http/request';

const REASONS = { missing: ['Este quadro não existe mais.', 404], banned: ['Você foi removido deste quadro.', 403], full: ['O quadro está cheio (máximo de 10 pessoas).', 409] } as const;

/** Sinal de presença (a cada ~20 s) ou saída (`{ leave: true }`). Recusa quem foi expulso e salas cheias. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    const { id } = await params;
    const body = await readJson(request,2048);
    if (body?.leave === true) { await leaveBoard(id, user.id); return NextResponse.json({ success: true }); }
    const result = await joinBoard(id, { id: user.id, name: user.display_name || user.username, avatar: user.avatar_url });
    if (!result.ok) { const [error, status] = REASONS[result.reason]; return NextResponse.json({ error, reason: result.reason }, { status }); }
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  }catch(error){return requestErrorResponse(error,'Não foi possível atualizar a presença.');}
}
