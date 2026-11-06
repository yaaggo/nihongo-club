import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { recordStudyTime, touchPresence } from '@/lib/profile/service';

/**
 * Batimento único do site: confirma que a pessoa está online e soma o tempo de estudo medido no navegador.
 * Corpo opcional: `{ seconds?: number, presence?: boolean }` (`presence: false` = envio de despedida ao sair da aba).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const body = await request.json().catch(() => null) as { seconds?: unknown; presence?: unknown } | null;
  const seconds = typeof body?.seconds === 'number' ? body.seconds : 0;
  const [presence, study] = await Promise.allSettled([
    body?.presence === false ? Promise.resolve() : touchPresence(user.id),
    seconds > 0 ? recordStudyTime(user.id, seconds) : Promise.resolve(0),
  ]);
  // O tempo de estudo é secundário: sem a migração aplicada, a presença continua funcionando.
  if (presence.status === 'rejected') return NextResponse.json({ error: 'Presença indisponível.' }, { status: 503 });
  return NextResponse.json({ success: true, credited: study.status === 'fulfilled' ? study.value : 0 });
}
