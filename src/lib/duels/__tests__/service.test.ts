// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { duelRequest, duelWins, duelLosses, duelRecords, canDuel, localDuelActivity } from '../service';
import { getCompletedSteps } from '@/lib/journey/service';
import { getCurrentUser } from '@/lib/auth/get-user';
import { localDb } from '@/lib/db';
import { POST } from '@/app/api/duels/route';
import type { SessionUser } from '@/types';
import type { DuelStore } from '../types';

vi.mock('@/lib/db/client', () => ({ supabase: null }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/lib/journey/service', async () => {
  const { getJourneySteps }=await import('@/lib/journey/steps');
  const getCompletedSteps=vi.fn();
  return {getCompletedSteps,getUserJourneySnapshot:async(userId:string,content:import('@/lib/content/repository').LearningContent)=>{
    const modules=content.MODULES.filter(m=>m.is_available&&content.STAGES.some(s=>s.id===m.stage_id&&s.is_available));
    return {configs:new Map(modules.map(m=>[m.id,{steps:getJourneySteps(m.id)}])),completed:new Map(await Promise.all(modules.map(async m=>[m.id,await getCompletedSteps(userId,m.id)] as const))),stored:new Map()};
  }};
});
vi.mock('@/lib/journey/config', async () => {
  const { getJourneySteps } = await import('@/lib/journey/steps');
  return { getPersistedJourneyConfig: async (id: string) => ({ steps: getJourneySteps(id) }) };
});
const users: SessionUser[] = ['a', 'b'].map((name, i) => ({ id: `00000000-0000-4000-8000-00000000000${i + 1}`, username: name, display_name: name, avatar_url: null }));
const memory = globalThis as typeof globalThis & { __nihongoDuels?: { version: number; state: DuelStore } };
const tab = (i: number) => `session-${i}-12345678`;
const testProfiles = new Set<string>();
function saveProfile(user: SessionUser) {
  testProfiles.add(user.id);
  localDb.profiles.set(user.id, { ...user, created_at: '2026-01-01', updated_at: '2026-01-01' });
}

beforeEach(() => {
  memory.__nihongoDuels = undefined;
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-04T12:00:00Z'));
  vi.mocked(getCompletedSteps).mockResolvedValue(new Set(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']));
  vi.mocked(getCurrentUser).mockResolvedValue(users[0]);
  users.forEach(saveProfile);
});
afterEach(() => {
  for (const id of testProfiles) localDb.profiles.delete(id);
  testProfiles.clear();
  vi.useRealTimers(); vi.unstubAllEnvs();
});

describe('gravações do coordenador', () => {
  it('consulta sem novidade não grava (a versão não muda); entrar na fila grava', async () => {
    const first = await duelRequest(users[0], { action: 'join', tab: tab(0) });
    const a1 = await duelRequest(users[0], { action: 'sync', tab: tab(0) });
    const a2 = await duelRequest(users[0], { action: 'sync', tab: tab(0) });
    expect(a1.version).toBe(first.version);
    expect(a2.version).toBe(first.version);
  });
});

describe('duel admission and separate authenticated sessions', () => {
  it('allows local development admins to enter and remain eligible while waiting for an opponent', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const admin: SessionUser = { id: '00000000-0000-0000-0000-000000000002', username: 'adm', display_name: 'Admin', avatar_url: null };
    saveProfile(admin);
    vi.mocked(getCompletedSteps).mockImplementation(async id => id === admin.id ? new Set() : new Set(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']));
    expect(await canDuel(admin)).toBe(true);
    await duelRequest(admin, { action: 'join', tab: tab(0) });
    await duelRequest(users[1], { action: 'join', tab: tab(1) });
    expect(memory.__nihongoDuels!.state.matches).toHaveLength(1);
    expect(memory.__nihongoDuels!.state.matches[0].players.map(p => p.id)).toContain(admin.id);
  });
  it('allows the local teste account to match an admin without completed modules', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.mocked(getCompletedSteps).mockResolvedValue(new Set());
    const admin: SessionUser = { id: '00000000-0000-0000-0000-000000000002', username: 'adm', display_name: 'Admin', avatar_url: null };
    const tester: SessionUser = { id: '00000000-0000-0000-0000-000000000003', username: 'teste', display_name: 'Aluno de Teste', avatar_url: null };
    saveProfile(tester);
    expect(await canDuel(tester)).toBe(true);
    await duelRequest(tester, { action: 'join', tab: tab(1) });
    await duelRequest(admin, { action: 'join', tab: tab(0) });
    expect(memory.__nihongoDuels!.state.matches[0].players.map(p => p.id)).toEqual(expect.arrayContaining([admin.id, tester.id]));
  });
  it('requires every configured step, not just the final exercise or an administrative account', async () => {
    vi.mocked(getCompletedSteps).mockResolvedValue(new Set(['summit']));
    expect(await canDuel(users[0])).toBe(false);
    await expect(duelRequest(users[0], { action: 'join', tab: tab(0) })).rejects.toThrow(/primeiro módulo/);
    expect(await canDuel({ ...users[0], username: 'admin' })).toBe(false);
  });
  it('pairs concurrent sessions once, restores a new tab and counts a persisted win only once', async () => {
    await Promise.all(users.map((user, i) => duelRequest(user, { action: 'join', tab: tab(i) })));
    expect(memory.__nihongoDuels!.state.matches).toHaveLength(1);
    const match = memory.__nihongoDuels!.state.matches[0];
    await Promise.all(users.map((user, i) => duelRequest(user, { action: 'ready', tab: tab(i), matchId: match.id })));
    vi.advanceTimersByTime(4500);
    const states = await Promise.all(users.map((user, i) => duelRequest(user, { action: 'sync', tab: tab(i), matchId: match.id })));
    expect(states[0].match?.question).toEqual(states[1].match?.question);
    expect(states[0].match?.startsAt).toBe(states[1].match?.startsAt);
    const command = { action: 'answer' as const, tab: tab(0), matchId: match.id, round: 1, questionId: states[0].match!.question!.id, requestId: 'duplicate-request-id', value: '__wrong__' };
    await Promise.all([duelRequest(users[0], command), duelRequest(users[0], command)]);
    const after = await duelRequest(users[0], { action: 'sync', tab: tab(0), matchId: match.id });
    expect(after.match?.answered).toBe(1);
    vi.advanceTimersByTime(5100);
    const restored = await duelRequest(users[0], { action: 'sync', tab: 'reloaded-session-1234', matchId: match.id });
    expect(restored.controller).toBe(true); expect(restored.match?.answered).toBe(1); expect(restored.match?.deadlineAt).toBe(after.match?.deadlineAt);
    await duelRequest(users[0], { action: 'leave', tab: 'reloaded-session-1234', matchId: match.id });
    expect(await duelWins(users[1].id)).toBe(1);
    await duelRequest(users[1], { action: 'sync', tab: tab(1), matchId: match.id });
    expect(await duelWins(users[1].id)).toBe(1);
    const outsider = { ...users[0], id: '00000000-0000-4000-8000-000000000009' };
    await expect(duelRequest(outsider, { action: 'sync', tab: 'outsider-tab-1234', matchId: match.id })).rejects.toThrow(/não encontrado/);
  });
  it('revalidates the waiting opponent before matching after journey requirements change', async () => {
    await duelRequest(users[0], { action: 'join', tab: tab(0) });
    vi.mocked(getCompletedSteps).mockImplementation(async userId => userId === users[0].id ? new Set(['learn']) : new Set(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']));
    await duelRequest(users[1], { action: 'join', tab: tab(1) });
    expect(memory.__nihongoDuels!.state.matches).toHaveLength(0);
    expect(memory.__nihongoDuels!.state.queue.map(p => p.id)).toEqual([users[1].id]);
  });
  it('rechecks a queued teacher who became a student before matching', async () => {
    const teacher = { ...users[0], role: 'teacher' as const };
    saveProfile(teacher);
    await duelRequest(teacher, { action: 'join', tab: tab(0) });
    saveProfile({ ...teacher, role: 'student' });
    vi.mocked(getCompletedSteps).mockImplementation(async id => id === teacher.id ? new Set() : new Set(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']));
    await duelRequest(users[1], { action: 'join', tab: tab(1) });
    expect(memory.__nihongoDuels!.state.matches).toHaveLength(0);
    expect(memory.__nihongoDuels!.state.queue.map(p => p.id)).toEqual([users[1].id]);
  });
  it.each(['quiz', 'typing', 'karuta', 'tug'] as const)('matches teachers using the student curriculum and archives %s as practice', async mode => {
    const teacher: SessionUser = { id: `practice-teacher-${mode}`, role: 'teacher', username: 'prof', display_name: 'Prof', avatar_url: null };
    const student = { ...users[0], id: `practice-student-${mode}` };
    saveProfile(teacher);
    saveProfile(student);
    vi.mocked(getCompletedSteps).mockImplementation(async (id, moduleId) => id === student.id && moduleId === 'hiragana-vogais'
      ? new Set(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']) : new Set());
    expect(await canDuel(teacher)).toBe(true);
    await duelRequest(teacher, { action: 'join', tab: tab(0), mode });
    expect((await duelRequest(student, { action: 'join', tab: tab(1), mode })).practice).toBe(true);
    const match = memory.__nihongoDuels!.state.matches[0];
    expect(match.modules).toEqual(['hiragana-vogais']);
    const matchId = match.id;
    await duelRequest(teacher, { action: 'ready', tab: tab(0), matchId });
    await duelRequest(student, { action: 'ready', tab: tab(1), matchId });
    vi.advanceTimersByTime(4500);
    const finished = await duelRequest(student, { action: 'leave', tab: tab(1), matchId });
    expect(finished.practice).toBe(true);
    expect(localDuelActivity(student.id).find(result => result.winner === teacher.id)).toMatchObject({ practice: true });
    expect(await duelLosses(student.id)).toBe(0);
    expect(await duelWins(teacher.id)).toBe(0);
    expect((await duelRecords()).has(student.id)).toBe(false);
  });
});

describe('duel HTTP boundary', () => {
  const request = (body: unknown, extra: Record<string, string> = {}) => new Request('http://localhost:3000/api/duels', { method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body) });
  it('rejects unauthenticated and cross-origin mutations', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    expect((await POST(request({ action: 'join', tab: tab(0) }))).status).toBe(401);
    vi.mocked(getCurrentUser).mockResolvedValue(users[0]);
    expect((await POST(request({ action: 'join', tab: tab(0) }, { Origin: 'https://other.invalid' }))).status).toBe(403);
  });
  it('rejects malformed, oversized and incomplete commands before changing state', async () => {
    expect((await POST(request({ action: 'answer', tab: tab(0) }))).status).toBe(400);
    expect((await POST(request({ action: 'join', tab: '<invalid>' }))).status).toBe(400);
    expect((await POST(request({ action: 'join', tab: tab(0), padding: 'x'.repeat(13000) }))).status).toBe(413);
    expect(memory.__nihongoDuels).toBeUndefined();
  });
  it('returns private snapshots with no-store headers and enforces a persisted request budget', async () => {
    const response = await POST(request({ action: 'join', tab: tab(0) }, { Origin: 'http://localhost:3000' }));
    expect(response.status).toBe(200); expect(response.headers.get('Cache-Control')).toBe('no-store');
    // o limite vale para comandos que mudam algo; a consulta periódica não conta (e não grava quando nada mudou)
    for (let i = 0; i < 49; i++) await duelRequest(users[0], { action: 'cancel', tab: tab(0) });
    await expect(duelRequest(users[0], { action: 'cancel', tab: tab(0) })).rejects.toMatchObject({ status: 429 });
    for (let i = 0; i < 60; i++) await expect(duelRequest(users[0], { action: 'sync', tab: tab(0) })).resolves.toHaveProperty('queueSince');
    vi.advanceTimersByTime(10_001);
    await expect(duelRequest(users[0], { action: 'cancel', tab: tab(0) })).resolves.toHaveProperty('queueSince');
  });
});
