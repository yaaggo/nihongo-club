/** Caça-palavras: grade 5x5 com 4 palavras escondidas em qualquer das 8 direções. */
export const WORD_SEARCH_SIZE = 5;
export const WORD_SEARCH_WORDS = 4;

export interface WordSearchWord { kana: string; romaji: string; meaning: string }
export interface WordSearchBoard {
  size: number;
  /** Células da grade, linha a linha (size × size). */
  cells: string[];
  /** As palavras que precisam ser encontradas. */
  words: WordSearchWord[];
}

const SMALL_KANA = /[ゃゅょぁぃぅぇぉっゎ]/;
const DIRECTIONS: Array<[number, number]> = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const shuffled = <T,>(items: T[]) => items.map(item => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(entry => entry.item);
const reversed = (text: string) => [...text].reverse().join('');

/** Palavras que cabem na grade: só kana simples (uma célula por kana), de 2 a 5 letras. */
export function searchableWords<T extends { kana: string; romaji: string; meaning?: string | null }>(words: T[]): Array<T & { meaning: string }> {
  const seen = new Set<string>();
  return words.filter((word): word is T & { meaning: string } => {
    if (!word.meaning || seen.has(word.kana)) return false;
    if (!/^[ぁ-ゖ]{2,5}$/.test(word.kana) || SMALL_KANA.test(word.kana)) return false;
    seen.add(word.kana);
    return true;
  });
}

/** Onde uma palavra está na grade: células inicial e final (índices linha a linha). */
export interface WordSearchPlacement { kana: string; start: number; end: number }

/**
 * Resposta canônica: cada palavra com o trecho exato da grade, em ordem fixa e sem importar o sentido em que foi marcada.
 * Assim o servidor (duelos) só aceita quem realmente achou as palavras, não quem apenas leu a lista.
 */
export const wordSearchAnswer = (found: WordSearchPlacement[]) => [...found]
  .sort((a, b) => a.kana.localeCompare(b.kana))
  .map(item => `${item.kana}:${Math.min(item.start, item.end)}-${Math.max(item.start, item.end)}`).join(',');

function place(chosen: WordSearchWord[]): { cells: Array<string | null>; placements: WordSearchPlacement[] } | null {
  const cells: Array<string | null> = Array(WORD_SEARCH_SIZE ** 2).fill(null);
  const placements: WordSearchPlacement[] = [];
  for (const word of chosen) {
    const letters = [...word.kana];
    const spots: Array<{ row: number; col: number; dr: number; dc: number }> = [];
    for (const [dr, dc] of DIRECTIONS) for (let row = 0; row < WORD_SEARCH_SIZE; row++) for (let col = 0; col < WORD_SEARCH_SIZE; col++) {
      const endRow = row + dr * (letters.length - 1), endCol = col + dc * (letters.length - 1);
      if (endRow < 0 || endRow >= WORD_SEARCH_SIZE || endCol < 0 || endCol >= WORD_SEARCH_SIZE) continue;
      if (letters.every((letter, i) => { const cell = cells[(row + dr * i) * WORD_SEARCH_SIZE + col + dc * i]; return cell === null || cell === letter; })) spots.push({ row, col, dr, dc });
    }
    if (!spots.length) return null;
    const spot = spots[Math.floor(Math.random() * spots.length)];
    letters.forEach((letter, i) => { cells[(spot.row + spot.dr * i) * WORD_SEARCH_SIZE + spot.col + spot.dc * i] = letter; });
    placements.push({ kana: word.kana, start: spot.row * WORD_SEARCH_SIZE + spot.col, end: (spot.row + spot.dr * (letters.length - 1)) * WORD_SEARCH_SIZE + spot.col + spot.dc * (letters.length - 1) });
  }
  return { cells, placements };
}

/** Todas as leituras possíveis da grade (8 direções, qualquer trecho): usadas para não esconder palavras extras sem querer. */
export function findInGrid(cells: string[], target: string): number {
  let count = 0;
  const n = WORD_SEARCH_SIZE, letters = [...target];
  for (const [dr, dc] of DIRECTIONS) for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
    const endRow = row + dr * (letters.length - 1), endCol = col + dc * (letters.length - 1);
    if (endRow < 0 || endRow >= n || endCol < 0 || endCol >= n) continue;
    if (letters.every((letter, i) => cells[(row + dr * i) * n + col + dc * i] === letter)) count++;
  }
  return letters.join('') === letters.reverse().join('') ? count / 2 : count; // palíndromo (ex.: ここ) é lido nos dois sentidos pelas mesmas células
}

/**
 * Monta a grade: escolhe `count` palavras (4, ou 3 nos duelos) (priorizando `priority`), esconde-as e preenche o resto com kana já estudados.
 * Devolve null quando o conteúdo não permite (poucas palavras ou nenhuma disposição possível).
 */
export function createWordSearch(words: WordSearchWord[], fillers: string[], priority?: WordSearchWord, attempts = 60, count = WORD_SEARCH_WORDS): (WordSearchBoard & { solution: WordSearchPlacement[] }) | null {
  const pool = searchableWords(words);
  const letters = [...new Set(fillers.filter(kana => /^[ぁ-ゖ]$/.test(kana) && !SMALL_KANA.test(kana)))];
  if (pool.length < count || letters.length < 3) return null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const order = shuffled(pool);
    if (priority && attempt < attempts * 0.4) { const index = order.findIndex(word => word.kana === priority.kana); if (index > 0) order.unshift(...order.splice(index, 1)); }
    const chosen: WordSearchWord[] = [];
    for (const word of order) {
      // Sem palavras que sejam o inverso de outra já escolhida (ficariam no mesmo lugar) nem que contenham outra.
      if (chosen.some(other => other.kana === reversed(word.kana) || other.kana.includes(word.kana) || word.kana.includes(other.kana) || other.kana.includes(reversed(word.kana)) || reversed(word.kana).includes(other.kana))) continue;
      chosen.push(word);
      if (chosen.length === count) break;
    }
    if (chosen.length < count) continue;
    const placed = place(chosen);
    if (!placed) continue;
    // O preenchimento não pode criar uma segunda ocorrência de uma palavra (a escolha ficaria ambígua): sorteia de novo.
    for (let fill = 0; fill < 10; fill++) {
      const cells = placed.cells.map(cell => cell ?? letters[Math.floor(Math.random() * letters.length)]);
      if (chosen.every(word => findInGrid(cells, word.kana) === 1)) return { size: WORD_SEARCH_SIZE, cells, words: chosen.map(({ kana, romaji, meaning }) => ({ kana, romaji, meaning })), solution: placed.placements };
    }
  }
  return null;
}
