export const REVIEW_INITIAL_HOURS = 24;
export const REVIEW_INCREMENT_HOURS = 12;
export const REVIEW_SHORT_PERCENT = 80;
export const REVIEW_FULL_PERCENT = 100;
export const reviewQuestionCount = (full: number) => Math.min(full, Math.max(10, Math.ceil(full / 2)));
export function hoursUntilReview(dueAt: string, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(dueAt) - now) / 3600000));
}

/** Revisões pendentes primeiro (a mais atrasada no topo); depois as próximas, da mais próxima para a mais distante. */
export function sortReviews<T extends { module_id: string; due_at: string }>(reviews: readonly T[], now = Date.now()): T[] {
  const isDue = (review: T) => Date.parse(review.due_at) <= now;
  return [...reviews].sort((a, b) => Number(isDue(b)) - Number(isDue(a))
    || Date.parse(a.due_at) - Date.parse(b.due_at) || a.module_id.localeCompare(b.module_id));
}
