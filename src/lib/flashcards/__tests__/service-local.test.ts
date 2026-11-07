// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { localDb } from '@/lib/db';
import { WORDS } from '@/lib/content/data';
import { flashcardStats, learnedWords, recordFlashcardReview } from '../service';

const now = '2026-11-07T12:00:00.000Z';
let n = 0;
function player(username?: string) {
  const id = `flash-${++n}`, name = username ?? `flash${n}`;
  localDb.users.set(id, { id, username: name, password_hash: 'x', internal_email: `${id}@local.invalid`, created_at: now, updated_at: now });
  localDb.profiles.set(id, { id, username: name, display_name: name, avatar_url: null, created_at: now, updated_at: now });
  return { id, username: name };
}
const wordsOf = (moduleId: string) => WORDS.filter((word) => word.module_id === moduleId);

describe('palavras dos flashcards (modo local)', () => {
  it('sem concluir o nível Palavras de nenhum módulo, não há cartas', async () => {
    expect(await learnedWords(player())).toEqual([]);
  });
  it('só entram as palavras dos módulos em que o nível Palavras foi concluído', async () => {
    const user = player();
    localDb.stepProgress.add(`${user.id}|hiragana-vogais|words`);
    const learned = await learnedWords(user);
    expect(learned.map((word) => word.id).sort()).toEqual(wordsOf('hiragana-vogais').map((word) => word.id).sort());
    expect(learned.length).toBeGreaterThan(0);
    expect(learned[0]).toEqual(expect.objectContaining({ id: expect.any(String), kana: expect.any(String), romaji: expect.any(String), meaning: expect.any(String), aliases: expect.any(Array) }));
    localDb.stepProgress.add(`${user.id}|hiragana-linha-k|words`);
    expect((await learnedWords(user)).length).toBe(wordsOf('hiragana-vogais').length + wordsOf('hiragana-linha-k').length);
  });
  it('estudar só o tutorial (outra etapa) não libera as palavras', async () => {
    const user = player();
    localDb.stepProgress.add(`${user.id}|hiragana-vogais|learn`);
    expect(await learnedWords(user)).toEqual([]);
  });
  it('a conta administrativa vê as palavras de todos os módulos publicados', async () => {
    const admin = player('admin');
    const learned = await learnedWords(admin);
    expect(learned.length).toBeGreaterThan(wordsOf('hiragana-vogais').length);
  });
});

describe('estatísticas de repetição (modo local)', () => {
  it('registra a primeira resposta, acumula e separa as pessoas', async () => {
    const [a, b] = [player(), player()];
    const word = wordsOf('hiragana-vogais')[0].id;
    expect(await flashcardStats(a.id)).toEqual({});
    const first = await recordFlashcardReview(a.id, word, true);
    expect(first).toMatchObject({ seen: 1, correct: 1, box: 1 });
    const second = await recordFlashcardReview(a.id, word, false);
    expect(second).toMatchObject({ seen: 2, correct: 1, wrong: 1, streak: 0, box: 0 });
    expect((await flashcardStats(a.id))[word]).toMatchObject({ seen: 2, wrong: 1 });
    expect(await flashcardStats(b.id)).toEqual({});
  });
  it('palavra que não existe não é registrada', async () => {
    expect(await recordFlashcardReview(player().id, 'palavra-que-nao-existe', true)).toBeNull();
  });
});
