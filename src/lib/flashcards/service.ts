import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { getUserJourneySnapshot } from '@/lib/journey/service';
import { isAdministrator } from '@/lib/auth/admin';
import { isTeacher } from '@/lib/auth/roles';
import { nextStat, statFromRow, type WordStat } from './srs';
import type { FlashWord } from './deck';
import { knowsModuleWords, type FlashModule } from './modules';
import { getProfileById, getUserById } from '@/lib/db';
import { isFlashAnswerCorrect, type FlashDirection } from './deck';
import { finalizeKana } from '@/lib/exercises/romaji-input';
import { RequestError } from '@/lib/http/request';

const local = globalThis as typeof globalThis & { __nihongoFlashcards?: Map<string, WordStat> };
const receipts = new Map<string, {userId:string;wordId:string;correct:boolean;stat:WordStat;roundId?:string;at:string}>();

export function localFlashcardActivity(userId: string) {
  return [...receipts.values()].filter((receipt) => receipt.userId === userId);
}

/**
 * Baralho dos flashcards: as palavras dos módulos que a pessoa já conhece (chegou à prática com ajuda do nível Palavras ou o concluiu,
 * `knowsModuleWords`) e a lista de módulos com palavras para o seletor (os ainda não vistos vêm com `unlocked: false`).
 * A conta administrativa e professores veem todas as palavras dos módulos publicados.
 */
export async function flashcardDeck(user: { id: string; username: string }): Promise<{ words: FlashWord[]; modules: FlashModule[] }> {
  const content = await getContent();
  const fullAccess = isAdministrator(user) || isTeacher(await getProfileById(user.id));
  const modules = content.MODULES.filter((module) => module.is_available && content.STAGES.some((stage) => stage.id === module.stage_id && stage.is_available)
    && content.WORDS.some((word) => word.module_id === module.id))
    .sort((a, b) => a.order_index - b.order_index);
  const snapshot=fullAccess?null:await getUserJourneySnapshot(user.id,content);
  const known=modules.map(module=>!snapshot||knowsModuleWords(snapshot.completed.get(module.id)??new Set(),[...(snapshot.stored.get(module.id)??[])]));
  const open = new Set(modules.filter((_, index) => known[index]).map((module) => module.id));
  // Ordem de aprendizado (módulo, depois a ordem da palavra dentro dele): as mais recentes ganham mais peso no sorteio da rodada.
  const moduleOrder = new Map(content.MODULES.map((module) => [module.id, module.order_index]));
  const learned = content.WORDS.filter((word) => open.has(word.module_id))
    .sort((a, b) => (moduleOrder.get(a.module_id) ?? 0) - (moduleOrder.get(b.module_id) ?? 0));
  const words = learned.map((word, index) => ({ id: word.id, kana: word.kana, romaji: word.romaji, meaning: word.meaning, aliases: word.aliases ?? [], moduleId: word.module_id, recency: learned.length > 1 ? index / (learned.length - 1) : 1 }));
  return {
    words,
    modules: modules.map((module) => ({ id: module.id, title: module.title, unlocked: open.has(module.id),
      kana: content.CHARACTERS.find((character) => character.module_id === module.id)?.japanese_character ?? '学',
      words: content.WORDS.filter((word) => word.module_id === module.id).length })),
  };
}

/** Palavras que entram nos flashcards (todas as dos módulos já vistos; ver `flashcardDeck`). */
export async function learnedWords(user: { id: string; username: string }): Promise<FlashWord[]> {
  return (await flashcardDeck(user)).words;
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
export async function recordFlashcardReview(userId: string, wordId: string, correct: boolean, reviewId?:string, roundId?:string): Promise<WordStat | null> {
  const content = await getContent();
  if (!content.WORDS.some((word) => word.id === wordId)) return null;
  if (supabase) {
    const { data, error } = await supabase.rpc(reviewId?'record_flashcard_review_once':'record_flashcard_review', { ...(reviewId?{p_id:reviewId}:{}), ...(reviewId && roundId ? {p_round_id:roundId} : {}),p_user_id: userId, p_word_id: wordId, p_correct: correct });
    if(error?.code==='23505')throw new RequestError('Esta resposta já foi registrada com outros dados.',409);
    if (error || !data) throw new Error('Não foi possível registrar a resposta.');
    return statFromRow(data as Record<string, unknown>);
  }
  const store = (local.__nihongoFlashcards ??= new Map());
  const saved=reviewId?receipts.get(reviewId):undefined;
  if(saved){
    if(saved.userId!==userId||saved.wordId!==wordId||saved.correct!==correct||(roundId && saved.roundId && roundId !== saved.roundId))throw new RequestError('Resposta já registrada.',409);
    saved.roundId ??= roundId;
    return structuredClone(saved.stat);
  }
  const key = `${userId}|${wordId}`;
  const stat = nextStat(store.get(key), correct, Date.now());
  store.set(key, stat);
  if(reviewId)receipts.set(reviewId,{userId,wordId,correct,stat:structuredClone(stat),roundId,at:new Date().toISOString()});
  return stat;
}

export async function gradeFlashcardReview(userId:string,review:{reviewId:string;wordId:string;direction:FlashDirection;value:string;roundId?:string;/** Nota do modo de confiança: grava como informada, sem conferir texto. */selfCorrect?:boolean}):Promise<WordStat|null>{
  const user=await getUserById(userId);
  if(!user)throw new RequestError('Não autorizado.',401);
  const content=await getContent();
  if(!content.WORDS.some(word=>word.id===review.wordId))return null;
  const word=(await learnedWords(user)).find(word=>word.id===review.wordId);
  if(!word)throw new RequestError('Esta palavra ainda não foi liberada.',403);
  const correct=review.selfCorrect!==undefined?review.selfCorrect:review.direction==='pt-ro'&&finalizeKana(review.value).trim()===word.kana||isFlashAnswerCorrect(word,review.direction,review.value);
  return recordFlashcardReview(userId,review.wordId,correct,review.reviewId,review.roundId);
}
