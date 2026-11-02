import { Character, Word } from '@/types';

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
  kind: 'build' | 'meaning';
  word: Word;
  /** Peças (build) ou alternativas (meaning), embaralhadas. */
  options: string[];
  /** Resposta certa: a palavra em hiragana (build) ou o significado (meaning). */
  answer: string;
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
 * à vista, depois escolhe o significado de cada uma sem ajuda.
 */
export function buildGuidedItems(words: Word[], characters: Character[]): GuidedItem[] {
  const allKana = characters.map((c) => c.japanese_character);

  const builds: GuidedItem[] = words.map((word) => {
    const used = new Set([...word.kana]);
    const extras = shuffle(allKana.filter((k) => !used.has(k))).slice(0, 2);
    return { kind: 'build', word, options: shuffle([...word.kana, ...extras]), answer: word.kana };
  });

  const meanings: GuidedItem[] = words.map((word) => {
    const others = shuffle(words.filter((w) => w.id !== word.id).map((w) => w.meaning)).slice(0, 3);
    return { kind: 'meaning', word, options: shuffle([word.meaning, ...others]), answer: word.meaning };
  });

  return [...builds, ...shuffle(meanings)];
}
