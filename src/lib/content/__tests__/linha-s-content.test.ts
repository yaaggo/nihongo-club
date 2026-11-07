import { describe, it, expect } from 'vitest';
import { finalMaxErrors } from '@/lib/journey/pass';
import { MODULES, CHARACTERS, WORDS, EXERCISES, STAGE_CHALLENGES } from '../data';
import { CHARACTER_EXAMPLES } from '../examples';
import { getJourneySteps } from '@/lib/journey/steps';
import { getCumulativeCharacters, getCumulativeWords, generateExerciseQuestions } from '@/lib/exercises/generator';
import { createUser, startExerciseAttempt, finishExerciseAttempt, saveWritingDrawing } from '@/lib/db';
import { isModuleUnlocked, isExerciseUnlocked, isChallengeUnlocked, completeStep } from '@/lib/journey/service';

const moduleId = 'hiragana-linha-s';
const chars = CHARACTERS.filter((c) => c.module_id === moduleId);
const words = WORDS.filter((w) => w.module_id === moduleId);
const steps = getJourneySteps(moduleId);

describe('Linha S curriculum and access', () => {
  it('publishes ordered sa/shi/su/se/so with writing guidance and cumulative examples', () => {
    expect(MODULES.find((m) => m.id === moduleId)).toMatchObject({ is_available: true, order_index: 3 });
    expect(chars.map((c) => [c.japanese_character, c.romaji, c.stroke_count])).toEqual([
      ['さ', 'sa', 3], ['し', 'shi', 1], ['す', 'su', 2], ['せ', 'se', 3], ['そ', 'so', 1],
    ]);
    for (const char of chars) {
      expect(char.mnemonic).toBeTruthy();
      expect(char.pronunciation).toBeTruthy();
      for (const example of CHARACTER_EXAMPLES[char.japanese_character]) {
        expect(example.kana).toMatch(/^[あいうえおかきくけこさしすせそ]+$/);
      }
    }
  });
  it('adds 20 words, including four pure S words and repeated kana, without future characters', () => {
    expect(words).toHaveLength(20);
    expect(words.filter((w) => /^[さしすせそ]+$/.test(w.kana))).toHaveLength(4);
    for (const word of words) {
      expect(word.kana).toMatch(/^[あいうえおかきくけこさしすせそ]+$/);
      expect(word.kana).toMatch(/[さしすせそ]/);
      expect(word.aliases?.length).toBeGreaterThan(0);
    }
    expect(words.find((w) => w.romaji === 'oishii')?.kana).toBe('おいしい');
    expect(getCumulativeCharacters(moduleId)).toHaveLength(15);
    expect(getCumulativeWords(moduleId)).toHaveLength(42);
    expect(getCumulativeCharacters('hiragana-linha-k')).toHaveLength(10);
  });
  it('connects seven steps, progressive 48-question final and 60-second bonus mode', () => {
    expect(steps.map((s) => s.key)).toEqual(['learn','questions','writing','romaji','words','words_speedrun','summit']);
    expect(steps.map((s) => s.coords)).toEqual(getJourneySteps().map((s) => s.coords));
    expect(EXERCISES.filter((e) => e.module_id === moduleId).map((e) => e.question_count)).toEqual([12,12,24,48]);
    expect(STAGE_CHALLENGES.find((c) => c.id === 'challenge-linha-s-tempo')).toMatchObject({ time_limit_ms: 60000, max_errors: 1 });
    const questions = generateExerciseQuestions('mixed', 48, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { profile: 'progressive', currentModuleId: moduleId });
    expect(questions).toHaveLength(48);
    expect(new Set(questions.map((q) => q.difficulty))).toEqual(new Set([1,2,3,4]));
    expect(new Set(questions.map((q) => q.format)).size).toBeGreaterThan(2);
  });
  it('requires both earlier finals and all S steps before opening its timed challenge', async () => {
    const user = await createUser('s_journey_integration', 'hash', 'Aluno S');
    const finish = async (exerciseId: string, errors = 0) => {
      const count = EXERCISES.find((e) => e.id === exerciseId)!.question_count;
      const attempt = await startExerciseAttempt(user.id, exerciseId);
      await finishExerciseAttempt(attempt.id, user.id, count - errors, errors);
    };
    expect(await isModuleUnlocked(user.id, moduleId)).toBe(false);
    await finish('ex-hiragana-vowels-final');
    const allowed = finalMaxErrors(EXERCISES.find((e) => e.id === 'ex-hiragana-k-final')!.question_count);   // o final aprova com 90%
    await finish('ex-hiragana-k-final', allowed + 1);
    expect(await isModuleUnlocked(user.id, moduleId)).toBe(false);
    await finish('ex-hiragana-k-final', allowed);
    expect(await isModuleUnlocked(user.id, moduleId)).toBe(true);
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-s-char-romaji')).toBe(false);
    expect(await completeStep(user.id, moduleId, 'learn')).toEqual({ ok: true });
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-s-char-romaji')).toBe(true);
    await finish('ex-hiragana-s-char-romaji');
    expect(await completeStep(user.id, moduleId, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    for (const char of chars) for (const phase of ['trace','copy','memory'] as const) {
      await saveWritingDrawing(user.id, moduleId, { character_id: char.id, phase, svg: '<svg></svg>', stroke_count: char.stroke_count! });
    }
    expect(await completeStep(user.id, moduleId, 'writing')).toEqual({ ok: true });
    await finish('ex-hiragana-s-romaji-char');
    expect(await completeStep(user.id, moduleId, 'words')).toEqual({ ok: true });
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-s-final')).toBe(false);
    await finish('ex-hiragana-s-words-speedrun');
    expect(await isExerciseUnlocked(user.id, 'ex-hiragana-s-final')).toBe(true);
    expect(await isChallengeUnlocked(user.id, 'challenge-linha-s-tempo')).toBe(false);
    await finish('ex-hiragana-s-final');
    expect(await isChallengeUnlocked(user.id, 'challenge-linha-s-tempo')).toBe(true);
  });
});
