import { NextResponse } from 'next/server';
import { getExerciseLeaderboard } from '@/lib/db';
import { getContent } from '@/lib/content/repository';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { EXERCISES } = await getContent();
    const { id: exerciseId } = await params;
    const exercise = EXERCISES.find((e) => e.id === exerciseId);
    if (!exercise) {
      return NextResponse.json({ error: 'Exercício não encontrado.' }, { status: 404 });
    }

    const leaderboard = await getExerciseLeaderboard(exerciseId);

    return NextResponse.json({
      exercise: {
        id: exercise.id,
        title: exercise.title,
        description: exercise.description,
        exercise_type: exercise.exercise_type,
      },
      leaderboard,
    });
  } catch (error: unknown) {
    console.error('Exercise leaderboard error:', error);
    return NextResponse.json({ error: 'Erro ao carregar a leaderboard.' }, { status: 500 });
  }
}
