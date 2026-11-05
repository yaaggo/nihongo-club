import { Character, Word } from '@/types';
import { generateExerciseQuestions, toClientQuestion, type ClientQuestion } from '@/lib/exercises/generator';

export interface WordPart {
  kana: string;
  romaji: string;
}

/** Quebra a palavra em hiraganas, cada um com o som que representa. */
export function breakdownWord(word: Word, characters: Character[]): WordPart[] {
  const sound = new Map(characters.map((c) => [c.japanese_character, c.romaji]));
  return [...word.kana].map((kana) => ({ kana, romaji: sound.get(kana) ?? '' }));
}

export interface GuidedItem {
  kind: 'build' | 'meaning' | 'exercise';
  word: Word;
  /** Peças (build) ou alternativas (meaning), embaralhadas. */
  options: string[];
  /** Resposta certa: a palavra em hiragana (build) ou o significado (meaning). */
  answer: string;
  question?: ClientQuestion;
  accepted?: string[];
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Prática guiada depois de apresentar as palavras: primeiro monta cada palavra com o modelo
 * à vista, depois avança pelos quatro níveis com os mesmos formatos do treino cronometrado.
 */
export function buildGuidedItems(words: Word[], characters: Character[]): GuidedItem[] {
  const allKana = characters.map((c) => c.japanese_character);

  const builds: GuidedItem[] = words.map((word) => {
    const used = new Set([...word.kana]);
    const extras = shuffle(allKana.filter((k) => !used.has(k))).slice(0, 2);
    return { kind: 'build', word, options: shuffle([...word.kana, ...extras]), answer: word.kana };
  });

  if (!words.length) return [];
  const practice: GuidedItem[] = generateExerciseQuestions('word', Math.max(12, words.length), characters, words, { profile: 'progressive', connections: false }).map((question) => ({
    kind: 'exercise', word: words.find((word) => question.id.endsWith(`_${word.id}`))!,
    options: question.options, answer: question.correctAnswer, accepted: question.accepted,
    question: toClientQuestion(question),
  }));
  return [...builds, ...practice];
}
