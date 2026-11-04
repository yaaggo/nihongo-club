import type { Exercise, ExerciseAttempt, Profile, StageChallenge, StageChallengeAttempt, User } from '@/types';

interface DemoStore {
  users: Map<string, User>;
  profiles: Map<string, Profile>;
  exerciseAttempts: Map<string, ExerciseAttempt>;
  challengeAttempts: Map<string, StageChallengeAttempt>;
}

/** Deterministic demo participants, isolated from real students and production. */
export function seedDemoLeaderboards(store: DemoStore, exercises: Exercise[], challenges: StageChallenge[]) {
  const names = ['Aiko', 'Ren', 'Hana', 'Sora'];
  names.forEach((name, index) => {
    const id = `00000000-0000-4000-8000-00000000010${index}`;
    const username = `demo_${name.toLowerCase()}`;
    const createdAt = '2026-11-01T12:00:00.000Z';
    if (!store.profiles.has(id)) {
      store.users.set(id, { id, username, password_hash: '', internal_email: `${username}@nihongo.local`, created_at: createdAt, updated_at: createdAt });
      store.profiles.set(id, { id, username, display_name: `Demo · ${name}`, avatar_url: null, created_at: createdAt, updated_at: createdAt });
    }
    exercises.filter((e) => e.is_available).forEach((exercise, activityIndex) => {
      const attemptId = `demo-${id}-${exercise.id}`;
      if (store.exerciseAttempts.has(attemptId)) return;
      const duration = 11500 + ((index + activityIndex) % names.length) * 2750 + activityIndex * 1300;
      store.exerciseAttempts.set(attemptId, {
        id: attemptId, user_id: id, exercise_id: exercise.id,
        started_at: createdAt, completed_at: new Date(Date.parse(createdAt) + duration).toISOString(),
        duration_ms: duration, correct_answers: exercise.question_count, incorrect_answers: 0,
        is_completed: true, status: 'completed',
      });
    });
    challenges.filter((c) => c.is_available && c.time_limit_ms != null).forEach((challenge, activityIndex) => {
      const attemptId = `demo-${id}-${challenge.id}`;
      if (store.challengeAttempts.has(attemptId)) return;
      const duration = challenge.time_limit_ms!;
      store.challengeAttempts.set(attemptId, {
        id: attemptId, user_id: id, challenge_id: challenge.id,
        started_at: createdAt, completed_at: new Date(Date.parse(createdAt) + duration).toISOString(),
        duration_ms: duration, correct_answers: 17 + ((index + activityIndex) % names.length) * 4,
        incorrect_answers: 0, status: 'completed',
      });
    });
  });
}
