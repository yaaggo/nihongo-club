import { getCurrentUser } from '@/lib/auth/get-user';
import { typingPractice } from '@/lib/duels/service';
import { DuelError } from '@/lib/duels/engine';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };

/** Fases do treino de digitação (KanaClimb sozinho), com os módulos concluídos de quem pede. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401, headers });
  try { return Response.json(await typingPractice(user), { headers }); }
  catch (error) {
    if (error instanceof DuelError) return Response.json({ error: error.message }, { status: error.status, headers });
    return Response.json({ error: 'Não foi possível montar o treino.' }, { status: 500, headers });
  }
}
