import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { touchPresence } from '@/lib/profile/service';
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try { await touchPresence(user.id); return NextResponse.json({ success: true }); }
  catch { return NextResponse.json({ error: 'Presença indisponível.' }, { status: 503 }); }
}
