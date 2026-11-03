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
    },
    moduleBonusCoords: {
      'hiragana-vogais': [1318, 205],
    },
  };
}
if (!g.__nihongoJourneyStore.moduleBonusCoords) {
  g.__nihongoJourneyStore.moduleBonusCoords = {};
}

export function getJourneySteps(moduleId?: string): JourneyStep[] {
  if (!moduleId || !g.__nihongoJourneyStore?.moduleSteps[moduleId]) {
    return [...JOURNEY_STEPS];
  }
  return g.__nihongoJourneyStore.moduleSteps[moduleId];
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

export function exerciseIdForStep(step: string, steps = JOURNEY_STEPS): string | undefined {
  return steps.find((s) => s.key === step)?.exerciseId;
}
