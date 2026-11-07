import { isAnswerCorrect } from '@/lib/exercises/answers';
import { romajiVariants } from '@/lib/exercises/kana';
import { DAY_MS, type WordStat } from './srs';

export interface FlashWord { id: string; kana: string; romaji: string; meaning: string; aliases: string[]; /** Módulo de onde a palavra vem (seletor de módulos). */ moduleId?: string; /** 0 = a primeira palavra aprendida, 1 = a mais recente. */ recency?: number }
/** jp-pt: vê o hiragana e escreve em português · pt-ro: vê o português e escreve em romaji · both: alterna entre os dois. */
export type FlashDirection = 'jp-pt' | 'pt-ro';
export type FlashMode = FlashDirection | 'both';
export const FLASH_MODES: readonly FlashMode[] = ['jp-pt', 'pt-ro', 'both'];

export function acceptedAnswers(word: FlashWord, direction: FlashDirection): string[] {
  return direction === 'jp-pt' ? [word.meaning, ...word.aliases] : romajiVariants(word.romaji);
}
/** Mesma tolerância da digitação dos exercícios: sem maiúsculas, acentos nem pontuação. */
export const isFlashAnswerCorrect = (word: FlashWord, direction: FlashDirection, value: string) => isAnswerCorrect('typed', value, acceptedAnswers(word, direction));
export const pickDirection = (mode: FlashMode, rng: () => number = Math.random): FlashDirection => mode === 'both' ? (rng() < 0.5 ? 'jp-pt' : 'pt-ro') : mode;

/**
 * Peso de sorteio de uma palavra: quanto maior, mais cedo ela tende a aparecer na rodada. Sobe com a taxa de erro, com um erro recente,
 * com a revisão vencida (e há quanto tempo) e com o tempo sem treinar; palavras nunca praticadas também ganham destaque.
 * Palavras bem dominadas (caixa alta e em dia) pesam menos, mas nunca zero: todas entram em toda rodada.
 */
export function priority(stat: WordStat | undefined, now: number): number {
  if (!stat || stat.seen === 0) return 4;
  const errorRate = stat.wrong / Math.max(1, stat.seen);
  const due = stat.dueAt ? Date.parse(stat.dueAt) : now;
  const overdueDays = Math.max(0, (now - due) / DAY_MS);
  const idleDays = stat.lastSeenAt ? Math.max(0, (now - Date.parse(stat.lastSeenAt)) / DAY_MS) : 7;
  const recentMistake = stat.lastWrongAt && now - Date.parse(stat.lastWrongAt) < DAY_MS ? 1.5 : 0;
  const weight = 1 + 4 * errorRate + recentMistake + (due <= now ? 1.5 + Math.min(3, overdueDays * 0.5) : 0) + Math.min(2, idleDays / 7) - (stat.box >= 4 && due > now ? 0.5 : 0);
  return Math.max(0.25, weight);
}

/** Quanto a palavra mais recente pesa a mais no sorteio (a mais antiga pesa 1x; a mais nova, 1 + RECENCY_BOOST). */
export const RECENCY_BOOST = 1.5;

/**
 * Uma rodada = TODAS as palavras, cada uma uma vez, em ordem aleatória enviesada pelo `priority` (sorteio ponderado: as que você mais
 * erra ou treina pouco tendem a vir antes, mas qualquer ordem é possível). `avoidFirstId` evita repetir logo de cara a última palavra
 * da rodada anterior.
 */
export function buildRound<W extends { id: string; recency?: number }>(words: W[], stats: Record<string, WordStat | undefined>, now: number, rng: () => number = Math.random, avoidFirstId?: string): W[] {
  const keyed = words.map((word) => ({ word, key: Math.pow(Math.max(rng(), 1e-12), 1 / (priority(stats[word.id], now) * (1 + RECENCY_BOOST * (word.recency ?? 0)))) }));
  const round = keyed.sort((a, b) => b.key - a.key).map((entry) => entry.word);
  if (avoidFirstId && round.length > 1 && round[0].id === avoidFirstId) [round[0], round[1]] = [round[1], round[0]];
  return round;
}

/** Palavra errada volta algumas cartas depois (3 a 5), como o passo de reaprendizado do Anki; se faltam poucas, vai para o fim. */
export function reinsertOffset(remaining: number, rng: () => number = Math.random): number {
  return Math.min(Math.max(0, remaining), 3 + Math.floor(rng() * 3));
}

export interface BothCard<W> { word: W; dir: FlashDirection }

/**
 * Rodada do modo "os dois": DUAS passagens por todas as palavras, uma em cada direção (japonês → português e português → romaji),
 * intercaladas um sim, um não (a direção que abre a rodada é sorteada). Cada passagem tem a sua própria ordem aleatória ponderada,
 * então toda palavra é escrita das duas formas, mas a sequência nunca é a mesma — e a mesma palavra nunca vem em cartas coladas.
 */
export function buildBothRound<W extends { id: string; recency?: number }>(words: W[], stats: Record<string, WordStat | undefined>, now: number, rng: () => number = Math.random, avoidFirstId?: string): BothCard<W>[] {
  const firstDir: FlashDirection = rng() < 0.5 ? 'jp-pt' : 'pt-ro';
  const otherDir: FlashDirection = firstDir === 'jp-pt' ? 'pt-ro' : 'jp-pt';
  const a = buildRound(words, stats, now, rng, avoidFirstId);
  const b = buildRound(words, stats, now, rng);
  const n = words.length;
  // b[i] fica entre a[i] e a[i+1]: troca dentro de b até nenhuma palavra encostar nela mesma
  const clash = (i: number, word: W) => word.id === a[i]?.id || word.id === a[i + 1]?.id;
  for (let i = 0; i < n; i++) {
    if (!clash(i, b[i])) continue;
    const j = b.findIndex((candidate, index) => index !== i && !clash(i, candidate) && !clash(index, b[i]));
    if (j >= 0) [b[i], b[j]] = [b[j], b[i]];
  }
  const round: BothCard<W>[] = [];
  for (let i = 0; i < n; i++) { round.push({ word: a[i], dir: firstDir }, { word: b[i], dir: otherDir }); }
  return round;
}
