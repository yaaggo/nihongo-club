import { hashAnswer } from './answers';
import { CONNECTION_RULES_PREFIX, connectionPairKey, encodeConnections, type ConnectionBoard, type ConnectionPair, type ConnectionSettings } from './connections';

interface Entry { kana: string; romaji: string; meaning?: string }
/** Segunda peça de cada par: a leitura em romaji ou o significado em português. */
export type SecondSide = 'romaji' | 'meaning';
function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i=copy.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
  return copy;
}

export function connectionEntries(entries: Entry[], second: SecondSide = 'romaji'): Entry[] {
  const kana = new Set<string>(), other = new Set<string>();
  return entries.filter((entry) => {
    const text = entry[second];
    if (!entry.kana || !text || kana.has(entry.kana) || other.has(text)) return false;
    kana.add(entry.kana);other.add(text);return true;
  });
}

/** Palavras para ligar a um significado: curtas e com significado curto, para caberem na peça. */
export function meaningConnectionWords<T extends Entry>(words: T[]): T[] {
  return words.filter((word) => /^[ぁ-ゖ]{2,4}$/.test(word.kana) && !!word.meaning && word.meaning.length <= 13);
}

export function shortConnectionWords<T extends Entry>(words: T[]): T[] {
  return words.filter((word) => /^[\u3041-\u3096]{2,3}$/.test(word.kana) && word.romaji.length <= 6);
}

/** Guarantees the target first, then adds other valid pairs and one-sided distractors.
 * Repeated symbols are used only when the learned alphabet is too small for the grid.
 * All equivalent matches remain valid; no hidden preferred solution is required.
 */
export function createConnectionBoard(entries: Entry[], settings: ConnectionSettings = {}, priority?: Entry, second: SecondSide = 'romaji') {
  const pool = connectionEntries(entries, second);
  const requiredPairs = Math.max(2, Math.min(8, Math.floor(settings.requiredPairs ?? 4)));
  if (pool.length < requiredPairs) throw new Error('Conteúdo insuficiente para o tabuleiro de conexões.');
  const tileCount = Math.max(requiredPairs*2, Math.min(24, Math.floor(settings.tileCount ?? 16)));
  const ordered = shuffled(pool);
  if (priority) {
    const index = ordered.findIndex((entry) => entry.kana === priority.kana && entry[second] === priority[second]);
    if (index >= 0) ordered.unshift(...ordered.splice(index,1));
  }
  const guaranteed = ordered.slice(0,requiredPairs);
  const piecesOf = (entry: Entry) => [{ text:entry.kana,script:'kana' as const },{ text:entry[second]!,script:second }];
  const pieces = guaranteed.flatMap(piecesOf);
  const extras = shuffled(ordered.slice(requiredPairs).flatMap(piecesOf));
  pieces.push(...extras.slice(0,tileCount-pieces.length));
  const allPieces = pool.flatMap(piecesOf);
  while (pieces.length < tileCount) pieces.push({...allPieces[Math.floor(Math.random()*allPieces.length)]});
  const tiles = shuffled(pieces).map((tile,index) => ({...tile,id:`tile-${index}`}));
  const validPairs: ConnectionPair[] = [];
  for (const kana of tiles.filter((tile) => tile.script === 'kana')) {
    const reading = pool.find((entry) => entry.kana === kana.text)![second];
    for (const other of tiles.filter((tile) => tile.script === second && tile.text === reading)) validPairs.push([kana.id,other.id]);
  }
  const board: ConnectionBoard = { tiles,requiredPairs,pairHashes:validPairs.map((pair) => hashAnswer(connectionPairKey(pair))) };
  const solution: ConnectionPair[] = guaranteed.map((entry) => [tiles.find((tile) => tile.script==='kana' && tile.text===entry.kana)!.id,tiles.find((tile) => tile.script===second && tile.text===entry[second])!.id]);
  const correctAnswer = encodeConnections(solution);
  return { connections:board,correctAnswer,accepted:[correctAnswer,CONNECTION_RULES_PREFIX+JSON.stringify(board)] };
}
