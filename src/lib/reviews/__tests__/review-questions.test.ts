// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';
import { EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';
import { getEloState, startReview } from '../service';
import { reviewQuestionCount } from '../config';

describe('perguntas da revisão', () => {
  it('seguem a mesma distribuição progressiva do desafio final, em menor quantidade', async () => {
    const moduleId = 'hiragana-linha-k';
    const finalId = getJourneySteps(moduleId).find(step => step.key === 'summit')!.exerciseId!;
    const final = EXERCISES.find(exercise => exercise.id === finalId)!;
    const user = await createUser('review_questions_test', 'hash', 'Aluno R');
    for (const step of getJourneySteps(moduleId)) {
      if (!step.exerciseId) { await storeStep(user.id, moduleId, step.key); continue; }
      const exercise = EXERCISES.find(item => item.id === step.exerciseId)!;
      const done = await startExerciseAttempt(user.id, step.exerciseId);
      await finishExerciseAttempt(done.id, user.id, exercise.question_count, 0);
    }
    const state = await getEloState(user.id);
    expect(state.reviews.some(review => review.module_id === moduleId)).toBe(true);
    // Força o vencimento da revisão no armazenamento local.
    const store = (globalThis as unknown as { __nihongoReviews: { reviews: Map<string, { module_id: string; due_at: string }> } }).__nihongoReviews;
    for (const review of store.reviews.values()) if (review.module_id === moduleId) review.due_at = new Date(Date.now() - 1000).toISOString();

    const review = await startReview(user.id, moduleId);
    expect(review.mode).toBe('short');
    expect(review.questions).toHaveLength(reviewQuestionCount(final.question_count));
    expect(review.questions.length).toBeLessThan(final.question_count);
    const difficulties = review.questions.map(question => question.difficulty!);
    expect(difficulties).toEqual([...difficulties].sort((a, b) => a - b));
    expect(new Set(difficulties)).toEqual(new Set([1, 2, 3, 4]));
  });
});
