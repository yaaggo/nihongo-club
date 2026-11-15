import { Character, Word } from '@/types';
import { generateExerciseQuestions, toClientQuestion, type ClientQuestion } from '@/lib/exercises/generator';
import { splitKana } from '@/lib/exercises/kana';

export interface WordPart {
  kana: string;
  romaji: string;
}

/** Quebra a palavra em hiraganas, cada um com o som que representa. */
export function breakdownWord(word: Word, characters: Character[]): WordPart[] {
  const sound = new Map(characters.map((c) => [c.japanese_character, c.romaji]));
  const parts = splitKana(word.kana, [...sound.keys()]).map((kana) => ({ kana, romaji: sound.get(kana) ?? '' }));
  // っ não tem som próprio: dobra a consoante seguinte (きって = ki-t-te; antes de ch vira t, como em まっちゃ).
  parts.forEach((part, index) => {
    if (part.kana !== 'っ') return;
    const next = parts[index + 1]?.romaji ?? '';
    part.romaji = next.startsWith('ch') ? 't' : next[0] ?? '';
  });
  // は final lido como wa: partícula que ficou no cumprimento (こんにちは = konnichiwa).
  const last = parts.at(-1);
  if (last && parts.length > 1 && last.kana === 'は' && word.romaji.endsWith('wa')) last.romaji = 'wa';
  return parts;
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
    const units = splitKana(word.kana, allKana);
    const used = new Set(units);
    const extras = shuffle(allKana.filter((k) => !used.has(k))).slice(0, 2);
    return { kind: 'build', word, options: shuffle([...units, ...extras]), answer: word.kana };
  });

  if (!words.length) return [];
  const practice: GuidedItem[] = generateExerciseQuestions('word', Math.max(12, words.length), characters, words, { profile: 'progressive', connections: false }).map((question) => ({
    kind: 'exercise', word: words.find((word) => question.id.endsWith(`_${word.id}`))!,
    options: question.options, answer: question.correctAnswer, accepted: question.accepted,
    question: toClientQuestion(question),
  }));
  return [...builds, ...practice];
}
