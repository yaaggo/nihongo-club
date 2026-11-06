import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JOURNEY_STEPS } from '../steps';
const state = vi.hoisted(() => ({ done: new Set<string>() }));
vi.mock('@/lib/db/client', () => ({ supabase: null }));
vi.mock('@/lib/db', () => ({ getUserById: async () => ({ username: 'student' }), getProfileById: async () => ({ role: 'student' }) }));
vi.mock('@/lib/content/repository', () => ({ getContent: async () => ({
  MODULES: [{ id: 'hiragana-vogais', title: 'Vogais', stage_id: 'hiragana', is_available: true }],
  STAGES: [{ id: 'hiragana', slug: 'hiragana', title: 'Hiragana', is_available: true }],
  CHARACTERS: [{ module_id: 'hiragana-vogais', japanese_character: 'あ', order_index: 1 }],
}) }));
vi.mock('../config', () => ({ getPersistedJourneyConfig: async () => ({ steps: JOURNEY_STEPS }) }));
vi.mock('../service', () => ({ getCompletedSteps: async () => new Set(state.done) }));
import { captureCompletion, buildCompletion } from '../completion-service';
beforeEach(() => state.done.clear());
describe('Completion receipt', () => {
  it('reports only newly earned points, and no duplicate reward on replay', async () => {
    state.done.add('learn');
    const before = await captureCompletion('student', 'hiragana-vogais');
    state.done.add('questions');
    const result = await buildCompletion('student', 'hiragana-vogais', 'questions', before);
    expect(result).toMatchObject({ awardedRp: 15, character: 'あ', nextHref: '/stage/hiragana/module/hiragana-vogais/write' });
    expect(result?.steps.find((step) => step.key === 'questions')).toMatchObject({ wasCompleted: false, completed: true });
    const replay = await buildCompletion('student', 'hiragana-vogais', 'questions', await captureCompletion('student', 'hiragana-vogais'));
    expect(replay?.awardedRp).toBe(0);
  });
  it('includes the module bonus only when completing the entire module', async () => {
    JOURNEY_STEPS.slice(0, -1).forEach((step) => state.done.add(step.key));
    const before = await captureCompletion('student', 'hiragana-vogais');
    state.done.add('summit');
    expect(await buildCompletion('student', 'hiragana-vogais', 'summit', before)).toMatchObject({ awardedRp: 55, moduleBonusRp: 20 });
  });
  it('keeps progress unchanged and gives no RP for an unsuccessful attempt', async () => {
    state.done.add('learn');
    const before = await captureCompletion('student', 'hiragana-vogais');
    const result = await buildCompletion('student', 'hiragana-vogais', 'questions', before);
    expect(result?.awardedRp).toBe(0);
    expect(result?.steps.find((step) => step.key === 'questions')).toMatchObject({ wasCompleted: false, completed: false });
  });
});
