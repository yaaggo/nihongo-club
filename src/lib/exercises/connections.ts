/** Stable tile identities keep duplicate symbols independently selectable. */
export interface ConnectionTile { id: string; text: string; script: 'kana' | 'romaji' | 'meaning' }
export interface ConnectionBoard {
  tiles: ConnectionTile[];
  requiredPairs: number;
  pairHashes: string[];
}
export type ConnectionPair = [string, string];
export interface ConnectionSettings { requiredPairs?: number; tileCount?: number }

export function connectionPairKey(pair: ConnectionPair): string {
  return JSON.stringify([...pair].sort());
}

/** Order of picking tiles or forming pairs never changes the submitted answer. */
export function encodeConnections(pairs: ConnectionPair[]): string {
  return JSON.stringify(pairs.map((pair) => [...pair].sort()).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
}

export function readConnections(value: string): ConnectionPair[] | null {
  if (value.length > 4096) return null;
  try {
    const pairs: unknown = JSON.parse(value);
    if (!Array.isArray(pairs) || pairs.length > 12 || pairs.some((pair) => !Array.isArray(pair) || pair.length !== 2 || pair.some((id: unknown) => typeof id !== 'string' || id.length > 50))) return null;
    return pairs as ConnectionPair[];
  } catch { return null; }
}

export function validConnectionSelection(pairs: ConnectionPair[], board: ConnectionBoard): boolean {
  if (pairs.length !== board.requiredPairs) return false;
  const used = new Set<string>();
  for (const [a,b] of pairs) {
    const first = board.tiles.find((tile) => tile.id === a);
    const second = board.tiles.find((tile) => tile.id === b);
    if (!first || !second || first.script === second.script || used.has(a) || used.has(b)) return false;
    used.add(a); used.add(b);
  }
  return true;
}

export const CONNECTION_RULES_PREFIX = 'connections-rules:';
