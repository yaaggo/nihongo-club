/**
 * Sequências de kana SORTEADAS (sem ser palavra de verdade) só valem como pergunta se a resposta for única.
 * Numa palavra a pessoa aprende a grafia (とけい é tokei); numa sequência aleatória não há como saber.
 *
 * A conferência é genérica, não uma lista de casos: monta todas as leituras que produzem o mesmo estímulo
 * (o mesmo som, ou o mesmo romaji na tela) com os kana disponíveis e recusa a sequência se houver mais de uma.
 * Kana novos (katakana, ー etc.) entram sozinhos: basta estarem na lista de unidades e, se mudarem o som,
 * numa regra de `soundKey`.
 */

export interface KanaUnit { kana: string; romaji: string }

/** Kana que soam como outro: na questão de ouvir, a leitura esperada é a do som (を → o, ぢ → ji, づ → zu). */
export const AUDIO_READINGS: Record<string, string> = { 'を': 'o', 'ぢ': 'ji', 'づ': 'zu' };

const audioRomaji = (unit: KanaUnit) => AUDIO_READINGS[unit.kana] ?? unit.romaji;

/**
 * Como a sequência soa, escrita em letras. Vogal longa: e + i soa ee (とけい ≈ tokee) e o + u soa oo (とう ≈ too).
 * Grafias diferentes com a mesma chave são impossíveis de distinguir só ouvindo.
 */
export function soundKey(romaji: string): string {
  return romaji.toLowerCase().replace(/ei/g, 'ee').replace(/ou/g, 'oo');
}

/** Todas as grafias em letras que soam como `key` (cada ee pode ser ei, cada oo pode ser ou). */
function spellingsFor(key: string): string[] {
  const out = new Set<string>();
  const walk = (index: number, built: string) => {
    if (out.size > 64) return;
    if (index === key.length) { if (soundKey(built) === key) out.add(built); return; }
    const char = key[index];
    walk(index + 1, built + char);
    if (index > 0 && key[index - 1] === char && char === 'e') walk(index + 1, built + 'i');
    if (index > 0 && key[index - 1] === char && char === 'o') walk(index + 1, built + 'u');
  };
  walk(0, '');
  return [...out];
}

/** ん antes de vogal ou y ganha apóstrofo, como no Hepburn: か+ん+あ = kan'a, diferente de かな = kana. */
const N_BEFORE = /^[aiueoy]/;
export function joinRomaji(readings: string[]): string {
  return readings.map((reading, index) => reading === 'n' && N_BEFORE.test(readings[index + 1] ?? '') ? "n'" : reading).join('');
}

/**
 * Quantas maneiras (até `limit`) existem de escrever `text` juntando as leituras das unidades.
 * Com `hepburn`, o "n" do ん não pode vir antes de vogal ou y (ali ele seria "n'").
 */
function countSegmentations(text: string, readings: string[], hepburn = false, limit = 2): number {
  const ways = new Array<number>(text.length + 1).fill(0);
  ways[0] = 1;
  for (let index = 0; index < text.length; index++) {
    if (!ways[index]) continue;
    for (const reading of readings) {
      if (!reading || !text.startsWith(reading, index)) continue;
      const end = index + reading.length;
      const options = hepburn && reading === 'n' ? (N_BEFORE.test(text.slice(end)) ? [] : [end]).concat(text[end] === "'" ? [end + 1] : []) : [end];
      for (const next of options) ways[next] = Math.min(limit, ways[next] + ways[index]);
    }
  }
  return ways[text.length];
}

const uniqueReadings = (units: KanaUnit[], read: (unit: KanaUnit) => string) => [...new Set(units.map(read).filter(Boolean))];

/**
 * Ouvir e digitar o romaji: a sequência é ambígua quando outra grafia em letras, que também se monta com os
 * kana conhecidos, soa igual (tokei × tokee, kou × koo, o + を × ou). Kana diferentes com o MESMO romaji
 * (かな × かんあ, じ × ぢ) não atrapalham: a resposta digitada é a mesma.
 */
export function isAmbiguousToHear(sequence: KanaUnit[], known: KanaUnit[]): boolean {
  const answer = sequence.map(audioRomaji).join('');
  const readings = uniqueReadings([...known, ...sequence], audioRomaji);
  return spellingsFor(soundKey(answer)).some((spelling) => spelling !== answer && countSegmentations(spelling, readings) > 0);
}

/**
 * Ver o romaji e montar com os kana: ambígua quando o romaji se divide em kana de mais de um jeito.
 * O romaji é escrito com `joinRomaji`, então kana (かな) e kan'a (かんあ), nyo (にょ) e n'yo (んよ) já se distinguem.
 */
export function isAmbiguousToSpell(sequence: KanaUnit[], known: KanaUnit[]): boolean {
  const prompt = joinRomaji(sequence.map((unit) => unit.romaji));
  return countSegmentations(prompt, uniqueReadings([...known, ...sequence], (unit) => unit.romaji), true) > 1;
}

/** Tipos de questão que sorteiam uma sequência de kana sem ser palavra, e a conferência de cada um. */
export const RANDOM_SEQUENCE_CHECKS = {
  'audio-type-sequence': isAmbiguousToHear,
  'romaji-tiles-chars': isAmbiguousToSpell,
  // Kana visíveis e resposta em romaji: かんあ e かな dão o mesmo "kana", a digitação aceita os dois.
  'sequence-type-romaji': () => false,
} as const satisfies Record<string, (sequence: KanaUnit[], known: KanaUnit[]) => boolean>;

export type RandomSequenceKind = keyof typeof RANDOM_SEQUENCE_CHECKS;
export const isRandomSequenceKind = (kind: string): kind is RandomSequenceKind => kind in RANDOM_SEQUENCE_CHECKS;

/** A sequência sorteada para este tipo de questão tem uma única resposta possível. */
export function hasSingleAnswer(kind: RandomSequenceKind, sequence: KanaUnit[], known: KanaUnit[]): boolean {
  return !RANDOM_SEQUENCE_CHECKS[kind](sequence, known);
}
