import { supabase } from '@/lib/db';
export type StepKey = 'learn' | 'questions' | 'writing' | 'romaji' | 'words' | 'summit' | string;
export type StepState = 'completed' | 'current' | 'locked';

export interface JourneyStep {
  key: StepKey;
  number: number;
  title: string;
  description: string;
  exerciseId?: string;
  exerciseType?: string;
  questionCount?: number;
  coords?: [number, number];
}

export const JOURNEY_STEPS: JourneyStep[] = [
  { key: 'learn', number: 1, title: 'Aprender os caracteres', description: 'Conheça os caracteres e o que cada um representa.' },
  { key: 'questions', number: 2, title: 'Perguntas e respostas', description: 'Teste o que aprendeu com os caracteres.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
  { key: 'writing', number: 3, title: 'Escrita dos caracteres', description: 'Pratique o traçado de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji para caractere', description: 'Exercício inverso: leia o romaji e escolha o caractere.', exerciseId: 'ex-hiragana-vowels-romaji-to-char' },
  { key: 'words', number: 5, title: 'Palavras com vogais', description: 'Aplique tudo em palavras formadas só com vogais.', exerciseId: 'ex-hiragana-vowels-words' },
  { key: 'summit', number: 6, title: 'Desafio final', description: 'Teste final do módulo.', exerciseId: 'ex-hiragana-vowels-mixed' },
];

export const LINHA_K_JOURNEY_STEPS: JourneyStep[] = [
  { key: 'learn', number: 1, title: 'Aprender Linha K', description: 'Conheça か, き, く, け, こ e seus sons.' },
  { key: 'questions', number: 2, title: 'Perguntas e respostas', description: 'Teste sua leitura e audição dos caracteres da Linha K.', exerciseId: 'ex-hiragana-k-char-romaji' },
  { key: 'writing', number: 3, title: 'Caligrafia Linha K', description: 'Pratique a ordem e precisão dos traços de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji para caractere', description: 'Exercício reverso com teclado virtual contendo Vogais e Linha K.', exerciseId: 'ex-hiragana-k-romaji-char' },
  { key: 'words', number: 5, title: 'Palavras Linha K e Vogais', description: 'Aprenda e monte palavras com 2, 3 e 4 hiraganas acumulados.', exerciseId: 'ex-hiragana-k-words' },
  { key: 'summit', number: 6, title: 'Desafio final ⛩️', description: 'Desafio definitivo no Portão Torii do Monte Fuji.', exerciseId: 'ex-hiragana-k-mixed' },
];

// Content Store Global para persistência de trilhas personalizadas por módulo
interface JourneyStore {
  moduleSteps: Record<string, JourneyStep[]>;
  moduleBonusCoords: Record<string, [number, number]>;
}

const DEFAULT_BONUS_COORDS: [number, number] = [1318, 205];

const g = globalThis as unknown as { __nihongoJourneyStore?: JourneyStore };
if (!g.__nihongoJourneyStore) {
  g.__nihongoJourneyStore = {
    moduleSteps: {
      'hiragana-vogais': [...JOURNEY_STEPS],
      'hiragana-linha-k': [...LINHA_K_JOURNEY_STEPS],
    },
    moduleBonusCoords: {
      'hiragana-vogais': [1318, 205],
      'hiragana-linha-k': [1318, 205],
    },
  };
}
if (!g.__nihongoJourneyStore.moduleSteps) {
  g.__nihongoJourneyStore.moduleSteps = {};
}
if (!g.__nihongoJourneyStore.moduleSteps['hiragana-vogais']) {
  g.__nihongoJourneyStore.moduleSteps['hiragana-vogais'] = [...JOURNEY_STEPS];
}
if (!g.__nihongoJourneyStore.moduleSteps['hiragana-linha-k']) {
  g.__nihongoJourneyStore.moduleSteps['hiragana-linha-k'] = [...LINHA_K_JOURNEY_STEPS];
}
if (!g.__nihongoJourneyStore.moduleBonusCoords) {
  g.__nihongoJourneyStore.moduleBonusCoords = {};
}
if (!g.__nihongoJourneyStore.moduleBonusCoords['hiragana-vogais']) {
  g.__nihongoJourneyStore.moduleBonusCoords['hiragana-vogais'] = [1318, 205];
}
if (!g.__nihongoJourneyStore.moduleBonusCoords['hiragana-linha-k']) {
  g.__nihongoJourneyStore.moduleBonusCoords['hiragana-linha-k'] = [1318, 205];
}

export function getJourneySteps(moduleId?: string): JourneyStep[] {
  if (!moduleId) {
    return [...JOURNEY_STEPS];
  }
  if (g.__nihongoJourneyStore?.moduleSteps?.[moduleId]) {
    return g.__nihongoJourneyStore.moduleSteps[moduleId];
  }
  if (moduleId === 'hiragana-linha-k') {
    return [...LINHA_K_JOURNEY_STEPS];
  }
  return [...JOURNEY_STEPS];
}

export function saveJourneySteps(moduleId: string, steps: JourneyStep[]): JourneyStep[] {
  if (!g.__nihongoJourneyStore) {
    g.__nihongoJourneyStore = { moduleSteps: {}, moduleBonusCoords: {} };
  }
  // Renumera os passos de 1 a N
  const renumbered = steps.map((s, idx) => ({ ...s, number: idx + 1 }));
  g.__nihongoJourneyStore.moduleSteps[moduleId] = renumbered;
  return renumbered;
}

export function getBonusCoords(moduleId?: string): [number, number] {
  if (!moduleId || !g.__nihongoJourneyStore?.moduleBonusCoords?.[moduleId]) {
    return DEFAULT_BONUS_COORDS;
  }
  return g.__nihongoJourneyStore.moduleBonusCoords[moduleId];
}

export function saveBonusCoords(moduleId: string, coords: [number, number]): [number, number] {
  if (!g.__nihongoJourneyStore) {
    g.__nihongoJourneyStore = { moduleSteps: {}, moduleBonusCoords: {} };
  }
  if (!g.__nihongoJourneyStore.moduleBonusCoords) {
    g.__nihongoJourneyStore.moduleBonusCoords = {};
  }
  g.__nihongoJourneyStore.moduleBonusCoords[moduleId] = coords;
  return coords;
}

export function computeStepStates(
  done: ReadonlySet<string>,
  isAdmin = false,
  steps: JourneyStep[] = JOURNEY_STEPS
): Record<string, StepState> {
  const states = {} as Record<string, StepState>;
  if (isAdmin) {
    for (const step of steps) {
      states[step.key] = done.has(step.key) ? 'completed' : 'current';
    }
    return states;
  }
  let currentAssigned = false;
  for (const step of steps) {
    if (done.has(step.key) && !currentAssigned) {
      states[step.key] = 'completed';
    } else if (!currentAssigned) {
      states[step.key] = 'current';
      currentAssigned = true;
    } else {
      states[step.key] = 'locked';
    }
  }
  return states;
}

export function canComplete(done: ReadonlySet<string>, step: string, isAdmin = false, steps = JOURNEY_STEPS): boolean {
  if (isAdmin) return true;
  return computeStepStates(done, false, steps)[step] !== 'locked';
}

export function exerciseIdForStep(
  step: string,
  moduleIdOrSteps?: string | JourneyStep[],
  stepsFallback = JOURNEY_STEPS
): string | undefined {
  let steps: JourneyStep[];
  if (Array.isArray(moduleIdOrSteps)) {
    steps = moduleIdOrSteps;
  } else if (typeof moduleIdOrSteps === 'string') {
    steps = getJourneySteps(moduleIdOrSteps);
  } else {
    steps = stepsFallback;
  }
  return steps.find((s) => s.key === step)?.exerciseId;
}

export interface PersistedJourneyConfig {
  steps: JourneyStep[];
  bonusCoords: [number, number];
  moduleUpdates?: {
    title?: string;
    description?: string;
    estimatedMinutes?: number;
    icon?: string;
  };
}

export async function getPersistedJourneyConfig(moduleId: string): Promise<PersistedJourneyConfig> {
  // 1. Tenta carregar do Supabase (Compartilhado entre todas as instâncias do Vercel e todos os usuários)
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('module_journey_configs')
        .select('*')
        .eq('module_id', moduleId)
        .maybeSingle();

      if (!error && data && Array.isArray(data.steps) && data.steps.length > 0) {
        // Atualiza o fallback local também
        saveJourneySteps(moduleId, data.steps as JourneyStep[]);
        if (Array.isArray(data.bonus_coords) && data.bonus_coords.length === 2) {
          saveBonusCoords(moduleId, data.bonus_coords as [number, number]);
        }

        return {
          steps: data.steps as JourneyStep[],
          bonusCoords: (Array.isArray(data.bonus_coords) && data.bonus_coords.length === 2)
            ? (data.bonus_coords as [number, number])
            : DEFAULT_BONUS_COORDS,
          moduleUpdates: data.module_updates || {},
        };
      }
    } catch (err) {
      console.warn('Erro ao consultar Supabase module_journey_configs:', err);
    }
  }

  // 2. Fallback para memória local
  return {
    steps: getJourneySteps(moduleId),
    bonusCoords: getBonusCoords(moduleId),
    moduleUpdates: {},
  };
}

export async function savePersistedJourneyConfig(
  moduleId: string,
  config: {
    steps: JourneyStep[];
    bonusCoords: [number, number];
    moduleUpdates?: Record<string, any>;
  }
): Promise<PersistedJourneyConfig> {
  const renumberedSteps = saveJourneySteps(moduleId, config.steps);
  const updatedBonusCoords = saveBonusCoords(moduleId, config.bonusCoords);

  // Salva no Supabase para que reflita imediatamente no deploy da Vercel para todos os alunos
  if (supabase) {
    try {
      const { error } = await supabase
        .from('module_journey_configs')
        .upsert({
          module_id: moduleId,
          steps: renumberedSteps,
          bonus_coords: updatedBonusCoords,
          module_updates: config.moduleUpdates || {},
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error('Erro ao salvar no Supabase module_journey_configs:', error);
      }
    } catch (err) {
      console.error('Falha ao upsertar module_journey_configs no Supabase:', err);
    }
  }

  return {
    steps: renumberedSteps,
    bonusCoords: updatedBonusCoords,
    moduleUpdates: config.moduleUpdates,
  };
}
