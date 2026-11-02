import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGE_CHALLENGES } from '@/lib/content/data';
import { startChallengeAttempt } from '@/lib/db';
import { generateSingleChallengeQuestion, ClientQuestion } from '@/lib/exercises/generator';
import { activeChallenges } from '@/lib/exercises/active-sessions';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { id: challengeId } = await params;
    const challenge = STAGE_CHALLENGES.find((c) => c.id === challengeId);
    if (!challenge || !challenge.is_available) {
      return NextResponse.json({ error: 'Desafio não encontrado ou indisponível.' }, { status: 404 });
    }

    // Start DB attempt
    const attempt = await startChallengeAttempt(user.id, challenge.id);

    // Generate first question
    const firstQuestion = generateSingleChallengeQuestion();

    activeChallenges.set(attempt.id, {
      attemptId: attempt.id,
      userId: user.id,
      challengeId: challenge.id,
      startedAt: Date.now(),
      currentQuestion: firstQuestion,
      correctAnswers: 0,
      incorrectAnswers: 0,
    });

    const clientQuestion: ClientQuestion = {
      id: firstQuestion.id,
      prompt: firstQuestion.prompt,
      promptSubtext: firstQuestion.promptSubtext,
      type: firstQuestion.type,
      options: firstQuestion.options,
    };

    return NextResponse.json({
      success: true,
      attemptId: attempt.id,
      challengeTitle: challenge.title,
      maxErrors: challenge.max_errors,
      firstQuestion: clientQuestion,
      correctCount: 0,
      incorrectCount: 0,
    });
  } catch (error: any) {
    console.error('Start challenge error:', error);
    return NextResponse.json({ error: 'Erro ao iniciar o desafio.' }, { status: 500 });
  }
}
