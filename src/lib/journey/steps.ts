import { FUJI_SUMMIT } from './geometry';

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
  { key: 'learn', number: 1, title: 'Introdução', description: 'Conheça os caracteres e o que cada um representa.' },
  { key: 'questions', number: 2, title: 'Quiz', description: 'Teste o que aprendeu com os caracteres.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
  { key: 'writing', number: 3, title: 'Caligrafia', description: 'Pratique o traçado de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji', description: 'Exercício inverso: leia o romaji e escolha o caractere.', exerciseId: 'ex-hiragana-vowels-romaji-to-char' },
  { key: 'words', number: 5, title: 'Palavras', description: 'Aprenda e pratique palavras sem cronômetro, com dificuldade crescente.' },
  { key: 'words_speedrun', number: 6, title: 'Quiz', description: 'Leitura, significado, montagem e audição de palavras valendo tempo.', exerciseId: 'ex-hiragana-vowels-words-speedrun' },
  { key: 'summit', number: 7, title: 'Desafio final', description: '32 questões de dificuldade crescente: todos os formatos e conteúdos aprendidos.', exerciseId: 'ex-hiragana-vowels-final' },
];

export const LINHA_K_JOURNEY_STEPS: JourneyStep[] = [
  { key: 'learn', number: 1, title: 'Introdução', description: 'Conheça か, き, く, け, こ e seus sons.' },
  { key: 'questions', number: 2, title: 'Quiz', description: 'Teste sua leitura e audição dos caracteres da Linha K.', exerciseId: 'ex-hiragana-k-char-romaji' },
  { key: 'writing', number: 3, title: 'Caligrafia', description: 'Pratique a ordem e precisão dos traços de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji', description: 'Exercício reverso com teclado virtual contendo Vogais e Linha K.', exerciseId: 'ex-hiragana-k-romaji-char' },
  { key: 'words', number: 5, title: 'Palavras', description: 'Pratique palavras da Linha K e das vogais, sem cronômetro.' },
  { key: 'words_speedrun', number: 6, title: 'Quiz', description: 'Teste o vocabulário acumulado com cronômetro e sem ajuda.', exerciseId: 'ex-hiragana-k-words-speedrun' },
  { key: 'summit', number: 7, title: 'Desafio final', description: '40 questões progressivas com palavras, Linha K e vogais acumuladas.', exerciseId: 'ex-hiragana-k-final' },
];

export const LINHA_S_JOURNEY_STEPS: JourneyStep[] = [
  { key: 'learn', number: 1, title: 'Introdução', description: 'Conheça さ, し, す, せ, そ e seus sons.' },
  { key: 'questions', number: 2, title: 'Quiz', description: 'Teste sua leitura e audição dos caracteres da Linha S.', exerciseId: 'ex-hiragana-s-char-romaji' },
  { key: 'writing', number: 3, title: 'Caligrafia', description: 'Pratique a ordem e precisão dos traços de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji', description: 'Exercício reverso com teclado virtual contendo Vogais, Linha K e Linha S.', exerciseId: 'ex-hiragana-s-romaji-char' },
  { key: 'words', number: 5, title: 'Palavras', description: 'Pratique palavras das linhas S, K e das vogais, sem cronômetro.' },
  { key: 'words_speedrun', number: 6, title: 'Quiz', description: 'Teste o vocabulário acumulado com cronômetro e sem ajuda.', exerciseId: 'ex-hiragana-s-words-speedrun' },
  { key: 'summit', number: 7, title: 'Desafio final', description: '48 questões progressivas com palavras, Linha S, Linha K e vogais acumuladas.', exerciseId: 'ex-hiragana-s-final' },
];


/** Atualiza nomes padrão antigos sem sobrescrever títulos personalizados pelo administrador. */
export function normalizeJourneyTitles(steps: JourneyStep[]): JourneyStep[] {
  const legacy: Record<string, { titles: string[]; title: string }> = {
    learn: { titles: ['Aprender os caracteres', 'Aprender Linha K', 'Aprender Linha S'], title: 'Introdução' },
    questions: { titles: ['Perguntas e respostas'], title: 'Quiz' },
    writing: { titles: ['Escrita dos caracteres', 'Caligrafia Linha K', 'Caligrafia Linha S'], title: 'Caligrafia' },
    romaji: { titles: ['Romaji para caractere'], title: 'Romaji' },
    words: { titles: ['Palavras com vogais', 'Palavras Linha K e Vogais', 'Palavras Linha S, Linha K e Vogais'], title: 'Palavras' },
    words_speedrun: { titles: ['Palavras contra o tempo'], title: 'Quiz' },
  };
  return steps.map((step) => {
    const mapping = legacy[step.key];
    return mapping?.titles.includes(step.title) ? { ...step, title: mapping.title } : step;
  });
}

export const DEFAULT_ANCHORS: [number, number][] = [[491,745], [704,738], [880,685], [1048,619], [1208,533], [1310,455], [...FUJI_SUMMIT]];
export function getJourneySteps(moduleId = 'hiragana-vogais'): JourneyStep[] {
  const steps = moduleId === 'hiragana-vogais' ? JOURNEY_STEPS : moduleId === 'hiragana-linha-k' ? LINHA_K_JOURNEY_STEPS : moduleId === 'hiragana-linha-s' ? LINHA_S_JOURNEY_STEPS : [];
  return steps.map((step, i) => ({ ...step, coords: [...DEFAULT_ANCHORS[i]] as [number, number] }));
}
export function getBonusCoords(_moduleId?: string): [number, number] { return [1318, 205]; }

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
  if (!steps.some((s) => s.key === step)) return false;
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

