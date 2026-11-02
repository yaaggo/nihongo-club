import { describe, it, expect } from 'vitest';
import { createUser, startExerciseAttempt, finishExerciseAttempt, saveWritingDrawing, getWritingDrawings } from '@/lib/db';
import { CHARACTERS } from '@/lib/content/data';
import { getCompletedSteps, completeStep } from '../service';

const MODULE = 'hiragana-vogais';

async function newUser(name: string) {
  const profile = await createUser(name, 'hash', name);
  return profile.id;
}

async function finishExercise(userId: string, exerciseId: string, wrong: number) {
  const attempt = await startExerciseAttempt(userId, exerciseId);
  await finishExerciseAttempt(attempt.id, userId, 5 - wrong, wrong);
}

describe('journey service', () => {
  it('starts with no completed steps', async () => {
    const id = await newUser('jornada_vazio');
    expect((await getCompletedSteps(id, MODULE)).size).toBe(0);
  });

  it('refuses to complete a locked step', async () => {
    const id = await newUser('jornada_locked');
    expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'locked' });
  });

  it('completes learn and is idempotent', async () => {
    const id = await newUser('jornada_learn');
    expect(await completeStep(id, MODULE, 'learn')).toEqual({ ok: true });
    expect(await completeStep(id, MODULE, 'learn')).toEqual({ ok: true });
    expect((await getCompletedSteps(id, MODULE)).has('learn')).toBe(true);
  });

  it('does not let the client declare exercise steps', async () => {
    const id = await newUser('jornada_manual');
    await completeStep(id, MODULE, 'learn');
    expect(await completeStep(id, MODULE, 'questions')).toEqual({ ok: false, reason: 'not_manual' });
  });

  it('derives an exercise step from a 0-error attempt', async () => {
    const id = await newUser('jornada_zero');
    await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 0);
    expect((await getCompletedSteps(id, MODULE)).has('questions')).toBe(true);
  });

  it('does not complete an exercise step when the attempt has errors', async () => {
    const id = await newUser('jornada_erros');
    await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 1);
    expect((await getCompletedSteps(id, MODULE)).has('questions')).toBe(false);
  });

  describe('writing step', () => {
    async function readyForWriting(name: string) {
      const id = await newUser(name);
      await completeStep(id, MODULE, 'learn');
      await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 0);
      return id;
    }
    const vowels = CHARACTERS.filter((c) => c.module_id === MODULE);

    async function draw(userId: string, count: number, delta = 0) {
      for (const c of vowels.slice(0, count)) {
        const strokes = (c.stroke_count ?? 1) + delta;
        await saveWritingDrawing(userId, MODULE, { character_id: c.id, svg: '<svg></svg>', stroke_count: strokes });
      }
    }

    it('refuses writing without drawings', async () => {
      const id = await readyForWriting('escrita_sem');
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });

    it('refuses writing with only four of five characters', async () => {
      const id = await readyForWriting('escrita_quatro');
      await draw(id, 4);
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });

    it('refuses writing when a character has too few strokes', async () => {
      const id = await readyForWriting('escrita_poucos');
      await draw(id, 5);
      const first = vowels[0];
      await saveWritingDrawing(id, MODULE, { character_id: first.id, svg: '<svg></svg>', stroke_count: (first.stroke_count ?? 1) - 1 });
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });

    it('accepts writing with all five drawn enough', async () => {
      const id = await readyForWriting('escrita_ok');
      await draw(id, 5);
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: true });
    });

    it('replaces a drawing saved twice for the same character', async () => {
      const id = await newUser('escrita_dupla');
      const c = vowels[0];
      await saveWritingDrawing(id, MODULE, { character_id: c.id, svg: '<svg>1</svg>', stroke_count: 1 });
      await saveWritingDrawing(id, MODULE, { character_id: c.id, svg: '<svg>2</svg>', stroke_count: 3 });
      const all = await getWritingDrawings(id, MODULE);
      expect(all).toHaveLength(1);
      expect(all[0].stroke_count).toBe(3);
    });
  });
});
