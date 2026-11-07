import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { finishExerciseAttempt, getExerciseLeaderboard, getUserExerciseBest, storeStep } from '@/lib/db';
import { getContent } from '@/lib/content/repository';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { activeExercises } from '@/lib/exercises/active-sessions';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { captureCompletion, buildCompletion } from '@/lib/journey/completion-service';
import { FINAL_PASS_PERCENT, finalMinCorrect, passesFinal } from '@/lib/journey/pass';

interface SubmittedAnswer {
  questionId: string;
  selectedOption: string;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const submittedAt = new Date().toISOString();
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { id: exerciseId } = await params;
    const body = await request.json();
    const { attemptId, answers } = body as { attemptId: string; answers: SubmittedAnswer[] };

    if (typeof attemptId !== 'string' || !Array.isArray(answers) || answers.length > 100 || answers.some((a) => !a || typeof a.questionId !== 'string' || typeof a.selectedOption !== 'string') || new Set(answers.map((a) => a.questionId)).size !== answers.length) {
      return NextResponse.json({ error: 'Dados da tentativa inválidos.' }, { status: 400 });
    }

    const session = await activeExercises.get(attemptId);
    if (!session || session.userId !== user.id || session.exerciseId !== exerciseId) {
      return NextResponse.json(
        { error: 'Tentativa não encontrada ou já finalizada.' },
        { status: 400 }
      );
    }

    // Server-side validation of answers against the session's question keys
    let correctCount = 0;
    let incorrectCount = 0;
    const detailedFeedback: Array<{
      questionId: string;
      prompt: string;
      selected: string;
      correct: string;
      isCorrect: boolean;
    }> = [];

    const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedOption]));

    for (const q of session.questions) {
      const selected = answerMap.get(q.id);
      const isCorrect = selected !== undefined && isAnswerCorrect(q.format, selected, q.accepted);
      if (isCorrect) {
        correctCount++;
      } else {
        incorrectCount++;
      }
      detailedFeedback.push({
        questionId: q.id,
        prompt: q.prompt,
        selected: selected || 'Não respondido',
        correct: q.correctAnswer,
        isCorrect,
      });
    }

    const { EXERCISES } = await getContent();
    const currentExercise = EXERCISES.find((exercise) => exercise.id === exerciseId);
    const before = currentExercise ? await captureCompletion(user.id, currentExercise.module_id) : null;

    // Persist and calculate official server duration
    const finishedAttempt = await finishExerciseAttempt(
      attemptId,
      user.id,
      correctCount,
      incorrectCount,
      submittedAt
    );

    // Remove from active store to prevent double submissions
    await activeExercises.delete(attemptId);

    if (!finishedAttempt) {
      return NextResponse.json(
        { error: 'Não foi possível registrar o resultado da tentativa.' },
        { status: 500 }
      );
    }

    // Fetch personal best and leaderboard (apenas tentativas com 0 erros entram)
    // Ranking de tempo e recordes: só 100% de acerto, em qualquer etapa.
    const qualifiesForLeaderboard = finishedAttempt.incorrect_answers === 0;
    let stepCompleted = false;
    // Avançar na jornada: 100% nas etapas de treino; no desafio final basta 90% (`lib/journey/pass.ts`).
    let passed = qualifiesForLeaderboard && finishedAttempt.correct_answers > 0;
    let finalRequirement: { percent: number; minCorrect: number } | null = null;

    try {
      if (currentExercise) {
        const { steps } = await getPersistedJourneyConfig(currentExercise.module_id);
        const matchedStep = steps.find((s) => s.exerciseId === exerciseId);
        if (matchedStep?.key === 'summit') {
          passed = passesFinal(finishedAttempt.correct_answers, currentExercise.question_count);
          finalRequirement = { percent: FINAL_PASS_PERCENT, minCorrect: finalMinCorrect(currentExercise.question_count) };
        }
        if (finishedAttempt.is_completed && passed && matchedStep) {
          await storeStep(user.id, currentExercise.module_id, matchedStep.key);
          stepCompleted = true;
        }
      }
    } catch (err) {
      console.warn('Erro ao salvar progresso da etapa:', err);
    }
    const personalBest = await getUserExerciseBest(user.id, exerciseId);
    const leaderboard = await getExerciseLeaderboard(exerciseId);
    const userRank = qualifiesForLeaderboard
      ? leaderboard.find((e) => e.user_id === user.id)?.rank_position || null
      : null;

    const isNewPersonalBest =
      qualifiesForLeaderboard &&
      finishedAttempt.duration_ms != null &&
      (!personalBest?.duration_ms || finishedAttempt.duration_ms <= personalBest.duration_ms);

    return NextResponse.json({
      success: true,
      qualifiesForLeaderboard,
      passed,
      finalRequirement,
      stepCompleted,
      completion: currentExercise && before ? await buildCompletion(user.id, currentExercise.module_id,
        before.config.steps.find((step) => step.exerciseId === exerciseId)?.key ?? '', before) : null,
      attempt: {
        id: finishedAttempt.id,
        duration_ms: finishedAttempt.duration_ms,
        correct_answers: finishedAttempt.correct_answers,
        incorrect_answers: finishedAttempt.incorrect_answers,
        completed_at: finishedAttempt.completed_at,
      },
      personalBest: personalBest ? {
        duration_ms: personalBest.duration_ms,
        correct_answers: personalBest.correct_answers,
      } : null,
      isNewPersonalBest,
      rankPosition: userRank,
      feedback: detailedFeedback,
    });
  } catch (error: unknown) {
    console.error('Finish exercise error:', error);
    return NextResponse.json({ error: 'Erro ao concluir o exercício.' }, { status: 500 });
  }
}
