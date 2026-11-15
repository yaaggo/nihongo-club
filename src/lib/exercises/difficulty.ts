export const DIFFICULTY_LEVELS = {
  1: { title: 'Reconhecimento', description: 'Identificar a leitura ou o significado com alternativas.' },
  2: { title: 'Memória', description: 'Recordar leituras e significados sem alternativas.' },
  3: { title: 'Aplicação', description: 'Combinar caracteres, montar palavras e interpretar o áudio.' },
  4: { title: 'Domínio', description: 'Transcrever ou montar palavras ouvindo, sem modelo visual, e caçar palavras numa grade.' },
} as const;

export type DifficultyLevel = keyof typeof DIFFICULTY_LEVELS;
export type DifficultyProfile = 'balanced' | 'progressive';
export const QUESTION_DIFFICULTY = {
  'char-choice-romaji': 1, 'romaji-choice-char': 1,
  'word-choice-romaji': 1, 'word-choice-meaning': 1,
  'char-type-romaji': 2, 'word-type-romaji': 2, 'word-type-meaning': 2,
  'audio-choice-romaji': 2, 'audio-choice-char': 2,
  'char-connections': 3,
  'romaji-tiles-chars': 3, 'sequence-type-romaji': 3,
  'meaning-tiles-word': 3, 'romaji-tiles-word': 3, 'audio-choice-meaning': 3,
  'word-connections': 3,
  // Fios: quatro pares ligados à mão, sem peças extras — mais leve que o tabuleiro de conexões.
  'char-wires': 2, 'word-wires': 2, 'word-meaning-wires': 2,
  // Lembrar a palavra em japonês a partir do português é mais difícil que reconhecer o significado.
  'meaning-word-wires': 3,
  // Caça-palavras 5x5: exige varrer a grade em todas as direções; é dos mais difíceis.
  'word-search': 4,
  'audio-type-word': 4, 'audio-tiles-word': 4, 'audio-type-sequence': 4,
  // Módulos de regra de leitura (Vogais longas, Partículas, っ pequeno).
  'romaji-choice-spelling': 1, 'phrase-choice-reading': 1, 'word-choice-beats': 1,
  'gap-choice-kana': 2, 'audio-choice-spelling': 2,
  'meaning-tiles-sentence': 3,
} as const satisfies Record<string, DifficultyLevel>;
export type QuestionKind = keyof typeof QUESTION_DIFFICULTY;

/** Tipos que só existem nos módulos de regra de leitura (gerados em rules.ts, não pelo gerador geral). */
export const RULE_QUESTION_KINDS: readonly QuestionKind[] = ['romaji-choice-spelling', 'phrase-choice-reading', 'word-choice-beats', 'gap-choice-kana', 'audio-choice-spelling', 'meaning-tiles-sentence'];

export function difficultyAt(index: number, total: number): DifficultyLevel {
  return Math.min(4, 1 + Math.floor(index * 4 / Math.max(1, total))) as DifficultyLevel;
}

/** A bounded progression for future modules: 32, 40, 48, then at most 56 questions. */
export function finalQuestionCount(moduleOrder: number) {
  return Math.min(56, 24 + Math.max(1, moduleOrder) * 8);
}

export function isAudioQuestion(kind?: QuestionKind) {
  return kind?.startsWith('audio-') ?? false;
}

/**
 * O botão "Ouvir som" entrega a resposta: a questão mostra o kana e pede justamente a leitura dele.
 * Nessas questões o som é ajuda de estudo, então só aparece onde nada está valendo (treino dos erros).
 */
export function soundRevealsAnswer(kind?: QuestionKind) {
  return kind === 'char-choice-romaji' || kind === 'char-type-romaji';
}

export const isWordSearchKind = (kind?: QuestionKind) => kind === 'word-search';

/** Exercícios de fios: ligar 4 itens da esquerda a 4 da direita, sem botão de confirmar. */
export function isWiresKind(kind?: QuestionKind) {
  return kind === 'char-wires' || kind === 'word-wires' || kind === 'word-meaning-wires' || kind === 'meaning-word-wires';
}

/**
 * Modelo de questão: a família do exercício (como o aluno responde), sem contar as variações de cada uma.
 * É o que o desafio final garante que apareça, rodando por todos os modelos.
 */
export const QUESTION_MODELS = ['choice', 'typed', 'tiles', 'audio', 'connections', 'wires', 'search'] as const;
export type QuestionModel = (typeof QUESTION_MODELS)[number];
export function questionModel(kind: QuestionKind): QuestionModel {
  if (kind === 'word-search') return 'search';
  if (isWiresKind(kind)) return 'wires';
  if (kind.includes('connections')) return 'connections';
  if (isAudioQuestion(kind)) return 'audio';
  if (kind.includes('tiles')) return 'tiles';
  if (kind.includes('type')) return 'typed';
  return 'choice';
}
