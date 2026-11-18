import { finalizeKana, romajiToKana } from '@/lib/exercises/romaji-input';

export type KanaTypeWord = { hiragana: string; romaji: string };
export type KanaTypeScript = keyof KanaTypeWord;
export type KanaTypeMode = 'time' | 'words';
export type KanaTypeAmount = 10 | 25 | 'all';
export type KanaTypeDuration = 10 | 20 | 30;

export const KANA_TYPE_LOOKAHEAD = 96;

export function kanaTypeBank(words: readonly { kana: string; romaji: string }[]): KanaTypeWord[] {
  const bank = new Map<string, KanaTypeWord>();
  for (const word of words) {
    const hiragana = word.kana.normalize('NFC').trim();
    const romaji = word.romaji.normalize('NFKC').toLowerCase().trim().replaceAll('’', "'");
    if (!/^[ぁ-ゖ]+$/.test(hiragana) || !/^[a-z'-]+$/.test(romaji)) continue;
    if (!bank.has(hiragana)) bank.set(hiragana, { hiragana, romaji });
  }
  return [...bank.values()];
}

export function shuffleKanaTypeWords(words: readonly KanaTypeWord[], avoidFirst?: KanaTypeWord): KanaTypeWord[] {
  const shuffled = [...words];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  if (shuffled.length > 1 && shuffled[0].hiragana === avoidFirst?.hiragana) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

/** Completes the current pass through the bank before drawing another shuffled pass. */
export function extendKanaTypeDeck(deck: KanaTypeWord[], bank: readonly KanaTypeWord[], length: number): KanaTypeWord[] {
  if (!bank.length || deck.length >= length) return deck;
  const next = [...deck];
  while (next.length < length) {
    next.push(...shuffleKanaTypeWords(bank, next.at(-1)));
  }
  return next;
}

export function kanaTypeInput(raw: string, word: KanaTypeWord, script: KanaTypeScript, complete: boolean) {
  if (script === 'romaji') return raw;
  // Some course readings are phonetic, such as konnichiwa for こんにちは.
  if (raw === word.romaji) return word.hiragana;
  return complete ? finalizeKana(raw) : romajiToKana(raw);
}

export function kanaTypeResult(text: string, words: readonly KanaTypeWord[], script: KanaTypeScript) {
  let correct = 0;
  let total = 0;
  let rightWords = 0;
  const parts = text.split(' ');
  parts.forEach((raw, index) => {
    const word = words[index];
    if (!word || !raw) return;
    const target = word[script];
    const value = kanaTypeInput(raw, word, script, true);
    if (value === target) rightWords++;
    const submitted = index < parts.length - 1;
    total += submitted ? Math.max(target.length, value.length) : value.length;
    for (let letter = 0; letter < value.length; letter++) {
      if (value[letter] === target[letter]) correct++;
    }
  });
  return { correct, accuracy: total ? Math.round(correct * 100 / total) : 0, rightWords };
}
