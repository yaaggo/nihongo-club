import { hashAnswer } from './answers';
import { CONNECTION_RULES_PREFIX, connectionPairKey, encodeConnections, type ConnectionBoard, type ConnectionPair, type ConnectionSettings } from './connections';

interface Entry { kana: string; romaji: string }
function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i=copy.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
  return copy;
}

export function connectionEntries(entries: Entry[]): Entry[] {
  const kana = new Set<string>(), romaji = new Set<string>();
  return entries.filter((entry) => {
    if (!entry.kana || !entry.romaji || kana.has(entry.kana) || romaji.has(entry.romaji)) return false;
    kana.add(entry.kana);romaji.add(entry.romaji);return true;
  });
}

export function shortConnectionWords<T extends Entry>(words: T[]): T[] {
  return words.filter((word) => /^[\u3041-\u3096]{2,3}$/.test(word.kana) && word.romaji.length <= 6);
}

/** Guarantees the target first, then adds other valid pairs and one-sided distractors.
 * Repeated symbols are used only when the learned alphabet is too small for the grid.
 * All equivalent matches remain valid; no hidden preferred solution is required.
 */
export function createConnectionBoard(entries: Entry[], settings: ConnectionSettings = {}, priority?: Entry) {
  const pool = connectionEntries(entries);
  const requiredPairs = Math.max(2, Math.min(8, Math.floor(settings.requiredPairs ?? 4)));
  if (pool.length < requiredPairs) throw new Error('Conteúdo insuficiente para o tabuleiro de conexões.');
  const tileCount = Math.max(requiredPairs*2, Math.min(24, Math.floor(settings.tileCount ?? 16)));
  const ordered = shuffled(pool);
  if (priority) {
    const index = ordered.findIndex((entry) => entry.kana === priority.kana && entry.romaji === priority.romaji);
    if (index >= 0) ordered.unshift(...ordered.splice(index,1));
  }
  const guaranteed = ordered.slice(0,requiredPairs);
  const pieces = guaranteed.flatMap((entry) => [{ text:entry.kana,script:'kana' as const },{ text:entry.romaji,script:'romaji' as const }]);
  const extras = shuffled(ordered.slice(requiredPairs).flatMap((entry) => [{text:entry.kana,script:'kana' as const},{text:entry.romaji,script:'romaji' as const}]));
  pieces.push(...extras.slice(0,tileCount-pieces.length));
  const allPieces = pool.flatMap((entry) => [{text:entry.kana,script:'kana' as const},{text:entry.romaji,script:'romaji' as const}]);
  while (pieces.length < tileCount) pieces.push({...allPieces[Math.floor(Math.random()*allPieces.length)]});
  const tiles = shuffled(pieces).map((tile,index) => ({...tile,id:`tile-${index}`}));
  const validPairs: ConnectionPair[] = [];
  for (const kana of tiles.filter((tile) => tile.script === 'kana')) {
    const reading = pool.find((entry) => entry.kana === kana.text)!.romaji;
    for (const romaji of tiles.filter((tile) => tile.script === 'romaji' && tile.text === reading)) validPairs.push([kana.id,romaji.id]);
  }
  const board: ConnectionBoard = { tiles,requiredPairs,pairHashes:validPairs.map((pair) => hashAnswer(connectionPairKey(pair))) };
  const solution: ConnectionPair[] = guaranteed.map((entry) => [tiles.find((tile) => tile.script==='kana' && tile.text===entry.kana)!.id,tiles.find((tile) => tile.script==='romaji' && tile.text===entry.romaji)!.id]);
  const correctAnswer = encodeConnections(solution);
  return { connections:board,correctAnswer,accepted:[correctAnswer,CONNECTION_RULES_PREFIX+JSON.stringify(board)] };
}
