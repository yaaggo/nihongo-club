import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { acknowledgeRankUp, pendingRankUp } from '@/lib/ranking/rank-up';

const headers = { 'Cache-Control': 'no-store' };
/** Há uma subida de elo ainda não comemorada? `{ rankUp: { from, to } | null }` (índices em RANKS). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers });
  try { return NextResponse.json({ rankUp: await pendingRankUp(user.id) }, { headers }); }
  catch { return NextResponse.json({ rankUp: null }, { headers }); }
}
/** Confirma que a pessoa viu a tela: `{ to }`. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers });
  const body = await request.json().catch(() => null) as { to?: unknown } | null;
  try { await acknowledgeRankUp(user.id, body?.to); return NextResponse.json({ success: true }, { headers }); }
  catch { return NextResponse.json({ error: 'Não foi possível registrar.' }, { status: 503, headers }); }
}
