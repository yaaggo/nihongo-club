import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { updateChallengeAttempt, getStageChallengeLeaderboard, getUserChallengeBest } from '@/lib/db';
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
    const body = await request.json();
    const { attemptId, questionId, selectedOption } = body;

    const session = activeChallenges.get(attemptId);
    if (!session || session.userId !== user.id || session.challengeId !== challengeId) {
      return NextResponse.json(
        { error: 'Tentativa não encontrada ou já encerrada.' },
        { status: 400 }
      );
    }

    if (session.currentQuestion.id !== questionId) {
      return NextResponse.json(
        { error: 'A pergunta enviada não corresponde à pergunta ativa.' },
        { status: 400 }
      );
    }

    const isCorrect = selectedOption === session.currentQuestion.correctAnswer;
    const correctOption = session.currentQuestion.correctAnswer;

    if (isCorrect) {
      session.correctAnswers++;
    } else {
      session.incorrectAnswers++;
    }

    const isFinished = session.incorrectAnswers >= 3;

    if (isFinished) {
      const completedAttempt = await updateChallengeAttempt(
        attemptId,
        user.id,
        session.correctAnswers,
        session.incorrectAnswers,
        true
      );

      activeChallenges.delete(attemptId);

      const personalBest = await getUserChallengeBest(user.id, challengeId);
      const leaderboard = await getStageChallengeLeaderboard(challengeId);
      const userRank = leaderboard.find((e) => e.user_id === user.id)?.rank_position || null;

      return NextResponse.json({
        success: true,
        isCorrect,
        correctOption,
        isFinished: true,
        correctCount: session.correctAnswers,
        incorrectCount: session.incorrectAnswers,
        duration_ms: completedAttempt?.duration_ms || 0,
        personalBest: personalBest ? {
          correct_answers: personalBest.correct_answers,
          duration_ms: personalBest.duration_ms,
        } : null,
        rankPosition: userRank,
      });
    }

    // Still alive (< 3 errors): update in progress and generate next question
    await updateChallengeAttempt(
      attemptId,
      user.id,
      session.correctAnswers,
      session.incorrectAnswers,
      false
    );

    const nextQuestion = generateSingleChallengeQuestion(session.currentQuestion.id);
    session.currentQuestion = nextQuestion;

    const clientNext: ClientQuestion = {
      id: nextQuestion.id,
      prompt: nextQuestion.prompt,
      promptSubtext: nextQuestion.promptSubtext,
      type: nextQuestion.type,
      options: nextQuestion.options,
    };

    return NextResponse.json({
      success: true,
      isCorrect,
      correctOption,
      isFinished: false,
      nextQuestion: clientNext,
      correctCount: session.correctAnswers,
      incorrectCount: session.incorrectAnswers,
    });
  } catch (error: any) {
    console.error('Answer challenge error:', error);
    return NextResponse.json({ error: 'Erro ao processar resposta do desafio.' }, { status: 500 });
  }
}
