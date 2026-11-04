import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { activeExercises } from '@/lib/exercises/active-sessions';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const attemptId = searchParams.get('attemptId');
  if (!attemptId) {
    return NextResponse.json({ error: 'attemptId é obrigatório' }, { status: 400 });
  }

  const session = await activeExercises.get(attemptId);
  const { id } = await params;
  if (!session || session.userId !== user.id || session.exerciseId !== id) {
    return NextResponse.json({ error: 'Sessão não encontrada' }, { status: 404 });
  }

  const answers = session.questions.map((q) => ({
    questionId: q.id,
    selectedOption: q.correctAnswer,
  }));

  return NextResponse.json({
    success: true,
    answers,
  });
}
