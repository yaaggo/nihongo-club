import { describe, expect, it } from 'vitest';
import { createModule, createCharacter, createWord, getContent, updateModule, updateCharacter, updateExercise, deleteModule } from '../repository';
import { getPersistedJourneyConfig, savePersistedJourneyConfig } from '@/lib/journey/config';

describe('administrative content', () => {
  it('creates a draft with its own complete journey and exercises', async () => {
    const createdModule = await createModule({ stage_id: 'hiragana', slug: 'test-draft', title: 'Teste', description: 'Teste', order_index: 20, is_available: true });
    expect(createdModule.is_available).toBe(false);
    const config = await getPersistedJourneyConfig(createdModule.id);
    expect(config.steps).toHaveLength(7);
    const content = await getContent();
    expect(content.EXERCISES.filter((e) => e.module_id === createdModule.id)).toHaveLength(4);
    expect(content.EXERCISES.find((e) => e.module_id === createdModule.id && e.exercise_type === 'mixed')?.question_count).toBe(56);
    const finalId = config.steps.find((step) => step.key === 'summit')!.exerciseId!;
    await expect(updateExercise(finalId, { question_count: 60 })).rejects.toThrow('no máximo 56');
    expect(config.steps.filter((s) => s.exerciseId).every((s) => content.EXERCISES.some((e) => e.id === s.exerciseId && e.module_id === createdModule.id))).toBe(true);
    await expect(updateModule(createdModule.id, { is_available: true })).rejects.toThrow('Complete');
    await createCharacter({ module_id: createdModule.id, japanese_character: 'あ', romaji: 'a', pronunciation: 'a', stroke_count: 3, order_index: 1 });
    await createWord({ module_id: createdModule.id, kana: 'あい', romaji: 'ai', meaning: 'amor' });
    expect((await updateModule(createdModule.id, { is_available: true }))?.is_available).toBe(true);
    await deleteModule(createdModule.id);
    expect((await getContent()).MODULES.find((m) => m.id === createdModule.id)?.is_available).toBe(false);
  });
  it('rejects malformed content and cross-module exercise references', async () => {
    await expect(updateCharacter('hiragana-a', { stroke_count: -1 })).rejects.toThrow();
    const config = await getPersistedJourneyConfig('hiragana-linha-k');
    config.steps[1].exerciseId = 'ex-hiragana-vowels-char-to-romaji';
    await expect(savePersistedJourneyConfig('hiragana-linha-k', config)).rejects.toThrow('pertencer');
    expect((await getPersistedJourneyConfig('hiragana-linha-k')).steps[1].exerciseId).toBe('ex-hiragana-k-char-romaji');
  });
  it('returns isolated snapshots rather than writable global arrays', async () => {
    const content = await getContent();
    content.MODULES[0].title = 'Mutação acidental';
    expect((await getContent()).MODULES[0].title).not.toBe('Mutação acidental');
  });
});
