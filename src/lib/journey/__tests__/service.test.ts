import { describe, it, expect } from 'vitest';
import { createUser, getStoredSteps, startExerciseAttempt, finishExerciseAttempt, saveWritingDrawing, getWritingDrawings, deleteWritingDrawings } from '@/lib/db';
import { CHARACTERS } from '@/lib/content/data';
import { getCompletedSteps, completeStep, isExerciseUnlocked, isChallengeUnlocked } from '../service';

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
    const PHASES = ['trace', 'copy', 'memory'] as const;
    const vowels = CHARACTERS.filter((c) => c.module_id === MODULE);

    async function readyForWriting(name: string) {
      const id = await newUser(name);
      await completeStep(id, MODULE, 'learn');
      await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 0);
      return id;
    }

    async function draw(userId: string, count: number, phases: readonly (typeof PHASES)[number][] = PHASES) {
      for (const c of vowels.slice(0, count)) {
        for (const phase of phases) {
          await saveWritingDrawing(userId, MODULE, { character_id: c.id, phase, svg: '<svg></svg>', stroke_count: c.stroke_count ?? 1 });
        }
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

    it('refuses writing when one phase is missing', async () => {
      const id = await readyForWriting('escrita_fase');
      await draw(id, 5, ['trace', 'copy']);
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });

    it('refuses writing when a phase was saved with an empty board', async () => {
      const id = await readyForWriting('escrita_vazia');
      await draw(id, 5);
      const first = vowels[0];
      await saveWritingDrawing(id, MODULE, { character_id: first.id, phase: 'memory', svg: '<svg></svg>', stroke_count: 0 });
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });

    it('accepts any number of strokes: the drawing is free', async () => {
      const id = await readyForWriting('escrita_livre');
      await draw(id, 5);
      const first = vowels[0];
      await saveWritingDrawing(id, MODULE, { character_id: first.id, phase: 'memory', svg: '<svg></svg>', stroke_count: 1 });
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: true });
    });

    it('words_tutorial (chegou à prática com ajuda) só grava quando o nível Palavras está aberto', async () => {
      const id = await readyForWriting('palavras_vistas');
      expect(await completeStep(id, MODULE, 'words_tutorial')).toEqual({ ok: false, reason: 'locked' });
      await draw(id, 5);
      await completeStep(id, MODULE, 'writing');
      await finishExercise(id, 'ex-hiragana-vowels-romaji-to-char', 0);
      expect(await completeStep(id, MODULE, 'words_tutorial')).toEqual({ ok: true });
      expect(await getStoredSteps(id, MODULE)).toContain('words_tutorial');
      expect((await getCompletedSteps(id, MODULE)).has('words')).toBe(false);
    });

    it('accepts writing with all five characters in all three phases', async () => {
      const id = await readyForWriting('escrita_ok');
      await draw(id, 5);
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: true });
    });

    it('replaces a drawing saved twice for the same character and phase', async () => {
      const id = await newUser('escrita_dupla');
      const c = vowels[0];
      await saveWritingDrawing(id, MODULE, { character_id: c.id, phase: 'trace', svg: '<svg>1</svg>', stroke_count: 1 });
      await saveWritingDrawing(id, MODULE, { character_id: c.id, phase: 'trace', svg: '<svg>2</svg>', stroke_count: 3 });
      const all = await getWritingDrawings(id, MODULE);
      expect(all).toHaveLength(1);
      expect(all[0].stroke_count).toBe(3);
    });

    it('deletes every phase of one character and breaks completion', async () => {
      const id = await readyForWriting('escrita_refazer');
      await draw(id, 5);
      await deleteWritingDrawings(id, MODULE, vowels[1].id);
      const left = await getWritingDrawings(id, MODULE);
      expect(left.some((d) => d.character_id === vowels[1].id)).toBe(false);
      expect(left).toHaveLength(12);
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: false, reason: 'incomplete' });
    });
  });

  describe('exercise unlock guard', () => {
    it('keeps journey exercises locked until the previous steps are done', async () => {
      const id = await newUser('guarda_ex');
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-final')).toBe(false);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-char-to-romaji')).toBe(false);
      await completeStep(id, MODULE, 'learn');
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-char-to-romaji')).toBe(true);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-final')).toBe(false);
    });

    it('does not show the summit as done for a user who only did it long ago', async () => {
      const id = await newUser('guarda_legado');
      await finishExercise(id, 'ex-hiragana-vowels-final', 0);
      const done = await getCompletedSteps(id, MODULE);
      expect(done.has('summit')).toBe(true);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-final')).toBe(false);
    });

    it('rejects unknown exercises', async () => {
      const id = await newUser('guarda_livre');
      expect(await isExerciseUnlocked(id, 'qualquer-outro-exercicio')).toBe(false);
    });
  });

  describe('time mode unlock', () => {
    const PHASES = ['trace', 'copy', 'memory'] as const;

    it('stays locked until the final challenge is done, and only guards the time mode', async () => {
      const id = await newUser('tempo_bloqueado');
      expect(await isChallengeUnlocked(id, 'challenge-vogais-tempo')).toBe(false);
      expect(await isChallengeUnlocked(id, 'challenge-hiragana')).toBe(true);
    });

    it('unlocks after the whole journey is finished', async () => {
      const id = await newUser('tempo_liberado');
      await completeStep(id, MODULE, 'learn');
      await finishExercise(id, 'ex-hiragana-vowels-char-to-romaji', 0);
      for (const c of CHARACTERS.filter((ch) => ch.module_id === MODULE)) {
        for (const phase of PHASES) {
          await saveWritingDrawing(id, MODULE, { character_id: c.id, phase, svg: '<svg></svg>', stroke_count: c.stroke_count ?? 1 });
        }
      }
      expect(await completeStep(id, MODULE, 'writing')).toEqual({ ok: true });
      await finishExercise(id, 'ex-hiragana-vowels-romaji-to-char', 0);
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-words-speedrun')).toBe(false);
      expect(await completeStep(id, MODULE, 'words')).toEqual({ ok: true });
      expect(await isExerciseUnlocked(id, 'ex-hiragana-vowels-words-speedrun')).toBe(true);
      for (const ex of ['ex-hiragana-vowels-words-speedrun', 'ex-hiragana-vowels-final']) {
        await finishExercise(id, ex, 0);
      }
      expect(await isChallengeUnlocked(id, 'challenge-vogais-tempo')).toBe(true);
    });
  });
});
