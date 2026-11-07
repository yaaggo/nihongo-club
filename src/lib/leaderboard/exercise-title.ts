import { learningTitle } from '@/lib/content/presentation';
import { getJourneySteps } from '@/lib/journey/steps';

interface ExerciseLike { id: string; exercise_type?: string; title: string }

/** Etapa do mapa da jornada que usa este exercício (o nome ali é a referência para o resto do site). */
export function stepForExercise(exercise: { id: string }, moduleId: string) {
  return getJourneySteps(moduleId).find((step) => step.exerciseId === exercise.id);
}

/** Nome do exercício nos rankings: igual ao do mapa (Quiz, Romaji, Velocidade, Desafio final). O tipo só vale se a etapa não for achada. */
export function rankingExerciseTitle(exercise: ExerciseLike, moduleId: string): string {
  const step = stepForExercise(exercise, moduleId);
  if (step) return step.title;
  if (exercise.exercise_type === 'char_to_romaji') return 'Quiz';
  if (exercise.exercise_type === 'romaji_to_char') return 'Romaji';
  if (exercise.exercise_type === 'word') return 'Velocidade';
  if (exercise.exercise_type === 'mixed') return 'Desafio final';
  return learningTitle(exercise.title);
}
