import type { QuestionKind } from '@/lib/exercises/difficulty';

/** Lados de uma questão: o que a pessoa recebe e o que precisa responder. */
export type Side = 'hiragana' | 'romaji' | 'japanese' | 'portuguese' | 'sound';
export interface Direction { from: Side; to: Side; translation: boolean }
export type TaskIcon = 'choice' | 'type' | 'tiles' | 'audio' | 'connections';

export const SIDE_LABEL: Record<Side, { symbol: string; name: string; lang?: string }> = {
  hiragana: { symbol: 'あ', name: 'Hiragana', lang: 'ja' },
  romaji: { symbol: 'Aa', name: 'Romaji' },
  japanese: { symbol: '日', name: 'Japonês', lang: 'ja' },
  portuguese: { symbol: 'Pt', name: 'Português' },
  sound: { symbol: '♪', name: 'Som' },
};

const DIRECTIONS: Record<QuestionKind, Direction> = {
  'char-choice-romaji': { from: 'hiragana', to: 'romaji', translation: false },
  'char-type-romaji': { from: 'hiragana', to: 'romaji', translation: false },
  'sequence-type-romaji': { from: 'hiragana', to: 'romaji', translation: false },
  'word-choice-romaji': { from: 'hiragana', to: 'romaji', translation: false },
  'word-type-romaji': { from: 'hiragana', to: 'romaji', translation: false },
  'romaji-choice-char': { from: 'romaji', to: 'hiragana', translation: false },
  'romaji-tiles-chars': { from: 'romaji', to: 'hiragana', translation: false },
  'romaji-tiles-word': { from: 'romaji', to: 'hiragana', translation: false },
  'word-choice-meaning': { from: 'japanese', to: 'portuguese', translation: true },
  'word-type-meaning': { from: 'japanese', to: 'portuguese', translation: true },
  'meaning-tiles-word': { from: 'portuguese', to: 'japanese', translation: true },
  'audio-choice-romaji': { from: 'sound', to: 'romaji', translation: false },
  'audio-type-sequence': { from: 'sound', to: 'romaji', translation: false },
  'audio-type-word': { from: 'sound', to: 'romaji', translation: false },
  'audio-choice-char': { from: 'sound', to: 'hiragana', translation: false },
  'audio-tiles-word': { from: 'sound', to: 'hiragana', translation: false },
  'audio-choice-meaning': { from: 'sound', to: 'portuguese', translation: true },
  'char-connections': { from: 'hiragana', to: 'romaji', translation: false },
  'word-connections': { from: 'japanese', to: 'romaji', translation: false },
};

export function directionFor(kind?: QuestionKind): Direction | undefined {
  return kind ? DIRECTIONS[kind] : undefined;
}

/** Trecho do enunciado que diz o que fazer; ele recebe destaque em vermelho e negrito. */
const EMPHASIS: Partial<Record<QuestionKind, string>> = {
  'char-choice-romaji': 'romaji',
  'char-type-romaji': 'Digite o romaji',
  'audio-choice-romaji': 'Ouça o áudio e selecione a leitura',
  'romaji-choice-char': 'caractere Hiragana',
  'audio-choice-char': 'Ouça o som e selecione o caractere',
  'romaji-tiles-chars': 'Toque nos hiraganas',
  'sequence-type-romaji': 'Digite a leitura',
  'audio-type-sequence': 'Ouça a sequência e digite o romaji',
  'word-choice-meaning': 'significa',
  'audio-choice-meaning': 'Ouça a palavra e escolha o significado',
  'audio-type-word': 'Ouça a palavra e digite a leitura',
  'audio-tiles-word': 'Ouça a palavra e monte os hiraganas',
  'word-choice-romaji': 'Como se lê',
  'word-type-romaji': 'Digite a leitura em romaji',
  'word-type-meaning': 'Digite o significado',
  'meaning-tiles-word': 'Monte a palavra',
  'romaji-tiles-word': 'Monte a palavra',
};

export const emphasisFor = (kind?: QuestionKind) => (kind ? EMPHASIS[kind] : undefined);

/** Divide o enunciado em [antes, destaque, depois]; sem correspondência, tudo vira destaque. */
export function splitInstruction(text: string, kind?: QuestionKind): [string, string, string] {
  const emphasis = kind ? EMPHASIS[kind] : undefined;
  const index = emphasis ? text.indexOf(emphasis) : -1;
  if (!emphasis || index < 0) return ['', text, ''];
  return [text.slice(0, index), emphasis, text.slice(index + emphasis.length)];
}

export function taskIconFor(kind: QuestionKind | undefined, format: 'choice' | 'typed' | 'tiles' | 'connections'): TaskIcon {
  if (format === 'connections') return 'connections';
  if (kind?.startsWith('audio-')) return 'audio';
  if (format === 'typed') return 'type';
  if (format === 'tiles') return 'tiles';
  return 'choice';
}
