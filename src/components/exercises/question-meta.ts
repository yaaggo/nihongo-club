import { isWiresKind, type QuestionKind } from '@/lib/exercises/difficulty';
import type { ClientQuestion } from '@/lib/exercises/generator';

/** Lados de uma questão: o que a pessoa recebe e o que precisa responder. */
export type Side = 'hiragana' | 'romaji' | 'japanese' | 'portuguese' | 'sound';
export interface Direction { from: Side; to: Side }

export const SIDE_LABEL: Record<Side, { symbol: string; name: string; lang?: string }> = {
  hiragana: { symbol: 'あ', name: 'Hiragana', lang: 'ja' },
  romaji: { symbol: 'Aa', name: 'Romaji' },
  japanese: { symbol: '日', name: 'Japonês', lang: 'ja' },
  portuguese: { symbol: 'Pt', name: 'Português' },
  sound: { symbol: '♪', name: 'Som' },
};

/** O caça-palavras não converte nada: não tem selo ⇄. */
const DIRECTIONS: Record<Exclude<QuestionKind, 'word-search'>, Direction> = {
  'char-choice-romaji': { from: 'hiragana', to: 'romaji' },
  'char-type-romaji': { from: 'hiragana', to: 'romaji' },
  'sequence-type-romaji': { from: 'hiragana', to: 'romaji' },
  'word-choice-romaji': { from: 'hiragana', to: 'romaji' },
  'word-type-romaji': { from: 'hiragana', to: 'romaji' },
  'romaji-choice-char': { from: 'romaji', to: 'hiragana' },
  'romaji-tiles-chars': { from: 'romaji', to: 'hiragana' },
  'romaji-tiles-word': { from: 'romaji', to: 'hiragana' },
  'word-choice-meaning': { from: 'japanese', to: 'portuguese' },
  'word-type-meaning': { from: 'japanese', to: 'portuguese' },
  'meaning-tiles-word': { from: 'portuguese', to: 'japanese' },
  'audio-choice-romaji': { from: 'sound', to: 'romaji' },
  'audio-type-sequence': { from: 'sound', to: 'romaji' },
  'audio-type-word': { from: 'sound', to: 'romaji' },
  'audio-choice-char': { from: 'sound', to: 'hiragana' },
  'audio-tiles-word': { from: 'sound', to: 'hiragana' },
  'audio-choice-meaning': { from: 'sound', to: 'portuguese' },
  'char-connections': { from: 'hiragana', to: 'romaji' },
  'word-connections': { from: 'japanese', to: 'romaji' },
  'char-wires': { from: 'hiragana', to: 'romaji' },
  'word-wires': { from: 'japanese', to: 'romaji' },
  'word-meaning-wires': { from: 'japanese', to: 'portuguese' },
  'meaning-word-wires': { from: 'portuguese', to: 'japanese' },
  'romaji-choice-spelling': { from: 'romaji', to: 'hiragana' },
  'phrase-choice-reading': { from: 'hiragana', to: 'romaji' },
  'word-choice-beats': { from: 'hiragana', to: 'sound' },
  'gap-choice-kana': { from: 'japanese', to: 'hiragana' },
  'audio-choice-spelling': { from: 'sound', to: 'hiragana' },
  'meaning-tiles-sentence': { from: 'portuguese', to: 'japanese' },
};

export function directionFor(kind?: QuestionKind): Direction | undefined {
  return kind && kind !== 'word-search' ? DIRECTIONS[kind] : undefined;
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
  'char-connections': 'Encontre os hiraganas',
  'word-connections': 'Encontre as palavras',
  'char-wires': 'Conecte cada hiragana',
  'word-wires': 'Conecte cada palavra',
  'word-meaning-wires': 'Conecte cada palavra',
  'meaning-word-wires': 'Conecte cada significado',
  'word-search': 'Encontre as palavras',
  'romaji-choice-spelling': 'Escolha a grafia certa',
  'phrase-choice-reading': 'Como se lê',
  'word-choice-beats': 'Quantas batidas',
  'gap-choice-kana': 'Complete',
  'audio-choice-spelling': 'Ouça e escolha a grafia certa',
  'meaning-tiles-sentence': 'Monte a frase',
};

export const emphasisFor = (kind?: QuestionKind) => (kind ? EMPHASIS[kind] : undefined);

/** Divide o enunciado em [antes, destaque, depois]; sem correspondência, tudo vira destaque. */
export function splitInstruction(text: string, kind?: QuestionKind): [string, string, string] {
  const emphasis = kind ? EMPHASIS[kind] : undefined;
  const index = emphasis ? text.indexOf(emphasis) : -1;
  if (!emphasis || index < 0) return ['', text, ''];
  return [text.slice(0, index), emphasis, text.slice(index + emphasis.length)];
}


/** Conexões em grade (tabuleiro de peças com lista de pares), diferentes dos fios. */
export function isGridConnections(question: Pick<ClientQuestion, 'format' | 'kind'>): boolean {
  return question.format === 'connections' && !isWiresKind(question.kind);
}

/** Largura do espaço da pergunta: conexões em grade e caça-palavras (grade ao lado da lista) pedem mais que o padrão. */
export function questionWidthClass(question?: Pick<ClientQuestion, 'format' | 'kind' | 'wordSearch'> | null): string {
  if (!question) return 'max-w-[660px]';
  if (isGridConnections(question)) return 'connections-runner max-w-[900px]';
  return question.wordSearch ? 'max-w-[900px]' : 'max-w-[660px]';
}

/** Qual tipo de peça fica em cada coluna do exercício de fios. */
export type WireScript = 'kana' | 'romaji' | 'meaning';
export function wiresSides(kind?: QuestionKind): { left: WireScript; right: WireScript } {
  if (kind === 'word-meaning-wires') return { left: 'kana', right: 'meaning' };
  if (kind === 'meaning-word-wires') return { left: 'meaning', right: 'kana' };
  return { left: 'kana', right: 'romaji' };
}
