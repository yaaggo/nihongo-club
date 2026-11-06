import { RANK_DOWN_TIMELINE, RANK_UP_TIMELINE, type RankTimeline } from '@/lib/ranking/timeline';

/**
 * Partituras (dados puros) das músicas de subida e de descida de elo, escritas sobre a linha do tempo da animação
 * (`lib/ranking/timeline.ts`): cada momento da música cai no momento correspondente da tela (parado, carregando, clímax, assentado).
 * Escala hirajoshi/in (ré, mi bemol/mi, fá, sol, lá, si bemol), de sabor japonês. Tempos em segundos a partir do início da tela.
 */
export type Voice =
  | 'koto'    // corda beliscada
  | 'bell'    // sino de templo (cauda longa)
  | 'pad'     // bordão que cresce devagar (attack = tempo de subida)
  | 'flute'   // sopro tipo shakuhachi, com vibrato
  | 'thump'   // pancada grave que cai de `freq` para `to`
  | 'riser'   // varredura de `freq` para `to` que vai ficando mais forte
  | 'noise';  // rajada de ruído filtrado (brilho de explosão ou vidro quebrando), `freq` = centro da faixa
export interface ScoreEvent { t: number; voice: Voice; freq?: number; to?: number; len: number; gain: number; attack?: number }
export type Score = ScoreEvent[];

// Notas (Hz)
const D3 = 146.83, Eb3 = 155.56, A3 = 220, D4 = 293.66, F4 = 349.23, G4 = 392, A4 = 440, Bb4 = 466.16;
const D5 = 587.33, Eb5 = 622.25, F5 = 698.46, G5 = 783.99, A5 = 880, Bb5 = 932.33, D6 = 1174.66, F6 = 1396.91, A6 = 1760, Bb6 = 1864.66;

const sec = (ms: number) => ms / 1000;

/** Subida: calma (elo antigo brilhando) → subida acelerada e cada vez mais aguda (carregando) → golpe no `burst` → faíscas → resolução em `settled`. */
export function rankUpScore(timeline: RankTimeline = RANK_UP_TIMELINE): Score {
  const c = sec(timeline.charge), b = sec(timeline.burst), s = sec(timeline.settled);
  const run = [A4, Bb4, D5, F5, A5, Bb5, D6, F6, A6, Bb6];
  const runAt = [0, 0.17, 0.32, 0.45, 0.56, 0.66, 0.75, 0.83, 0.9, 0.96].map((x) => x * (b - c) / 1.05);
  const events: ScoreEvent[] = [
    // parado: bordão e dois toques tranquilos
    { t: 0, voice: 'pad', freq: D3, len: s + 2.4, gain: 0.16, attack: 0.9 },
    { t: 0.1, voice: 'pad', freq: A3, len: s + 2.2, gain: 0.1, attack: 1.1 },
    { t: 0.12, voice: 'koto', freq: A4, len: 0.7, gain: 0.22 },
    { t: 0.5, voice: 'koto', freq: D5, len: 0.7, gain: 0.22 },
    // carregando: varredura que sobe e a corrida de notas que acelera até o instante do golpe
    { t: c, voice: 'riser', freq: 260, to: 1900, len: b - c, gain: 0.1 },
    ...run.map((freq, i): ScoreEvent => ({ t: c + runAt[i], voice: 'koto', freq, len: 0.5, gain: 0.2 + i * 0.018 })),
    // clímax exatamente no burst: pancada, brilho, acorde arpejado e sino
    { t: b, voice: 'thump', freq: 190, to: 45, len: 0.5, gain: 0.55 },
    { t: b, voice: 'noise', freq: 4200, len: 0.7, gain: 0.26 },
    ...[D4, D5, A5, D6, F6].flatMap((freq, i): ScoreEvent[] => [
      { t: b + i * 0.03, voice: 'koto', freq, len: 2.2, gain: 0.3 },
      { t: b + i * 0.03, voice: 'bell', freq, len: 2.4, gain: 0.16 },
    ]),
    { t: b, voice: 'bell', freq: A5, len: 1.4, gain: 0.3 },
    // faíscas (as letras do nome entram): suspiro descendente
    ...[F6, D6, Bb5, A5, F5].map((freq, i): ScoreEvent => ({ t: b + 0.55 + i * 0.14, voice: 'koto', freq, len: 0.55, gain: 0.22 })),
    // assentado: sino de resolução
    { t: s, voice: 'bell', freq: D5, len: 2.4, gain: 0.28 },
    { t: s + 0.18, voice: 'bell', freq: A4, len: 2.2, gain: 0.2 },
    { t: s, voice: 'pad', freq: D4, len: 2.4, gain: 0.12, attack: 0.2 },
  ];
  return events.sort((x, y) => x.t - y.t);
}

/**
 * Descida: calma triste (elo antigo se apagando) → tensão grave, batidas de coração cada vez mais próximas (tremor) → quebra no
 * `burst` (impacto, vidro e notas despencando) → melodia solitária de flauta enquanto o elo novo, mais baixo, aparece em `settled`.
 */
export function rankDownScore(timeline: RankTimeline = RANK_DOWN_TIMELINE): Score {
  const c = sec(timeline.charge), b = sec(timeline.burst), s = sec(timeline.settled);
  const events: ScoreEvent[] = [
    // parado: bordão grave e um sino distante
    { t: 0, voice: 'pad', freq: D3, len: s + 3.2, gain: 0.18, attack: 0.7 },
    { t: 0.1, voice: 'bell', freq: A4, len: 1.8, gain: 0.18 },
    // carregando: segunda menor (ré + mi bemol) crescendo, varredura que desce e batidas de coração cada vez mais próximas
    { t: c, voice: 'pad', freq: Eb3, len: b - c + 1.4, gain: 0.15, attack: (b - c) * 0.9 },
    { t: c, voice: 'riser', freq: 620, to: 140, len: b - c, gain: 0.08 },
    ...[0, 0.5, 0.88, 1.12].map((x): ScoreEvent => ({ t: c + x * (b - c) / 1.2, voice: 'thump', freq: 90, to: 55, len: 0.3, gain: 0.22 + x * 0.1 })),
    // clímax exatamente no burst: impacto, vidro quebrando e notas despencando
    { t: b, voice: 'thump', freq: 230, to: 34, len: 0.9, gain: 0.62 },
    { t: b, voice: 'noise', freq: 5200, len: 0.55, gain: 0.26 },
    ...[Bb5, A5, G5, Eb5, D5, Bb4].map((freq, i): ScoreEvent => ({ t: b + i * 0.09, voice: 'koto', freq, len: 0.9, gain: 0.3 - i * 0.02 })),
    // o elo novo, mais baixo, surge: melodia solitária de flauta
    { t: b + 0.7, voice: 'flute', freq: Bb4, len: 0.8, gain: 0.2 },
    { t: b + 1.5, voice: 'flute', freq: A4, len: 0.8, gain: 0.2 },
    { t: b + 2.3, voice: 'flute', freq: G4, len: 1.0, gain: 0.2 },
    // assentado: sino grave e a nota final da flauta
    { t: s, voice: 'bell', freq: D4, len: 3.2, gain: 0.24 },
    { t: s + 0.5, voice: 'flute', freq: D4, len: 2.2, gain: 0.18 },
    { t: s + 0.2, voice: 'koto', freq: F4, len: 1.6, gain: 0.12 },
  ];
  return events.sort((x, y) => x.t - y.t);
}

/** Duração total (s): o fim da última nota. */
export const scoreLength = (score: Score) => Math.max(...score.map((event) => event.t + event.len));
