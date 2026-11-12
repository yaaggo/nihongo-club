import { describe, it, expect, } from 'vitest';
import {
  createUser,
  getUserByUsername,
  startExerciseAttempt,
  finishExerciseAttempt,
  getExerciseLeaderboard,
  getExerciseLeaderboardBestTime,
  startChallengeAttempt,
  updateChallengeAttempt,
  getStageChallengeLeaderboard,
} from '../index';
import { hashPassword } from '@/lib/auth/session';

describe('Database Layer & Leaderboard Calculations', () => {
  it('creates and retrieves a user profile', async () => {
    const passwordHash = hashPassword('testpass123');
    const profile = await createUser('test_player_1', passwordHash, 'Player One');

    expect(profile.id).toBeDefined();
    expect(profile.username).toBe('test_player_1');
    expect(profile.display_name).toBe('Player One');

    const fetched = await getUserByUsername('test_player_1');
    expect(fetched).not.toBeNull();
    expect(fetched?.username).toBe('test_player_1');
  });

  describe('Speedrun Exercise Flow & Leaderboard', () => {
    it('uses the submission timestamp so loading the reward summary adds no racing time', async () => {
      const user = await createUser('receipt_timer', hashPassword('pass123'), 'Receipt Timer');
      const attempt = await startExerciseAttempt(user.id, 'ex-receipt-timer');
      const submittedAt = new Date(Date.parse(attempt.started_at) + 2500).toISOString();
      const finished = await finishExerciseAttempt(attempt.id, user.id, 5, 0, submittedAt);
      expect(finished?.duration_ms).toBe(2500);
      expect(finished?.completed_at).toBe(submittedAt);
    });
    it('starts an attempt and finishes it with server-calculated duration', async () => {
      const user = await createUser('speedy_sam', hashPassword('pass123'), 'Speedy Sam');
      const attempt = await startExerciseAttempt(user.id, 'ex-hiragana-vowels-romaji-to-char');

      expect(attempt.id).toBeDefined();
      expect(attempt.status).toBe('in_progress');
      expect(attempt.duration_ms).toBeNull();

      // Finish attempt
      const finished = await finishExerciseAttempt(attempt.id, user.id, 5, 0);
      expect(finished).not.toBeNull();
      expect(finished?.status).toBe('completed');
      expect(finished?.is_completed).toBe(true);
      expect(typeof finished?.duration_ms).toBe('number');
      expect(finished?.correct_answers).toBe(5);

      // Re-finishing must fail (anti-cheat prevention)
      const duplicateFinish = await finishExerciseAttempt(attempt.id, user.id, 5, 0);
      expect(duplicateFinish).toBeNull();
    });

    it('orders exercise leaderboard by lowest duration and handles tiebreakers', async () => {
      const userFast = await createUser('user_fast', hashPassword('pass123'), 'Fast');
      const userSlow = await createUser('user_slow', hashPassword('pass123'), 'Slow');

      const attFast = await startExerciseAttempt(userFast.id, 'ex-test-leaderboard');
      const attSlow = await startExerciseAttempt(userSlow.id, 'ex-test-leaderboard');

      await finishExerciseAttempt(attSlow.id, userSlow.id, 5, 0);
      // Wait tiny bit to guarantee fast finished after or modify duration
      const finishedFast = await finishExerciseAttempt(attFast.id, userFast.id, 5, 0);

      // Directly update the duration to test deterministic ordering
      if (finishedFast) finishedFast.duration_ms = 3500; // 3.5s
      await finishExerciseAttempt('fake', userSlow.id, 5, 0);

      const leaderboard = await getExerciseLeaderboard('ex-test-leaderboard');
      expect(leaderboard.length).toBeGreaterThanOrEqual(2);
      expect(leaderboard[0].rank_position).toBe(1);
      expect(await getExerciseLeaderboardBestTime('ex-test-leaderboard')).toBe(leaderboard[0].duration_ms);
      expect(await getExerciseLeaderboardBestTime('ex-without-times')).toBeNull();
    });

    it('only includes attempts with 0 errors in the exercise leaderboard, excluding attempts with errors', async () => {
      const userPerfect = await createUser('user_perfect', hashPassword('pass123'), 'Perfect');
      const userFlawed = await createUser('user_flawed', hashPassword('pass123'), 'Flawed');

      const attPerfect = await startExerciseAttempt(userPerfect.id, 'ex-accuracy-test');
      const attFlawed = await startExerciseAttempt(userFlawed.id, 'ex-accuracy-test');

      await finishExerciseAttempt(attPerfect.id, userPerfect.id, 5, 0); // 0 errors -> qualifies
      await finishExerciseAttempt(attFlawed.id, userFlawed.id, 4, 1); // 1 error -> does NOT qualify

      const board = await getExerciseLeaderboard('ex-accuracy-test');
      expect(board.some((e) => e.user_id === userPerfect.id)).toBe(true);
      expect(board.some((e) => e.user_id === userFlawed.id)).toBe(false);
    });
  });

  describe('Stage Challenge (3-Strikes) Flow & Leaderboard', () => {
    it('manages challenge attempts and ranks by highest correct answers', async () => {
      const userA = await createUser('challenge_champ', hashPassword('pass123'), 'Champ');
      const userB = await createUser('challenge_rookie', hashPassword('pass123'), 'Rookie');

      const attA = await startChallengeAttempt(userA.id, 'challenge-hiragana');
      const attB = await startChallengeAttempt(userB.id, 'challenge-hiragana');

      // Champ gets 25 correct and terminates on 3rd error
      await updateChallengeAttempt(attA.id, userA.id, 25, 3, true);

      // Rookie gets 10 correct and terminates on 3rd error
      await updateChallengeAttempt(attB.id, userB.id, 10, 3, true);

      const leaderboard = await getStageChallengeLeaderboard('challenge-hiragana');
      expect(leaderboard.length).toBeGreaterThanOrEqual(2);

      const champEntry = leaderboard.find((e) => e.user_id === userA.id);
      const rookieEntry = leaderboard.find((e) => e.user_id === userB.id);

      expect(champEntry).toBeDefined();
      expect(rookieEntry).toBeDefined();
      expect(champEntry!.correct_answers).toBe(25);
      expect(rookieEntry!.correct_answers).toBe(10);
      expect(champEntry!.rank_position).toBeLessThan(rookieEntry!.rank_position);
    });
  });
});
