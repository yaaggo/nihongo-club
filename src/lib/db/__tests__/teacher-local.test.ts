// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getExerciseLeaderboard, listAccountRoles, localDb, setAccountRole } from '../index';
import { canDuel, duelRequest } from '@/lib/duels/service';

const now = '2026-11-06T12:00:00.000Z';
const profile = (id: string, role?: 'student' | 'teacher') => localDb.profiles.set(id, { id, username: `t_${id}`, display_name: id, avatar_url: null, created_at: now, updated_at: now, ...(role ? { role } : {}) });
const attempt = (id: string, user: string, duration: number) => localDb.exerciseAttempts.set(id, { id, user_id: user, exercise_id: 'teacher-ex', started_at: now, completed_at: now, duration_ms: duration, correct_answers: 8, incorrect_answers: 0, is_completed: true, status: 'completed' });

describe('professor fora das classificações (modo local)', () => {
  it('as tentativas do professor não entram no ranking do exercício, mesmo sendo as mais rápidas', async () => {
    profile('aluna'); profile('prof', 'teacher');
    attempt('a1', 'aluna', 9000); attempt('a2', 'prof', 2000);
    const board = await getExerciseLeaderboard('teacher-ex');
    expect(board.map((entry) => entry.user_id)).toEqual(['aluna']);
    expect(board[0].rank_position).toBe(1);
  });
  it('mudar o cargo vale na hora e aparece na lista de contas', async () => {
    expect(await setAccountRole('aluna', 'teacher')).toBe(true);
    expect((await getExerciseLeaderboard('teacher-ex'))).toEqual([]);
    expect((await listAccountRoles()).find((account) => account.id === 'aluna')!.role).toBe('teacher');
    expect(await setAccountRole('aluna', 'student')).toBe(true);
    expect((await getExerciseLeaderboard('teacher-ex')).map((entry) => entry.user_id)).toEqual(['aluna']);
    expect(await setAccountRole('ninguem', 'teacher')).toBe(false);
  });
  it('professor não duela', async () => {
    const teacher = { id: 'prof', username: 't_prof', display_name: 'prof', avatar_url: null, role: 'teacher' as const };
    expect(await canDuel(teacher)).toBe(false);
    await expect(duelRequest(teacher, { action: 'join' } as never)).rejects.toThrow('Professores não participam de duelos.');
  });
});
