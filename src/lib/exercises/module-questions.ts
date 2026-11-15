import type { Exercise } from '@/types';
import type { LearningContent } from '@/lib/content/repository';
import { ruleFor } from '@/lib/content/regras';
import type { ConnectionSettings } from './connections';
import type { DifficultyProfile } from './difficulty';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, type GeneratedQuestion } from './generator';
import { generateRuleQuestions } from './rules';

/**
 * Perguntas de um exercício da jornada (e da revisão do módulo). Os módulos de regra de leitura têm gerador próprio;
 * os demais usam o gerador geral com o conteúdo acumulado até o módulo.
 */
export function questionsForExercise(exercise: Exercise, content: LearningContent,
  options: { profile: DifficultyProfile; count?: number; connections?: ConnectionSettings }): GeneratedQuestion[] {
  const characters = getCumulativeCharacters(exercise.module_id, content);
  const words = getCumulativeWords(exercise.module_id, content);
  const count = options.count ?? exercise.question_count;
  const rule = ruleFor(exercise.module_id);
  if (rule) return generateRuleQuestions(rule, exercise.slug, count, characters, words);
  return generateExerciseQuestions(exercise.exercise_type, count, characters, words,
    { profile: options.profile, currentModuleId: exercise.module_id, modules: content.MODULES, ...(options.connections ? { connections: options.connections } : {}) });
}
