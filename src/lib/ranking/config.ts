/** Versioned curriculum: unavailable content never earns rewards. */
export const TRACKS = [
  { id: 'hiragana', title: 'Hiragana', modules: 29, budget: 150 },
  { id: 'katakana', title: 'Katakana', modules: 12, budget: 150 },
  { id: 'vocabulario', title: 'Vocabulário', modules: 30, budget: 200 },
  { id: 'gramatica', title: 'Gramática', modules: 25, budget: 250 },
  { id: 'kanji', title: 'Kanji', modules: 25, budget: 250 },
  { id: 'leitura', title: 'Leitura e compreensão', modules: 16, budget: 300 },
] as const;
export type TrackId = typeof TRACKS[number]['id'];
export type Education = Partial<Record<TrackId, number>>;
export interface Rank {
  index: number; id: string; tier: string; japanese: string; romanized: string;
  division: string; minimum: number; color: string; image: string;
  requirements: Education;
}
const tiers = [
  ['bronze', 'Bronze', 'ひよこ班', 'Hiyoko-han', '#d78c67', [0, 200, 400]],
  ['prata', 'Prata', '三日坊主', 'Mikkabōzu', '#bac0cc', [600, 800, 1000]],
  ['ouro', 'Ouro', '門下生', 'Monkasei', '#f5c557', [1200, 1400, 1600]],
  ['platina', 'Platina', '中忍', 'Chūnin', '#58e4df', [1800, 2400, 3000]],
  ['diamante', 'Diamante', '師範代', 'Shihandai', '#67baff', [3600, 5500, 7500]],
  ['mestre', 'Mestre', '日本人', 'Nihonjin', '#d78aff', [10000, 13000, 17000]],
  ['nippon', 'Nippon', '国語帝', 'Kokugotei', '#ff6068', [21000, 25000, 29000]],
] as const;

/** Percentages of the complete planned curriculum, never just published modules. */
function requirements(tier: number, division: number): Education {
  if (tier < 4) return {};
  const kana = { hiragana: 100, katakana: 100 };
  if (tier === 4) return { ...kana, ...(division > 0 ? { vocabulario: division * 10, gramatica: division * 10, kanji: division * 10 } : {}) };
  const percentage = tier === 5 ? [40, 55, 70][division] : [80, 90, 100][division];
  return { ...kana, vocabulario: percentage, gramatica: percentage, kanji: percentage, ...(tier === 6 ? { leitura: [50, 75, 100][division] } : {}) };
}
export const RANKS: Rank[] = tiers.flatMap(([id, tier, japanese, romanized, color, thresholds], t) =>
  thresholds.map((minimum, d) => ({ index: t * 3 + d, id: `${id}-${d + 1}`, tier, japanese, romanized,
    division: ['I', 'II', 'III'][d], minimum, color, image: `/images/ranks/${id}-${d + 1}.webp`, requirements: requirements(t, d) })));

// Adapted to the seven existing journey steps: 130 + 20 completion = 150 RP.
export const KANA_REWARDS: Record<string, number> = { learn: 5, questions: 15, writing: 20, romaji: 20, words: 15, words_speedrun: 20, summit: 35 };
export const MODULE_COMPLETION_RP = 20;
export const GLOBAL_BONUSES = [500, 350, 200] as const;
export const RECORD_REWARDS = { beginner: 20, intermediate: 40, advanced: 60, module: 100 } as const;

export function pendingRequirements(rank: Rank, education: Education) {
  return TRACKS.flatMap((track) => {
    const percent = rank.requirements[track.id];
    const required = percent ? Math.ceil(track.modules * percent / 100) : 0;
    const completed = education[track.id] ?? 0;
    return completed < required ? [{ track: track.title, completed, required }] : [];
  });
}

export function classify(total: number, education: Education = {}, ranks = RANKS) {
  const points = Math.max(0, total);
  const eligible = ranks.filter((rank) => rank.minimum <= points && !pendingRequirements(rank, education).length);
  const current = eligible.at(-1) ?? ranks[0];
  const next = ranks[current.index + 1] ?? null;
  const remaining = next ? Math.max(0, next.minimum - points) : 0;
  const progress = next ? Math.min(100, Math.max(0, (points - current.minimum) / (next.minimum - current.minimum) * 100)) : 100;
  return { current, next, remaining, progress, pending: next ? pendingRequirements(next, education) : [] };
}

// Dakuten e Handakuten vale 300 RP, divididos igualmente entre as cinco famílias: 52 + 8 de conclusão = 60 cada.
export const DAKUTEN_FAMILY_REWARDS: Record<string, number> = { learn: 2, questions: 6, writing: 8, romaji: 8, words: 6, words_speedrun: 8, summit: 14 };
export const DAKUTEN_FAMILY_COMPLETION_RP = 8;
export const DAKUTEN_FAMILY_BUDGET = 60;

// Combinações vale 400 RP em 11 submódulos: 36 cada (32 pelas etapas + 4 de conclusão); o último soma 40.
export const COMBO_SUB_REWARDS: Record<string, number> = { learn: 1, questions: 4, writing: 5, romaji: 5, words: 4, words_speedrun: 5, summit: 8 };
export const COMBO_SUB_COMPLETION_RP = 4;
export const COMBO_SUB_LAST_COMPLETION_RP = 8;
export const COMBO_SUB_BUDGET = 36;
export const COMBO_SUB_LAST_BUDGET = 40;
