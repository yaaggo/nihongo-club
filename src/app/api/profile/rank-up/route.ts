import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { acknowledgeRankChange, pendingRankChange } from '@/lib/ranking/rank-up';

const headers = { 'Cache-Control': 'no-store' };
/** Há uma mudança de elo ainda não mostrada? `{ rankChange: { from, to } | null }` (índices em RANKS; to > from = subida, to < from = descida). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers });
  try { return NextResponse.json({ rankChange: await pendingRankChange(user.id) }, { headers }); }
  catch { return NextResponse.json({ rankChange: null }, { headers }); }
}
/** Confirma que a pessoa viu a tela: `{ to }`. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers });
  const body = await request.json().catch(() => null) as { to?: unknown } | null;
  try { await acknowledgeRankChange(user.id, body?.to); return NextResponse.json({ success: true }, { headers }); }
  catch { return NextResponse.json({ error: 'Não foi possível registrar.' }, { status: 503, headers }); }
}
