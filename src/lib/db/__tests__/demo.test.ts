import { describe, expect, it } from 'vitest';
import { seedDemoLeaderboards } from '../demo';
import { EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';

describe('local leaderboard demo data', () => {
  it('seeds distinct results for every available activity without changing existing students or duplicating records', () => {
    const store: Parameters<typeof seedDemoLeaderboards>[0] = {
      users: new Map(), profiles: new Map(), exerciseAttempts: new Map(), challengeAttempts: new Map(),
    };
    seedDemoLeaderboards(store, EXERCISES, STAGE_CHALLENGES);
    seedDemoLeaderboards(store, EXERCISES, STAGE_CHALLENGES);
    expect(store.profiles.size).toBe(4);
    for (const exercise of EXERCISES.filter((e) => e.is_available)) {
      const attempts = [...store.exerciseAttempts.values()].filter((a) => a.exercise_id === exercise.id);
      expect(attempts).toHaveLength(4);
      expect(new Set(attempts.map((a) => a.duration_ms)).size).toBe(4);
      expect(attempts.every((a) => a.correct_answers === exercise.question_count && a.incorrect_answers === 0 && a.is_completed)).toBe(true);
    }
    for (const challenge of STAGE_CHALLENGES.filter((c) => c.is_available && c.time_limit_ms)) {
      const attempts = [...store.challengeAttempts.values()].filter((a) => a.challenge_id === challenge.id);
      expect(attempts).toHaveLength(4);
      expect(attempts.every((a) => a.duration_ms === challenge.time_limit_ms)).toBe(true);
    }
    expect([...store.profiles.values()].every((p) => p.display_name.startsWith('Demo · '))).toBe(true);
  });
});
