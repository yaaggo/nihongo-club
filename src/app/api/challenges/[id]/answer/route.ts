import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getStageChallengeLeaderboard, getUserChallengeBest } from '@/lib/db';
import {
  generateSingleChallengeQuestion,
  generateTimeModeQuestion,
  toClientQuestion,
  getCumulativeCharacters,
  getCumulativeWords,
} from '@/lib/exercises/generator';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { getContent } from '@/lib/content/repository';
import { activeChallenges } from '@/lib/exercises/active-sessions';
import { CHALLENGE_UNLOCKS } from '@/lib/journey/service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
  const content = await getContent();
  const { STAGE_CHALLENGES } = content;
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { id: challengeId } = await params;
    const body = await request.json();
    const { attemptId, questionId, selectedOption } = body;

    const session = await activeChallenges.get(attemptId);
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

    const challenge = STAGE_CHALLENGES.find((c) => c.id === challengeId);
    const maxErrors = challenge?.max_errors ?? 3;
    const timeLimit = challenge?.time_limit_ms;

    // Modo Tempo: o relógio é do servidor. Resposta depois do fim do tempo não conta.
    const timedOut = timeLimit != null && Date.now() - session.startedAt > timeLimit;

    const correctOption = session.currentQuestion.correctAnswer;
    const isCorrect =
      !timedOut && isAnswerCorrect(session.currentQuestion.format, String(selectedOption ?? ''), session.currentQuestion.accepted);

    if (!timedOut) {
      if (isCorrect) {
        session.correctAnswers++;
      } else {
        session.incorrectAnswers++;
      }
    }

    const isFinished = timedOut || session.incorrectAnswers >= maxErrors;

    if (isFinished) {
      const completedAttempt = await activeChallenges.commitChallenge(session, questionId, true);
      if (!completedAttempt) return NextResponse.json({ error: 'Resposta já processada.' }, { status: 409 });

      const personalBest = await getUserChallengeBest(user.id, challengeId);
      const leaderboard = await getStageChallengeLeaderboard(challengeId);
      const userRank = leaderboard.find((e) => e.user_id === user.id)?.rank_position || null;

      return NextResponse.json({
        success: true,
        isCorrect,
        correctOption,
        timedOut,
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

    const targetModuleId = session.moduleId ?? CHALLENGE_UNLOCKS[challengeId]?.moduleId;
    const chars = targetModuleId ? getCumulativeCharacters(targetModuleId, content) : undefined;
    const words = targetModuleId ? getCumulativeWords(targetModuleId, content) : undefined;

    const nextQuestion = timeLimit
      ? generateTimeModeQuestion(session.currentQuestion.id, chars, words, { currentModuleId: targetModuleId })
      : generateSingleChallengeQuestion(session.currentQuestion.id, chars, { currentModuleId: targetModuleId });
    session.currentQuestion = nextQuestion;
    const updated = await activeChallenges.commitChallenge(session, questionId, false);
    if (!updated) return NextResponse.json({ error: 'Resposta já processada.' }, { status: 409 });

    const clientNext = toClientQuestion(nextQuestion);

    return NextResponse.json({
      success: true,
      isCorrect,
      correctOption,
      isFinished: false,
      nextQuestion: clientNext,
      correctCount: session.correctAnswers,
      incorrectCount: session.incorrectAnswers,
    });
  } catch (error: unknown) {
    console.error('Answer challenge error:', error);
    return NextResponse.json({ error: 'Erro ao processar resposta do desafio.' }, { status: 500 });
  }
}
