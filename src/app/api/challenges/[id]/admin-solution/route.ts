import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { activeChallenges } from '@/lib/exercises/active-sessions';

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

  const session = await activeChallenges.get(attemptId);
  const { id } = await params;
  if (!session || session.userId !== user.id || session.challengeId !== id || !session.currentQuestion) {
    return NextResponse.json({ error: 'Sessão ou pergunta não encontrada' }, { status: 404 });
  }

  const questionId = searchParams.get('questionId');
  const question = questionId
    ? [session.currentQuestion, ...(session.upcomingQuestions ?? [])].find((item) => item.id === questionId)
    : session.currentQuestion;
  if (!question) return NextResponse.json({ error: 'Pergunta não encontrada nesta tentativa.' }, { status: 409 });

  return NextResponse.json({
    success: true,
    correctAnswer: question.correctAnswer,
  });
}
