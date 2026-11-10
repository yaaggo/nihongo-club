import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { startChallengeAttempt } from '@/lib/db';
import {
  generateSingleChallengeQuestion,
  generateTimeModeQuestion,
  toCompetitiveQuestion,
  getCumulativeCharacters,
  getCumulativeWords,
} from '@/lib/exercises/generator';
import { isChallengeUnlocked, CHALLENGE_UNLOCKS } from '@/lib/journey/service';
import { activeChallenges } from '@/lib/exercises/active-sessions';
import { fillTimeQuestionBuffer } from '@/lib/exercises/challenge-buffer';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const [user, content] = await Promise.all([getCurrentUser(), getContent()]);
  const { STAGE_CHALLENGES } = content;
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { id: challengeId } = await params;
    const challenge = STAGE_CHALLENGES.find((c) => c.id === challengeId);
    if (!challenge || !challenge.is_available) {
      return NextResponse.json({ error: 'Desafio não encontrado ou indisponível.' }, { status: 404 });
    }

    if (!(await isChallengeUnlocked(user.id, challenge.id))) {
      return NextResponse.json({ error: 'Conclua o Desafio final da jornada para liberar este modo.' }, { status: 409 });
    }

    // Start DB attempt
    const attempt = await startChallengeAttempt(user.id, challenge.id);

    const targetModuleId = CHALLENGE_UNLOCKS[challenge.id]?.moduleId;
    const chars = targetModuleId ? getCumulativeCharacters(targetModuleId, content) : undefined;
    const words = targetModuleId ? getCumulativeWords(targetModuleId, content) : undefined;

    // Generate first question
    const firstQuestion = challenge.time_limit_ms
      ? generateTimeModeQuestion(undefined, chars, words, { currentModuleId: targetModuleId })
      : generateSingleChallengeQuestion(undefined, chars, { currentModuleId: targetModuleId });

    const upcomingQuestions = challenge.time_limit_ms ? fillTimeQuestionBuffer([], chars, words, targetModuleId) : undefined;
    const startedAt = Date.parse(attempt.started_at);
    await activeChallenges.set(attempt.id, {
      attemptId: attempt.id,
      userId: user.id,
      challengeId: challenge.id,
      moduleId: targetModuleId,
      startedAt,
      currentQuestion: firstQuestion,
      upcomingQuestions,
      correctAnswers: 0,
      incorrectAnswers: 0,
    });

    const clientQuestion = toCompetitiveQuestion(firstQuestion);

    return NextResponse.json({
      success: true,
      serverGraded: true,
      attemptId: attempt.id,
      challengeTitle: challenge.title,
      maxErrors: challenge.max_errors,
      timeLimitMs: challenge.time_limit_ms ?? null,
      remainingTimeMs: challenge.time_limit_ms ? Math.max(0, startedAt + challenge.time_limit_ms - Date.now()) : null,
      firstQuestion: clientQuestion,
      upcomingQuestions: upcomingQuestions?.map(toCompetitiveQuestion),
      correctCount: 0,
      incorrectCount: 0,
    });
  } catch (error: unknown) {
    console.error('Start challenge error:', error);
    return NextResponse.json({ error: 'Erro ao iniciar o desafio.' }, { status: 500 });
  }
}
