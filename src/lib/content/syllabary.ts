import type { Word } from '@/types';

export interface SyllableCell {
  kana: string;
  romaji: string;
}

export interface SyllableRow {
  name: string;
  romajiLabel?: string;
  cells: (SyllableCell | null)[];
}

export interface YoonRow {
  name: string;
  cells: SyllableCell[];
}

export const HIRAGANA_BASIC_ROWS: SyllableRow[] = [
  {
    name: 'Vogais',
    romajiLabel: 'Vogais',
    cells: [
      { kana: 'あ', romaji: 'a' },
      { kana: 'い', romaji: 'i' },
      { kana: 'う', romaji: 'u' },
      { kana: 'え', romaji: 'e' },
      { kana: 'お', romaji: 'o' },
    ],
  },
  {
    name: 'Linha K',
    romajiLabel: 'K',
    cells: [
      { kana: 'か', romaji: 'ka' },
      { kana: 'き', romaji: 'ki' },
      { kana: 'く', romaji: 'ku' },
      { kana: 'け', romaji: 'ke' },
      { kana: 'こ', romaji: 'ko' },
    ],
  },
  {
    name: 'Linha S',
    romajiLabel: 'S',
    cells: [
      { kana: 'さ', romaji: 'sa' },
      { kana: 'し', romaji: 'shi' },
      { kana: 'す', romaji: 'su' },
      { kana: 'せ', romaji: 'se' },
      { kana: 'そ', romaji: 'so' },
    ],
  },
  {
    name: 'Linha T',
    romajiLabel: 'T',
    cells: [
      { kana: 'た', romaji: 'ta' },
      { kana: 'ち', romaji: 'chi' },
      { kana: 'つ', romaji: 'tsu' },
      { kana: 'て', romaji: 'te' },
      { kana: 'と', romaji: 'to' },
    ],
  },
  {
    name: 'Linha N',
    romajiLabel: 'N',
    cells: [
      { kana: 'な', romaji: 'na' },
      { kana: 'に', romaji: 'ni' },
      { kana: 'ぬ', romaji: 'nu' },
      { kana: 'ね', romaji: 'ne' },
      { kana: 'の', romaji: 'no' },
    ],
  },
  {
    name: 'Linha H',
    romajiLabel: 'H',
    cells: [
      { kana: 'は', romaji: 'ha' },
      { kana: 'ひ', romaji: 'hi' },
      { kana: 'ふ', romaji: 'fu' },
      { kana: 'へ', romaji: 'he' },
      { kana: 'ほ', romaji: 'ho' },
    ],
  },
  {
    name: 'Linha M',
    romajiLabel: 'M',
    cells: [
      { kana: 'ま', romaji: 'ma' },
      { kana: 'み', romaji: 'mi' },
      { kana: 'む', romaji: 'mu' },
      { kana: 'め', romaji: 'me' },
      { kana: 'も', romaji: 'mo' },
    ],
  },
  {
    name: 'Linha Y',
    romajiLabel: 'Y',
    cells: [
      { kana: 'や', romaji: 'ya' },
      null,
      { kana: 'ゆ', romaji: 'yu' },
      null,
      { kana: 'よ', romaji: 'yo' },
    ],
  },
  {
    name: 'Linha R',
    romajiLabel: 'R',
    cells: [
      { kana: 'ら', romaji: 'ra' },
      { kana: 'り', romaji: 'ri' },
      { kana: 'る', romaji: 'ru' },
      { kana: 'れ', romaji: 're' },
      { kana: 'ろ', romaji: 'ro' },
    ],
  },
  {
    name: 'Linha W / N',
    romajiLabel: 'W / N',
    cells: [
      { kana: 'わ', romaji: 'wa' },
      null,
      null,
      null,
      { kana: 'を', romaji: 'wo' },
    ],
  },
  {
    name: 'Nasal Especial',
    romajiLabel: 'N',
    cells: [
      { kana: 'ん', romaji: 'n' },
      null,
      null,
      null,
      null,
    ],
  },
];

export const HIRAGANA_DAKUTEN_ROWS: SyllableRow[] = [
  {
    name: 'Linha G (Dakuten)',
    romajiLabel: 'G',
    cells: [
      { kana: 'が', romaji: 'ga' },
      { kana: 'ぎ', romaji: 'gi' },
      { kana: 'ぐ', romaji: 'gu' },
      { kana: 'げ', romaji: 'ge' },
      { kana: 'ご', romaji: 'go' },
    ],
  },
  {
    name: 'Linha Z (Dakuten)',
    romajiLabel: 'Z',
    cells: [
      { kana: 'ざ', romaji: 'za' },
      { kana: 'じ', romaji: 'ji' },
      { kana: 'ず', romaji: 'zu' },
      { kana: 'ぜ', romaji: 'ze' },
      { kana: 'ぞ', romaji: 'zo' },
    ],
  },
  {
    name: 'Linha D (Dakuten)',
    romajiLabel: 'D',
    cells: [
      { kana: 'だ', romaji: 'da' },
      { kana: 'ぢ', romaji: 'ji' },
      { kana: 'づ', romaji: 'zu' },
      { kana: 'で', romaji: 'de' },
      { kana: 'ど', romaji: 'do' },
    ],
  },
  {
    name: 'Linha B (Dakuten)',
    romajiLabel: 'B',
    cells: [
      { kana: 'ば', romaji: 'ba' },
      { kana: 'び', romaji: 'bi' },
      { kana: 'ぶ', romaji: 'bu' },
      { kana: 'べ', romaji: 'be' },
      { kana: 'ぼ', romaji: 'bo' },
    ],
  },
  {
    name: 'Linha P (Handakuten)',
    romajiLabel: 'P',
    cells: [
      { kana: 'ぱ', romaji: 'pa' },
      { kana: 'ぴ', romaji: 'pi' },
      { kana: 'ぷ', romaji: 'pu' },
      { kana: 'ぺ', romaji: 'pe' },
      { kana: 'ぽ', romaji: 'po' },
    ],
  },
];

export const HIRAGANA_YOON_ROWS: YoonRow[] = [
  {
    name: 'Linha K (きゃ・きゅ・きょ)',
    cells: [
      { kana: 'きゃ', romaji: 'kya' },
      { kana: 'きゅ', romaji: 'kyu' },
      { kana: 'きょ', romaji: 'kyo' },
    ],
  },
  {
    name: 'Linha S (しゃ・しゅ・しょ)',
    cells: [
      { kana: 'しゃ', romaji: 'sha' },
      { kana: 'しゅ', romaji: 'shu' },
      { kana: 'しょ', romaji: 'sho' },
    ],
  },
  {
    name: 'Linha T (ちゃ・ちゅ・ちょ)',
    cells: [
      { kana: 'ちゃ', romaji: 'cha' },
      { kana: 'ちゅ', romaji: 'chu' },
      { kana: 'ちょ', romaji: 'cho' },
    ],
  },
  {
    name: 'Linha N (にゃ・にゅ・にょ)',
    cells: [
      { kana: 'にゃ', romaji: 'nya' },
      { kana: 'にゅ', romaji: 'nyu' },
      { kana: 'にょ', romaji: 'nyo' },
    ],
  },
  {
    name: 'Linha H (ひゃ・ひゅ・ひょ)',
    cells: [
      { kana: 'ひゃ', romaji: 'hya' },
      { kana: 'ひゅ', romaji: 'hyu' },
      { kana: 'ひょ', romaji: 'hyo' },
    ],
  },
  {
    name: 'Linha M (みゃ・みゅ・みょ)',
    cells: [
      { kana: 'みゃ', romaji: 'mya' },
      { kana: 'みゅ', romaji: 'myu' },
      { kana: 'みょ', romaji: 'myo' },
    ],
  },
  {
    name: 'Linha R (りゃ・りゅ・りょ)',
    cells: [
      { kana: 'りゃ', romaji: 'rya' },
      { kana: 'りゅ', romaji: 'ryu' },
      { kana: 'りょ', romaji: 'ryo' },
    ],
  },
  {
    name: 'Linha G (ぎゃ・ぎゅ・ぎょ)',
    cells: [
      { kana: 'ぎゃ', romaji: 'gya' },
      { kana: 'ぎゅ', romaji: 'gyu' },
      { kana: 'ぎょ', romaji: 'gyo' },
    ],
  },
  {
    name: 'Linha J / Z (じゃ・じゅ・じょ)',
    cells: [
      { kana: 'じゃ', romaji: 'ja' },
      { kana: 'じゅ', romaji: 'ju' },
      { kana: 'じょ', romaji: 'jo' },
    ],
  },
  {
    name: 'Linha B (びゃ・びゅ・びょ)',
    cells: [
      { kana: 'びゃ', romaji: 'bya' },
      { kana: 'びゅ', romaji: 'byu' },
      { kana: 'びょ', romaji: 'byo' },
    ],
  },
  {
    name: 'Linha P (ぴゃ・ぴゅ・ぴょ)',
    cells: [
      { kana: 'ぴゃ', romaji: 'pya' },
      { kana: 'ぴゅ', romaji: 'pyu' },
      { kana: 'ぴょ', romaji: 'pyo' },
    ],
  },
];

export const KATAKANA_BASIC_ROWS: SyllableRow[] = [
  {
    name: 'Vogais',
    romajiLabel: 'Vogais',
    cells: [
      { kana: 'ア', romaji: 'a' },
      { kana: 'イ', romaji: 'i' },
      { kana: 'ウ', romaji: 'u' },
      { kana: 'エ', romaji: 'e' },
      { kana: 'オ', romaji: 'o' },
    ],
  },
  {
    name: 'Linha K',
    romajiLabel: 'K',
    cells: [
      { kana: 'カ', romaji: 'ka' },
      { kana: 'キ', romaji: 'ki' },
      { kana: 'ク', romaji: 'ku' },
      { kana: 'ケ', romaji: 'ke' },
      { kana: 'コ', romaji: 'ko' },
    ],
  },
  {
    name: 'Linha S',
    romajiLabel: 'S',
    cells: [
      { kana: 'サ', romaji: 'sa' },
      { kana: 'シ', romaji: 'shi' },
      { kana: 'ス', romaji: 'su' },
      { kana: 'セ', romaji: 'se' },
      { kana: 'ソ', romaji: 'so' },
    ],
  },
  {
    name: 'Linha T',
    romajiLabel: 'T',
    cells: [
      { kana: 'タ', romaji: 'ta' },
      { kana: 'チ', romaji: 'chi' },
      { kana: 'ツ', romaji: 'tsu' },
      { kana: 'テ', romaji: 'te' },
      { kana: 'ト', romaji: 'to' },
    ],
  },
  {
    name: 'Linha N',
    romajiLabel: 'N',
    cells: [
      { kana: 'ナ', romaji: 'na' },
      { kana: 'ニ', romaji: 'ni' },
      { kana: 'ヌ', romaji: 'nu' },
      { kana: 'ネ', romaji: 'ne' },
      { kana: 'ノ', romaji: 'no' },
    ],
  },
  {
    name: 'Linha H',
    romajiLabel: 'H',
    cells: [
      { kana: 'ハ', romaji: 'ha' },
      { kana: 'ヒ', romaji: 'hi' },
      { kana: 'フ', romaji: 'fu' },
      { kana: 'ヘ', romaji: 'he' },
      { kana: 'ホ', romaji: 'ho' },
    ],
  },
  {
    name: 'Linha M',
    romajiLabel: 'M',
    cells: [
      { kana: 'マ', romaji: 'ma' },
      { kana: 'ミ', romaji: 'mi' },
      { kana: 'ム', romaji: 'mu' },
      { kana: 'メ', romaji: 'me' },
      { kana: 'モ', romaji: 'mo' },
    ],
  },
  {
    name: 'Linha Y',
    romajiLabel: 'Y',
    cells: [
      { kana: 'ヤ', romaji: 'ya' },
      null,
      { kana: 'ユ', romaji: 'yu' },
      null,
      { kana: 'ヨ', romaji: 'yo' },
    ],
  },
  {
    name: 'Linha R',
    romajiLabel: 'R',
    cells: [
      { kana: 'ラ', romaji: 'ra' },
      { kana: 'リ', romaji: 'ri' },
      { kana: 'ル', romaji: 'ru' },
      { kana: 'レ', romaji: 're' },
      { kana: 'ロ', romaji: 'ro' },
    ],
  },
  {
    name: 'Linha W / N',
    romajiLabel: 'W / N',
    cells: [
      { kana: 'ワ', romaji: 'wa' },
      null,
      null,
      null,
      { kana: 'ヲ', romaji: 'wo' },
    ],
  },
  {
    name: 'Nasal Especial',
    romajiLabel: 'N',
    cells: [
      { kana: 'ン', romaji: 'n' },
      null,
      null,
      null,
      null,
    ],
  },
];

export function countSyllables(category: 'basic' | 'dakuten' | 'yoon' | 'katakana_basic'): number {
  if (category === 'basic') {
    return HIRAGANA_BASIC_ROWS.reduce((acc, row) => acc + row.cells.filter(Boolean).length, 0);
  }
  if (category === 'dakuten') {
    return HIRAGANA_DAKUTEN_ROWS.reduce((acc, row) => acc + row.cells.filter(Boolean).length, 0);
  }
  if (category === 'katakana_basic') {
    return KATAKANA_BASIC_ROWS.reduce((acc, row) => acc + row.cells.filter(Boolean).length, 0);
  }
  return HIRAGANA_YOON_ROWS.reduce((acc, row) => acc + row.cells.length, 0);
}

export function getAllHiraganaKanas(): string[] {
  const basic = HIRAGANA_BASIC_ROWS.flatMap((r) => r.cells.filter((c): c is SyllableCell => Boolean(c)).map((c) => c.kana));
  const dakuten = HIRAGANA_DAKUTEN_ROWS.flatMap((r) => r.cells.filter((c): c is SyllableCell => Boolean(c)).map((c) => c.kana));
  const yoon = HIRAGANA_YOON_ROWS.flatMap((r) => r.cells.map((c) => c.kana));
  return [...basic, ...dakuten, ...yoon];
}

export function getLearnedWords(
  _seenKana: string[],
  allWords: Word[],
  completedModuleIds?: string[]
): Word[] {
  const completedSet = new Set(completedModuleIds || []);
  return allWords.filter((word) => completedSet.has(word.module_id));
}

/**
 * Vocabulário do guia de consulta: uma palavra por kana. A mesma palavra pode estar em mais de um módulo: os módulos
 * antigos "Combinações" e "Dakuten" continuam no banco com as palavras que depois foram para os submódulos, e とけい
 * está na Linha T e em Vogais longas. Sem isso, a palavra aparecia duas vezes e as duas cópias acendiam juntas.
 * Conta como aprendida se qualquer cópia for de um módulo concluído; fica a cópia aprendida, ou a primeira.
 */
export function syllabaryVocabulary(allWords: Word[], completedModuleIds?: string[]): { words: Word[]; learnedKana: Set<string> } {
  const completedSet = new Set(completedModuleIds || []);
  const byKana = new Map<string, Word>();
  const learnedKana = new Set<string>();
  for (const word of allWords) {
    const learned = completedSet.has(word.module_id);
    if (learned) learnedKana.add(word.kana);
    if (!byKana.has(word.kana) || (learned && !completedSet.has(byKana.get(word.kana)!.module_id))) byKana.set(word.kana, word);
  }
  return { words: [...byKana.values()], learnedKana };
}

export function toKatakana(kana: string): string {
  return kana.replace(/[ぁ-ゖ]/g, (character) => String.fromCharCode(character.charCodeAt(0) + 0x60));
}

export const HIRAGANA_SMALL_ROWS: SyllableRow[] = [{
  name: 'Kana pequenos',
  cells: [
    { kana: 'ぁ', romaji: 'a' }, { kana: 'ぃ', romaji: 'i' },
    { kana: 'ぅ', romaji: 'u' }, { kana: 'ぇ', romaji: 'e' }, { kana: 'ぉ', romaji: 'o' },
    { kana: 'ゃ', romaji: 'ya' }, { kana: 'ゅ', romaji: 'yu' }, { kana: 'ょ', romaji: 'yo' },
    { kana: 'っ', romaji: 'pausa' },
  ],
}];
