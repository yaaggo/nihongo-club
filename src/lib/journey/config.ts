import { cache } from 'react';
import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { getJourneySteps, getBonusCoords, normalizeJourneyTitles, type JourneyStep } from './steps';
export type { JourneyStep } from './steps';

export interface PersistedJourneyConfig {
  steps: JourneyStep[];
  bonusCoords: [number, number];
  moduleUpdates?: { title?: string; description?: string; estimatedMinutes?: number; icon?: string };
}
const local = new Map<string, PersistedJourneyConfig>();

// Todas as jornadas numa consulta só por renderização (a tela Aprender e o desbloqueio liam módulo a módulo).
type JourneyRow = { module_id: string; steps: JourneyStep[]; bonus_coords: [number, number]; module_updates?: PersistedJourneyConfig['moduleUpdates'] };
const getAllJourneyRows = cache(async (): Promise<Map<string, JourneyRow>> => {
  const { data, error } = await supabase!.from('module_journey_configs').select('*');
  if (error) throw new Error(`Não foi possível carregar a jornada: ${error.message}`);
  return new Map((data as JourneyRow[]).map((row) => [row.module_id, row]));
});

const fromRow = (moduleId: string, data: JourneyRow | undefined): PersistedJourneyConfig => data
  ? { steps: normalizeJourneyTitles(data.steps), bonusCoords: data.bonus_coords, moduleUpdates: data.module_updates ?? {} }
  : { steps: getJourneySteps(moduleId), bonusCoords: getBonusCoords(moduleId), moduleUpdates: {} };

export const getPersistedJourneyConfig = cache(async (moduleId: string): Promise<PersistedJourneyConfig> => {
  if (!supabase) return structuredClone(local.get(moduleId) ?? { steps: getJourneySteps(moduleId), bonusCoords: getBonusCoords(moduleId), moduleUpdates: {} });
  return fromRow(moduleId, (await getAllJourneyRows()).get(moduleId));
});

/** Jornadas de vários módulos com uma única leitura (nas rotas de API, onde não há dedupe por renderização). */
export async function getPersistedJourneyConfigs(moduleIds: string[]): Promise<Map<string, PersistedJourneyConfig>> {
  if (!supabase) return new Map(await Promise.all(moduleIds.map(async (id) => [id, await getPersistedJourneyConfig(id)] as const)));
  const rows = await getAllJourneyRows();
  return new Map(moduleIds.map((id) => [id, fromRow(id, rows.get(id))]));
}

export async function savePersistedJourneyConfig(moduleId: string, config: PersistedJourneyConfig): Promise<PersistedJourneyConfig> {
  const { MODULES, EXERCISES } = await getContent();
  if (!MODULES.some((m) => m.id === moduleId)) throw new Error('Módulo não encontrado.');
  const { steps, bonusCoords, moduleUpdates = {} } = config;
  const coordsValid = (c: unknown): boolean => Array.isArray(c) && c.length === 2 && c.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0) && c[0] <= 1672 && c[1] <= 941;
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 12 || steps[0].key !== 'learn' || steps.at(-1)?.key !== 'summit' || new Set(steps.map((s) => s.key)).size !== steps.length || !coordsValid(bonusCoords)) throw new Error('Jornada inválida: comece em Aprender e termine no Desafio final.');
  for (const step of steps) {
    if (typeof step.key !== 'string' || !/^[a-z_]+$/.test(step.key) || typeof step.title !== 'string' || !step.title.trim() || step.title.length > 120 || typeof step.description !== 'string' || step.description.length > 1000 || (step.coords && !coordsValid(step.coords))) throw new Error('Nível ou posição inválida.');
    if (!['learn', 'writing', 'words'].includes(step.key) && !step.exerciseId) throw new Error('Cada nível de treino precisa de um exercício.');
    if (step.exerciseId && !EXERCISES.some((e) => e.id === step.exerciseId && e.module_id === moduleId)) throw new Error('O exercício deve pertencer ao módulo.');
  }
  if ((moduleUpdates.title !== undefined && (typeof moduleUpdates.title !== 'string' || !moduleUpdates.title.trim() || moduleUpdates.title.length > 150)) ||
    (moduleUpdates.description !== undefined && (typeof moduleUpdates.description !== 'string' || moduleUpdates.description.length > 2000)) ||
    (moduleUpdates.icon !== undefined && (typeof moduleUpdates.icon !== 'string' || moduleUpdates.icon.length > 20)) ||
    (moduleUpdates.estimatedMinutes !== undefined && (!Number.isInteger(moduleUpdates.estimatedMinutes) || moduleUpdates.estimatedMinutes < 1 || moduleUpdates.estimatedMinutes > 600))) throw new Error('Informações do módulo inválidas.');
  const result = { steps: steps.map((s, i) => ({ ...s, number: i + 1 })), bonusCoords, moduleUpdates };
  if (supabase) {
    const { error } = await supabase.rpc('save_module_journey', { p_module_id: moduleId, p_steps: result.steps, p_bonus_coords: bonusCoords, p_module_updates: moduleUpdates });
    if (error) throw new Error(`Não foi possível salvar a jornada: ${error.message}`);
  } else {
    local.set(moduleId, structuredClone(result));
  }
  return result;
}
