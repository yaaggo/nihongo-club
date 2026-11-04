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

export function countSyllables(category: 'basic' | 'dakuten' | 'yoon'): number {
  if (category === 'basic') {
    return HIRAGANA_BASIC_ROWS.reduce((acc, row) => acc + row.cells.filter(Boolean).length, 0);
  }
  if (category === 'dakuten') {
    return HIRAGANA_DAKUTEN_ROWS.reduce((acc, row) => acc + row.cells.filter(Boolean).length, 0);
  }
  return HIRAGANA_YOON_ROWS.reduce((acc, row) => acc + row.cells.length, 0);
}

export function getAllHiraganaKanas(): string[] {
  const basic = HIRAGANA_BASIC_ROWS.flatMap((r) => r.cells.filter((c): c is SyllableCell => Boolean(c)).map((c) => c.kana));
  const dakuten = HIRAGANA_DAKUTEN_ROWS.flatMap((r) => r.cells.filter((c): c is SyllableCell => Boolean(c)).map((c) => c.kana));
  const yoon = HIRAGANA_YOON_ROWS.flatMap((r) => r.cells.map((c) => c.kana));
  return [...basic, ...dakuten, ...yoon];
}
