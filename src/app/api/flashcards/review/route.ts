import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { recordFlashcardReview } from '@/lib/flashcards/service';

/** Registra uma resposta dos flashcards: `{ wordId, correct }` (primeira tentativa da palavra na rodada). */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const body = await request.json().catch(() => null) as { wordId?: unknown; correct?: unknown } | null;
  if (typeof body?.wordId !== 'string' || body.wordId.length > 100 || typeof body.correct !== 'boolean') {
    return NextResponse.json({ error: 'Informe a palavra e se a resposta estava certa.' }, { status: 400 });
  }
  try {
    const stat = await recordFlashcardReview(user.id, body.wordId, body.correct);
    if (!stat) return NextResponse.json({ error: 'Palavra não encontrada.' }, { status: 404 });
    return NextResponse.json({ success: true, stat }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Não foi possível registrar a resposta.' }, { status: 503 });
  }
}
