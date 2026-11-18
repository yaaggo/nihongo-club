import { kanaTypeInput, type KanaTypeAmount, type KanaTypeDuration, type KanaTypeScript, type KanaTypeWord } from './kana-type';

export const KANA_TYPE_DURATIONS = [10, 20, 30] as const;
export const KANA_TYPE_AMOUNTS = [10, 25, 'all'] as const;
export const KANA_TYPE_SCRIPTS = { romaji: 'Romaji', hiragana: 'Hiragana' } as const;

export type KanaTypeConfig = { script: KanaTypeScript } & (
  { mode: 'time'; goal: KanaTypeDuration } | { mode: 'words'; goal: KanaTypeAmount }
);
export type KanaTypeSample = { ms: number; speed: number; raw: number; errors: number };
export type KanaTypeHeatWord = { word: string; ms: number; errors: number; state: 'right' | 'wrong' | 'partial' };

export interface KanaTypeSummary {
  config: KanaTypeConfig;
  elapsedMs: number;
  speed: number;
  accuracy: number;
}

export interface KanaTypeResult {
  summary: KanaTypeSummary;
  raw: number;
  consistency: number;
  units: { correct: number; wrong: number; extra: number; missing: number };
  rightWords: number;
  wrongWords: number;
  errors: number;
  samples: KanaTypeSample[];
  heat: KanaTypeHeatWord[];
}

export interface KanaTypeSavedSummary {
  id: string;
  createdAt: string;
  previousBest: number | null;
  summary: KanaTypeSummary;
}

export type KanaTypeSavedResult = KanaTypeSavedSummary & { result: KanaTypeResult };

interface WordScore {
  correct: number;
  wrong: number;
  extra: number;
  missing: number;
  space: number;
  state: KanaTypeHeatWord['state'];
}

interface Bucket { correct: number; typed: number; errors: number }
const emptyScore: WordScore = { correct: 0, wrong: 0, extra: 0, missing: 0, space: 0, state: 'partial' };
const typedUnits = (score: WordScore) => score.correct + score.wrong + score.extra + score.space;
const correctUnits = (score: WordScore) => score.correct + (score.state === 'right' ? score.space : 0);
const errors = (score: WordScore) => score.wrong + score.extra + score.missing;

export const kanaTypeUnit = (script: KanaTypeScript) => script === 'romaji' ? 'WPM' : 'KPM';
export const kanaTypeSpeedLabel = (script: KanaTypeScript) => script === 'romaji' ? 'Palavras por minuto' : 'Kana por minuto';
export const kanaTypeModeLabel = (config: KanaTypeConfig) => config.mode === 'time' ? `Tempo · ${config.goal} s`
  : config.goal === 'all' ? 'Todas as palavras' : `${config.goal} palavras`;

const oneDecimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const formatKanaTypeSpeed = (value: number) => oneDecimal.format(value);
export const formatKanaTypeTime = (ms: number) => ms < 60_000 ? `${oneDecimal.format(ms / 1_000)} s`
  : `${Math.floor(ms / 60_000)} min ${Math.floor(ms / 1_000) % 60} s`;

function rate(units: number, ms: number, script: KanaTypeScript) {
  return Math.round(units * 600_000 / Math.max(250, ms) / (script === 'romaji' ? 5 : 1)) / 10;
}

function grade(raw: string, word: KanaTypeWord, submitted: boolean, script: KanaTypeScript, finished: boolean): WordScore {
  if (!raw) return emptyScore;
  const target = word[script];
  const final = kanaTypeInput(raw, word, script, true);
  const value = script === 'hiragana' && !submitted && !finished && final !== target
    ? kanaTypeInput(raw, word, script, false).replace(/[a-z]+$/, '') : final;
  let correct = 0;
  const overlap = Math.min(value.length, target.length);
  for (let index = 0; index < overlap; index++) if (value[index] === target[index]) correct++;
  const wrong = overlap - correct;
  const extra = Math.max(0, value.length - target.length);
  return { correct, wrong, extra,
    missing: submitted ? Math.max(0, target.length - value.length) : 0,
    space: submitted && script === 'romaji' ? 1 : 0,
    state: value === target ? 'right' : submitted || wrong || extra ? 'wrong' : 'partial',
  };
}

export function createKanaTypeTrace() {
  let text = '';
  let elapsed = 0;
  let active = 0;
  let correct = 0;
  let typed = 0;
  let mistakes = 0;
  const scores: WordScore[] = [];
  const visits = new Map<number, { ms: number; errors: number; entered: boolean }>();
  const buckets = new Map<number, Bucket>();

  function update(value: string, words: readonly KanaTypeWord[], script: KanaTypeScript, ms: number, finished = false) {
    const next = value.split(' ');
    const before = text.split(' ');
    const end = next.length - 1;
    if (words[active]) {
      const previous = visits.get(active) ?? { ms: 0, errors: 0, entered: false };
      previous.ms += Math.max(0, ms - elapsed);
      visits.set(active, previous);
    }
    let addedTyped = 0;
    let addedErrors = 0;
    const inserting = value.length >= text.length;
    const size = Math.min(words.length, Math.max(next.length, before.length));

    for (let index = 0; index < size; index++) {
      const submitted = index < end;
      if (next[index] === before[index] && submitted === (index < before.length - 1) && !(finished && index === end)) continue;
      const priorScore = scores[index] ?? emptyScore;
      const score = grade(next[index] ?? '', words[index], submitted, script, finished);
      scores[index] = score;
      correct += correctUnits(score) - correctUnits(priorScore);
      if (!next[index]) continue;
      const visit = visits.get(index) ?? { ms: 0, errors: 0, entered: true };
      visit.entered = true;
      if (inserting) {
        const newErrors = Math.max(0, errors(score) - errors(priorScore));
        visit.errors += newErrors;
        addedErrors += newErrors;
        addedTyped += Math.max(0, typedUnits(score) - typedUnits(priorScore));
      }
      visits.set(index, visit);
    }

    mistakes += addedErrors;
    typed += addedTyped;
    const second = Math.max(0, Math.ceil(ms / 1_000) - 1);
    const saved = buckets.get(second);
    buckets.set(second, { correct, typed: (saved?.typed ?? 0) + addedTyped, errors: (saved?.errors ?? 0) + addedErrors });
    active = end;
    text = value;
    elapsed = ms;
  }

  function finish(value: string, words: readonly KanaTypeWord[], config: KanaTypeConfig, ms: number): KanaTypeResult {
    const elapsedMs = Math.max(1, Math.round(ms));
    update(value, words, config.script, elapsedMs, true);
    const totals = { correct: 0, wrong: 0, extra: 0, missing: 0 };
    let rightWords = 0;
    let wrongWords = 0;
    const heat = [...visits].filter(([, visit]) => visit.entered).map(([index, visit]) => {
      const score = scores[index] ?? emptyScore;
      totals.correct += score.correct;
      totals.wrong += score.wrong;
      totals.extra += score.extra;
      totals.missing += score.missing;
      if (score.state === 'right') rightWords++;
      if (score.state === 'wrong') wrongWords++;
      return { word: words[index][config.script], ms: Math.round(visit.ms), errors: visit.errors, state: score.state };
    });
    const samples: KanaTypeSample[] = [];
    const step = Math.max(1, Math.ceil(elapsedMs / 60_000));
    const stepMs = step * 1_000;
    let accumulated = 0;
    for (let start = 0; start < elapsedMs; start += stepMs) {
      const end = Math.min(elapsedMs, start + stepMs);
      let raw = 0;
      let count = 0;
      for (let second = start / 1_000; second < end / 1_000; second++) {
        const bucket = buckets.get(second);
        if (!bucket) continue;
        accumulated = bucket.correct;
        raw += bucket.typed;
        count += bucket.errors;
      }
      samples.push({ ms: end, speed: rate(accumulated, end, config.script), raw: rate(raw, end - start, config.script), errors: count });
    }
    const intervals = samples.filter((sample, i) => i === 0 || sample.ms - samples[i - 1].ms >= stepMs / 2);
    const average = intervals.reduce((sum, point) => sum + point.raw, 0) / intervals.length;
    const deviation = Math.sqrt(intervals.reduce((sum, point) => sum + (point.raw - average) ** 2, 0) / intervals.length);
    return {
      summary: { config, elapsedMs, speed: rate(correct, elapsedMs, config.script),
        accuracy: totals.correct + mistakes ? Math.round(100 * totals.correct / (totals.correct + mistakes)) : 0 },
      raw: rate(typed, elapsedMs, config.script), consistency: average ? Math.max(0, Math.round(100 * (1 - deviation / average))) : 0,
      units: totals, rightWords, wrongWords, errors: mistakes, samples, heat,
    };
  }

  return { update, finish };
}
