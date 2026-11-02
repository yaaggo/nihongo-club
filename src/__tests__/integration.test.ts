import { describe, it, expect } from 'vitest';
import {
  createUser,
  getUserByUsername,
  updateProfile,
  startExerciseAttempt,
  finishExerciseAttempt,
  getExerciseLeaderboard,
  startChallengeAttempt,
  updateChallengeAttempt,
  getStageChallengeLeaderboard,
} from '@/lib/db';
import {
  validateUsername,
  validatePassword,
  hashPassword,
  verifyPassword,
} from '@/lib/auth/session';

describe('End-to-End System Integration Flow', () => {
  it('enforces username and password rules before registration', () => {
    // Too short
    expect(validateUsername('ab').valid).toBe(false);
    // Invalid symbols
    expect(validateUsername('user!@#').valid).toBe(false);
    // Valid
    expect(validateUsername('renato_jp').valid).toBe(true);

    // Passwords mismatch
    expect(validatePassword('secret123', 'secret999').valid).toBe(false);
    // Valid password
    expect(validatePassword('secret123', 'secret123').valid).toBe(true);
  });

  it('registers user, hashes password, and persists profile', async () => {
    const username = 'tanaka_sensei';
    const plainPass = 'Nihongo2026!';
    const hash = hashPassword(plainPass);

    const profile = await createUser(username, hash, 'Tanaka Sensei');
    expect(profile.id).toBeDefined();
    expect(profile.username).toBe(username);
    expect(profile.display_name).toBe('Tanaka Sensei');

    const fetchedUser = await getUserByUsername(username);
    expect(fetchedUser).not.toBeNull();
    expect(verifyPassword(plainPass, fetchedUser!.password_hash)).toBe(true);
    expect(verifyPassword('wrongPass', fetchedUser!.password_hash)).toBe(false);
  });

  it('updates display name in profile', async () => {
    const profile = await createUser('sakura_haruno', hashPassword('pass123'), 'Sakura');
    const updated = await updateProfile(profile.id, { display_name: 'Sakura Uchiha' });
    expect(updated?.display_name).toBe('Sakura Uchiha');
  });

  it('prevents multiple finishes of a speedrun attempt (anti-cheat)', async () => {
    const user = await createUser('flash_gordon', hashPassword('pass123'), 'Flash');
    const attempt = await startExerciseAttempt(user.id, 'ex-hiragana-vowels-romaji-to-char');

    // First finish succeeds
    const firstFinish = await finishExerciseAttempt(attempt.id, user.id, 5, 0);
    expect(firstFinish).not.toBeNull();
    expect(firstFinish?.is_completed).toBe(true);
    expect(firstFinish?.duration_ms).toBeGreaterThanOrEqual(0);

    // Second finish fails
    const secondFinish = await finishExerciseAttempt(attempt.id, user.id, 5, 0);
    expect(secondFinish).toBeNull();
  });

  it('terminates stage challenge immediately on 3rd error', async () => {
    const user = await createUser('challenger_ace', hashPassword('pass123'), 'Ace');
    const attempt = await startChallengeAttempt(user.id, 'challenge-hiragana');

    // Ace answers 10 questions correctly with 2 errors (still alive)
    const inProgress = await updateChallengeAttempt(attempt.id, user.id, 10, 2, false);
    expect(inProgress?.status).toBe('in_progress');
    expect(inProgress?.duration_ms).toBeNull();

    // 3rd error occurs -> finished
    const finished = await updateChallengeAttempt(attempt.id, user.id, 10, 3, true);
    expect(finished?.status).toBe('completed');
    expect(finished?.incorrect_answers).toBe(3);
    expect(finished?.duration_ms).toBeGreaterThanOrEqual(0);
  });

  it('maintains separated leaderboards with correct sort metrics', async () => {
    const user1 = await createUser('runner_one', hashPassword('pass123'), 'Runner 1');
    const user2 = await createUser('runner_two', hashPassword('pass123'), 'Runner 2');

    // Speedrun exercise
    const att1 = await startExerciseAttempt(user1.id, 'ex-test-metrics');
    const att2 = await startExerciseAttempt(user2.id, 'ex-test-metrics');

    const fin1 = await finishExerciseAttempt(att1.id, user1.id, 5, 0);
    const fin2 = await finishExerciseAttempt(att2.id, user2.id, 5, 0);

    if (fin1) fin1.duration_ms = 4000;
    if (fin2) fin2.duration_ms = 2500;

    const speedrunBoard = await getExerciseLeaderboard('ex-test-metrics');
    expect(speedrunBoard.length).toBe(2);
    // User 2 was faster (2.5s < 4.0s) -> rank 1
    expect(speedrunBoard[0].user_id).toBe(user2.id);
    expect(speedrunBoard[0].rank_position).toBe(1);
    expect(speedrunBoard[1].user_id).toBe(user1.id);
    expect(speedrunBoard[1].rank_position).toBe(2);

    // Challenge (most correct answers)
    const chAtt1 = await startChallengeAttempt(user1.id, 'ch-test-metrics');
    const chAtt2 = await startChallengeAttempt(user2.id, 'ch-test-metrics');

    await updateChallengeAttempt(chAtt1.id, user1.id, 45, 3, true);
    await updateChallengeAttempt(chAtt2.id, user2.id, 12, 3, true);

    const challengeBoard = await getStageChallengeLeaderboard('ch-test-metrics');
    expect(challengeBoard.length).toBe(2);
    // User 1 had 45 correct answers -> rank 1
    expect(challengeBoard[0].user_id).toBe(user1.id);
    expect(challengeBoard[0].rank_position).toBe(1);
    expect(challengeBoard[1].user_id).toBe(user2.id);
    expect(challengeBoard[1].rank_position).toBe(2);
  });
});
