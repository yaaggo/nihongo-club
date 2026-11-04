import { NextResponse } from 'next/server';
import { profileOnline } from '@/lib/profile/service';
export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(userId)) return NextResponse.json({ online: false }, { status: 400 });
  try { return NextResponse.json({ online: await profileOnline(userId) }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return NextResponse.json({ error: 'Presença indisponível.' }, { status: 503 }); }
}
