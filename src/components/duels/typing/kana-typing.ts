import { finalizeKana, romajiToKana } from '@/lib/exercises/romaji-input';

/**
 * Ajudantes da digitação do KanaClimb (sem React, para testar sozinhos). O campo funciona como o dos flashcards:
 * a pessoa digita romaji e vê hiragana na hora; o que ainda não fechou uma sílaba ("k", "sh") fica em letras.
 */

/** Converte o que foi digitado (romaji → hiragana), como o campo dos flashcards. */
export const toKana = (raw: string) => romajiToKana(raw);
/** Valor final de uma palavra ao apertar espaço/Enter ("n" solto no fim vira ん). */
export const finalWord = (raw: string) => finalizeKana(raw).replace(/\s+/g, '');

/** Parte já convertida em kana (sem as letras de uma sílaba ainda incompleta no fim). */
export function kanaPart(value: string): string {
  const match = /[a-zA-Z']+$/.exec(value);
  return match ? value.slice(0, match.index) : value;
}

export type CharState = 'ok' | 'wrong' | 'todo';
/** Estado de cada kana da palavra-alvo comparado com o que já foi digitado, mais os kana que passaram do tamanho. */
export function compareWord(target: string, typed: string): { chars: { char: string; state: CharState }[]; extra: string } {
  const goal = [...target], got = [...kanaPart(typed)];
  return {
    chars: goal.map((char, i) => ({ char, state: i >= got.length ? 'todo' : got[i] === char ? 'ok' : 'wrong' })),
    extra: got.slice(goal.length).join(''),
  };
}

/** Quantos kana a pessoa já digitou na palavra (a posição do cursor que vai para o adversário). */
export const typedCount = (typed: string) => [...kanaPart(typed)].length;

export const formatSeconds = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')}s`;
