export type StepKey = 'learn' | 'questions' | 'writing' | 'romaji' | 'words' | 'summit';
export type StepState = 'completed' | 'current' | 'locked';

export interface JourneyStep {
  key: StepKey;
  number: number;
  title: string;
  description: string;
  exerciseId?: string;
}

export const JOURNEY_STEPS: JourneyStep[] = [
  { key: 'learn', number: 1, title: 'Aprender os caracteres', description: 'Conheça os caracteres e o que cada um representa.' },
  { key: 'questions', number: 2, title: 'Perguntas e respostas', description: 'Teste o que aprendeu com os caracteres.', exerciseId: 'ex-hiragana-vowels-char-to-romaji' },
  { key: 'writing', number: 3, title: 'Escrita dos caracteres', description: 'Pratique o traçado de cada caractere.' },
  { key: 'romaji', number: 4, title: 'Romaji para caractere', description: 'Exercício inverso: leia o romaji e escolha o caractere.', exerciseId: 'ex-hiragana-vowels-romaji-to-char' },
  { key: 'words', number: 5, title: 'Palavras com vogais', description: 'Aplique tudo em palavras formadas só com vogais.', exerciseId: 'ex-hiragana-vowels-words' },
  { key: 'summit', number: 6, title: 'Desafio final', description: 'Teste final do módulo.', exerciseId: 'ex-hiragana-vowels-mixed' },
];

export function computeStepStates(done: ReadonlySet<StepKey>, isAdmin = false): Record<StepKey, StepState> {
  const states = {} as Record<StepKey, StepState>;
  if (isAdmin) {
    for (const step of JOURNEY_STEPS) {
      states[step.key] = done.has(step.key) ? 'completed' : 'current';
    }
    return states;
  }
  let currentAssigned = false;
  for (const step of JOURNEY_STEPS) {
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

export function canComplete(done: ReadonlySet<StepKey>, step: StepKey, isAdmin = false): boolean {
  if (isAdmin) return true;
  return computeStepStates(done)[step] !== 'locked';
}

export function exerciseIdForStep(step: StepKey): string | undefined {
  return JOURNEY_STEPS.find((s) => s.key === step)?.exerciseId;
}
