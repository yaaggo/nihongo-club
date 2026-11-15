import { describe, it, expect } from 'vitest';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep, setAccountRole } from '@/lib/db';
import { getCompletedSteps, isChallengeUnlocked, isModuleUnlocked, isStepUnlocked, isExerciseUnlocked, completeStep } from '../service';
import { flashcardDeck } from '@/lib/flashcards/service';
import { getProfileOverview } from '@/lib/profile/service';
import { canComplete, getJourneySteps } from '../steps';

describe('module access boundaries', () => {
  it('rejects K at every entry point even if K has old progress', async () => {
    const user = await createUser('locked_k_regression', 'hash', 'Aluno');
    await storeStep(user.id, 'hiragana-linha-k', 'learn');
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(false);
    expect(await isStepUnlocked(user.id, 'hiragana-linha-k', 'learn')).toBe(false);
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-k-char-romaji')).toBe(false);
    expect(await completeStep(user.id, 'hiragana-linha-k', 'learn')).toEqual({ ok: false, reason: 'locked' });
  });
  it('requires a successful final vowel attempt, not just any completed attempt', async () => {
    const user = await createUser('final_vowel_guard', 'hash', 'Aluno');
    let attempt = await startExerciseAttempt(user.id, 'ex-hiragana-vowels-final');
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(false);
    await finishExerciseAttempt(attempt.id, user.id, 11, 1);
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(false);
    attempt = await startExerciseAttempt(user.id, 'ex-hiragana-vowels-final');
    await finishExerciseAttempt(attempt.id, user.id, 12, 0);
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(true);
    expect(await isStepUnlocked(user.id, 'hiragana-linha-k', 'learn')).toBe(true);
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-k-char-romaji')).toBe(false);
  });
  it('does not unlock missing content or missing steps', async () => {
    const user = await createUser('unknown_module_guard', 'hash', 'Aluno');
    expect(await isModuleUnlocked(user.id, 'missing')).toBe(false);
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-s')).toBe(false);
    expect(canComplete(new Set(), 'missing')).toBe(false);
    expect(canComplete(new Set(), 'missing', true)).toBe(false);
  });
  it('grants teachers the published curriculum without creating progress, and revokes access after demotion', async () => {
    const user = await createUser('teacher_module_access', 'hash', 'Professora');
    await setAccountRole(user.id, 'teacher');
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(true);
    expect(await isStepUnlocked(user.id, 'hiragana-linha-k', 'words')).toBe(true);
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-k-char-romaji')).toBe(true);
    expect(await isChallengeUnlocked(user.id, 'challenge-linha-k-tempo')).toBe(true);
    expect(await isModuleUnlocked(user.id, 'missing')).toBe(false);
    expect(await isStepUnlocked(user.id, 'hiragana-linha-k', 'missing')).toBe(false);
    expect(await getCompletedSteps(user.id, 'hiragana-linha-k')).toEqual(new Set());
    expect((await flashcardDeck(user)).modules).toContainEqual(expect.objectContaining({ id: 'hiragana-linha-k', unlocked: true }));
    const overview = await getProfileOverview(user.id);
    expect(overview!.completedModules).toBeGreaterThan(0);
    expect(overview!.completedModules).toBe(overview!.totalModules);
    expect(overview!.position).toBeNull();

    await setAccountRole(user.id, 'student');
    expect(await isModuleUnlocked(user.id, 'hiragana-linha-k')).toBe(false);
    expect((await getProfileOverview(user.id))!.completedModules).toBe(0);
  });
  it('shares layout coordinates while keeping exercises module-specific', () => {
    const vowels = getJourneySteps('hiragana-vogais');
    const k = getJourneySteps('hiragana-linha-k');
    expect(k.map((s) => s.coords)).toEqual(vowels.map((s) => s.coords));
    expect(k.at(-1)?.exerciseId).not.toBe(vowels.at(-1)?.exerciseId);
  });
});
