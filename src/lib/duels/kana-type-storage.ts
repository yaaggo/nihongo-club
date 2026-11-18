import { supabase } from '@/lib/db/client';
import { RequestError } from '@/lib/http/request';
import { KANA_TYPE_AMOUNTS, KANA_TYPE_DURATIONS, type KanaTypeConfig, type KanaTypeHeatWord,
  type KanaTypeResult, type KanaTypeSample, type KanaTypeSavedResult, type KanaTypeSavedSummary } from './kana-type-result';

const summaryColumns = 'id,created_at,previous_best,summary:result->summary';
const pageSize = 20;
const log = globalThis as typeof globalThis & { kanaTypeResults?: Map<string, Map<string, KanaTypeSavedResult>> };
const memory = () => log.kanaTypeResults ??= new Map();

const validId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function kanaTypeId(value: unknown) {
  if (typeof value !== 'string' || !validId.test(value)) throw new RequestError('Sessão de treino inválida.');
  return value.toLowerCase();
}

export function kanaTypeConfig(script: unknown, mode: unknown, goal: unknown): KanaTypeConfig {
  if (script === 'romaji' || script === 'hiragana') {
    if (mode === 'time') {
      const duration = KANA_TYPE_DURATIONS.find((option) => option === goal);
      if (duration) return { script, mode, goal: duration };
    }
    if (mode === 'words') {
      const amount = KANA_TYPE_AMOUNTS.find((option) => option === goal);
      if (amount) return { script, mode, goal: amount };
    }
  }
  throw new RequestError('Modo de treino inválido.');
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RequestError('Resultado inválido.');
  return value as Record<string, unknown>;
}

function number(value: unknown, max = 1_000_000, integer = true) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) {
    throw new RequestError('Métrica de treino inválida.');
  }
  return value;
}

export function readKanaTypeResult(value: unknown): KanaTypeResult {
  const data = object(value);
  const summary = object(data.summary);
  const variant = object(summary.config);
  const config = kanaTypeConfig(variant.script, variant.mode, variant.goal);
  const elapsedMs = number(summary.elapsedMs, 86_400_000);
  const units = object(data.units);
  if (elapsedMs < 1 || (config.mode === 'time' && elapsedMs !== config.goal * 1_000) ||
      !Array.isArray(data.samples) || !data.samples.length || data.samples.length > 60 ||
      !Array.isArray(data.heat)) throw new RequestError('Resultado inválido.');
  let lastMs = 0;
  const samples = data.samples.map((value): KanaTypeSample => {
    const sample = object(value);
    const ms = number(sample.ms, elapsedMs);
    if (ms <= lastMs) throw new RequestError('Amostras fora de ordem.');
    lastMs = ms;
    return { ms, speed: number(sample.speed, 1_000_000, false), raw: number(sample.raw, 1_000_000, false), errors: number(sample.errors) };
  });
  if (lastMs !== elapsedMs) throw new RequestError('Resultado incompleto.');
  const wordPattern = config.script === 'hiragana' ? /^[ぁ-ゖ]{1,150}$/ : /^[a-z'-]{1,150}$/;
  const heat = data.heat.map((value): KanaTypeHeatWord => {
    const entry = object(value);
    if (typeof entry.word !== 'string' || !wordPattern.test(entry.word) ||
        (entry.state !== 'right' && entry.state !== 'wrong' && entry.state !== 'partial')) throw new RequestError('Palavra inválida.');
    return { word: entry.word, state: entry.state, ms: number(entry.ms, elapsedMs), errors: number(entry.errors) };
  });
  return {
    summary: { config, elapsedMs, speed: Math.round(number(summary.speed, 1_000_000, false) * 10) / 10, accuracy: number(summary.accuracy, 100) },
    raw: number(data.raw, 1_000_000, false), consistency: number(data.consistency, 100),
    units: { correct: number(units.correct), wrong: number(units.wrong), extra: number(units.extra), missing: number(units.missing) },
    rightWords: number(data.rightWords, heat.length), wrongWords: number(data.wrongWords, heat.length), errors: number(data.errors),
    samples, heat,
  };
}

export async function saveKanaTypeResult(userId: string, id: string, result: KanaTypeResult) {
  const { config } = result.summary;
  if (!supabase) {
    const sessions = memory().get(userId) ?? new Map<string, KanaTypeSavedResult>();
    const prior = sessions.get(id);
    if (prior) {
      if (JSON.stringify(prior.result) !== JSON.stringify(result)) throw new RequestError('O treino já foi salvo com outros dados.', 409);
      return { createdAt: prior.createdAt, previousBest: prior.previousBest };
    }
    const previousBest = bestOf([...sessions.values()], config);
    const createdAt = new Date().toISOString();
    sessions.set(id, { id, createdAt, previousBest, summary: result.summary, result });
    memory().set(userId, sessions);
    return { createdAt, previousBest };
  }
  const { data, error } = await supabase.rpc('save_kana_type_result', { p_user_id: userId, p_id: id, p_result: result }).single<{ created_at: string; previous_best: number | null }>();
  if (error?.message === 'kana_type_result_conflict') throw new RequestError('O treino já foi salvo com outros dados.', 409);
  if (error || !data) throw new Error('Falha ao salvar o treino.');
  return { createdAt: data.created_at, previousBest: data.previous_best };
}

function sameVariant(attempt: KanaTypeSavedSummary, config: KanaTypeConfig) {
  const variant = attempt.summary.config;
  return variant.script === config.script && variant.mode === config.mode && variant.goal === config.goal;
}

function bestOf(attempts: KanaTypeSavedSummary[], config: KanaTypeConfig) {
  return attempts.reduce<number | null>((best, entry) => {
    const speed = entry.summary.speed;
    return sameVariant(entry, config) && speed > (best ?? 0) ? speed : best;
  }, null);
}

interface AttemptRow {
  id: string;
  created_at: string;
  previous_best: number | null;
  summary: KanaTypeSavedSummary['summary'];
}

function readSummary(row: AttemptRow): KanaTypeSavedSummary {
  return { id: row.id, createdAt: row.created_at, previousBest: row.previous_best, summary: row.summary };
}

export async function listKanaTypeResults(userId: string, config: KanaTypeConfig, offset: number) {
  const db = supabase;
  if (!db) {
    const sessions = [...(memory().get(userId)?.values() ?? [])].filter((item) => sameVariant(item, config)).reverse();
    const rows = sessions.slice(offset, offset + pageSize + 1);
    return { sessions: rows.slice(0, pageSize).map(({ id, createdAt, previousBest, summary }) => ({ id, createdAt, previousBest, summary })),
      best: bestOf(sessions, config), hasMore: rows.length > pageSize };
  }

  const byVariant = (columns: string) => db.from('kana_type_results').select(columns).eq('user_id', userId)
    .eq('script', config.script).eq('mode', config.mode).eq('goal', String(config.goal));
  const [page, record] = await Promise.all([
    byVariant(summaryColumns).order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize).returns<AttemptRow[]>(),
    byVariant('speed').gt('speed', 0).order('speed', { ascending: false }).limit(1).maybeSingle<{ speed: number }>(),
  ]);
  if (page.error || record.error) throw new Error('Falha ao consultar o histórico.');
  return { sessions: page.data.slice(0, pageSize).map(readSummary), best: record.data?.speed ?? null, hasMore: page.data.length > pageSize };
}

export async function getKanaTypeResult(userId: string, id: string): Promise<KanaTypeSavedResult | null> {
  if (!supabase) return memory().get(userId)?.get(id) ?? null;
  const { data, error } = await supabase.from('kana_type_results').select(`${summaryColumns},result`)
    .eq('user_id', userId).eq('id', id).maybeSingle<AttemptRow & { result: KanaTypeResult }>();
  if (error) throw new Error('Falha ao consultar o treino.');
  return data ? { ...readSummary(data), result: data.result } : null;
}
