import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { startExerciseAttempt } from '@/lib/db';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { isExerciseUnlocked } from '@/lib/journey/service';
import {isAdministrator} from '@/lib/auth/admin';
import {
  generateExerciseQuestions,
  toClientQuestion,
  toCompetitiveQuestion,
  getCumulativeCharacters,
  getCumulativeWords,
} from '@/lib/exercises/generator';
import { activeExercises } from '@/lib/exercises/active-sessions';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
  const content = await getContent();
  const { EXERCISES } = content;
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { id: exerciseId } = await params;
    const exercise = EXERCISES.find((e) => e.id === exerciseId);
    if (!exercise || !exercise.is_available) {
      return NextResponse.json({ error: 'Exercício não encontrado ou indisponível.' }, { status: 404 });
    }

    if (!(await isExerciseUnlocked(user.id, exercise.id))) {
      return NextResponse.json({ error: 'Este nível ainda está bloqueado na jornada.' }, { status: 409 });
    }

    // Start DB attempt (server recorded started_at)
    const attempt = await startExerciseAttempt(user.id, exercise.id);

    // Generate questions with server-side secrets
    const availableCharacters = getCumulativeCharacters(exercise.module_id, content);
    const availableWords = getCumulativeWords(exercise.module_id, content);
    const { steps } = await getPersistedJourneyConfig(exercise.module_id);
    const progressive = steps.some((s) => s.exerciseId === exercise.id && ['summit', 'words_speedrun'].includes(s.key));
    const questions = generateExerciseQuestions(
      exercise.exercise_type,
      exercise.question_count,
      availableCharacters,
      availableWords,
      { profile: progressive ? 'progressive' : 'balanced', currentModuleId: exercise.module_id, modules: content.MODULES,
        connections: { requiredPairs: 4, tileCount: 16 } }
    );

    // Save in active server session store
    await activeExercises.set(attempt.id, {
      attemptId: attempt.id,
      userId: user.id,
      exerciseId: exercise.id,
      startedAt: Date.parse(attempt.started_at),
      questions,
      competitive:!isAdministrator(user),
    });

    // Strip answers before sending to client
    const competitive=!isAdministrator(user);
    const clientQuestions = questions.map(competitive?toCompetitiveQuestion:toClientQuestion);

    return NextResponse.json({
      success: true,
      competitive,
      attemptId: attempt.id,
      exerciseTitle: exercise.title,
      exerciseType: exercise.exercise_type,
      questions: clientQuestions,
      startedAt: attempt.started_at,
    });
  } catch (error: unknown) {
    console.error('Start exercise error:', error);
    return NextResponse.json({ error: 'Erro ao iniciar o exercício.' }, { status: 500 });
  }
}
