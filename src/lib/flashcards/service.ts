import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { getCompletedSteps } from '@/lib/journey/service';
import { isAdministrator } from '@/lib/auth/admin';
import { nextStat, statFromRow, type WordStat } from './srs';
import type { FlashWord } from './deck';

const local = globalThis as typeof globalThis & { __nihongoFlashcards?: Map<string, WordStat> };

/**
 * Palavras que entram nos flashcards: só as dos módulos em que a pessoa já concluiu o nível **Palavras**
 * (a conta administrativa vê todas as dos módulos publicados).
 */
export async function learnedWords(user: { id: string; username: string }): Promise<FlashWord[]> {
  const content = await getContent();
  const admin = isAdministrator(user);
  const modules = content.MODULES.filter((module) => module.is_available && content.STAGES.some((stage) => stage.id === module.stage_id && stage.is_available));
  const finished = await Promise.all(modules.map(async (module) => admin || (await getCompletedSteps(user.id, module.id)).has('words')));
  const open = new Set(modules.filter((_, index) => finished[index]).map((module) => module.id));
  // Ordem de aprendizado (módulo, depois a ordem da palavra dentro dele): as mais recentes ganham mais peso no sorteio da rodada.
  const moduleOrder = new Map(content.MODULES.map((module) => [module.id, module.order_index]));
  const learned = content.WORDS.filter((word) => open.has(word.module_id))
    .sort((a, b) => (moduleOrder.get(a.module_id) ?? 0) - (moduleOrder.get(b.module_id) ?? 0));
  return learned.map((word, index) => ({ id: word.id, kana: word.kana, romaji: word.romaji, meaning: word.meaning, aliases: word.aliases ?? [], recency: learned.length > 1 ? index / (learned.length - 1) : 1 }));
}

/** Estatísticas de repetição da pessoa, por palavra. Nunca derruba a tela: sem a migração aplicada, devolve vazio. */
export async function flashcardStats(userId: string): Promise<Record<string, WordStat>> {
  try {
    if (supabase) {
      const { data, error } = await supabase.from('word_flashcard_stats').select('*').eq('user_id', userId).limit(5000);
      if (error || !data) return {};
      return Object.fromEntries(data.map((row) => [row.word_id as string, statFromRow(row)]));
    }
    const prefix = `${userId}|`;
    return Object.fromEntries([...(local.__nihongoFlashcards ?? new Map()).entries()].filter(([key]) => key.startsWith(prefix)).map(([key, stat]) => [key.slice(prefix.length), stat]));
  } catch { return {}; }
}

/** Registra a primeira tentativa de uma palavra na rodada. Devolve as estatísticas novas ou null se a palavra não existe. */
export async function recordFlashcardReview(userId: string, wordId: string, correct: boolean): Promise<WordStat | null> {
  const content = await getContent();
  if (!content.WORDS.some((word) => word.id === wordId)) return null;
  if (supabase) {
    const { data, error } = await supabase.rpc('record_flashcard_review', { p_user_id: userId, p_word_id: wordId, p_correct: correct });
    if (error || !data) throw new Error('Não foi possível registrar a resposta.');
    return statFromRow(data as Record<string, unknown>);
  }
  const store = (local.__nihongoFlashcards ??= new Map());
  const key = `${userId}|${wordId}`;
  const stat = nextStat(store.get(key), correct, Date.now());
  store.set(key, stat);
  return stat;
}
