export const REVIEW_INITIAL_HOURS = 24;
export const REVIEW_INCREMENT_HOURS = 12;
export const REVIEW_SHORT_PERCENT = 80;
export const REVIEW_FULL_PERCENT = 100;
export const reviewQuestionCount = (full: number) => Math.min(full, Math.max(10, Math.ceil(full / 2)));
export function hoursUntilReview(dueAt: string, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(dueAt) - now) / 3600000));
}
