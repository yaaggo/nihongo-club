import type { Module, StageChallenge } from '@/types';

export function moduleTimedChallenge(module: Module, challenges: StageChallenge[]) {
  return challenges.find((c) => c.stage_id === module.stage_id && c.slug === `modo-tempo-${module.slug}` && c.time_limit_ms != null && c.is_available);
}

export function moduleRankingHref(stageSlug: string, moduleId: string, exerciseId?: string) {
  const base = `/stage/${stageSlug}/module/${moduleId}/ranking`;
  return exerciseId ? `${base}?exercise=${encodeURIComponent(exerciseId)}` : base;
}
