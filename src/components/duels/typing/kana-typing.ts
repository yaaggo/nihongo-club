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

/** Kana por minuto: kana certos dividido pelo tempo. */
export const kanaPerMinute = (kana: number, ms: number) => (ms > 0 ? Math.round(kana / (ms / 60_000)) : 0);

/** Recorde do treino guardado neste navegador (tempo total e de cada fase), usado como "fantasma" na próxima vez. */
export interface PracticeRecord { totalMs: number; stageMs: number[]; kpm: number; at: number }
const RECORD_KEY = 'nihongo-kanaclimb-record';
export function readRecord(): PracticeRecord | null {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    const data = raw ? JSON.parse(raw) as PracticeRecord : null;
    return data && Number.isFinite(data.totalMs) && Array.isArray(data.stageMs) ? data : null;
  } catch { return null; }
}
export function saveRecord(record: PracticeRecord) { try { localStorage.setItem(RECORD_KEY, JSON.stringify(record)); } catch { /* sem armazenamento: o recorde vale só agora */ } }
export const formatClock = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const formatSeconds = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')}s`;
