/**
 * Elementos da natureza dos quadros salvos: cada um dos 4 quadros de uma pessoa leva um (kanji + cor própria).
 * O elemento fica gravado no próprio id do quadro (primeiro dígito hexadecimal % 4), escolhido na criação como o
 * primeiro livre entre os quadros salvos da pessoa: não precisa de coluna no banco e nunca muda depois.
 */
export const BOARD_ELEMENTS = [
  { kanji: '火', name: 'Fogo', reading: 'hi', color: '#ff6b6b' },
  { kanji: '水', name: 'Água', reading: 'mizu', color: '#4dabf7' },
  { kanji: '風', name: 'Vento', reading: 'kaze', color: '#51cf66' },
  { kanji: '地', name: 'Terra', reading: 'chi', color: '#f0a35e' },
] as const;
export type BoardElement = (typeof BOARD_ELEMENTS)[number];

/** Índice do elemento de um quadro, lido do id. */
export function elementIndex(id: string): number {
  const digit = parseInt(id.charAt(0), 16);
  return Number.isNaN(digit) ? 0 : digit % BOARD_ELEMENTS.length;
}
export const elementOf = (id: string): BoardElement => BOARD_ELEMENTS[elementIndex(id)];

/** Primeiro elemento que nenhum dos outros quadros salvos da pessoa usa (se todos estão em uso, o primeiro). */
export function freeElement(usedIds: string[]): number {
  const used = new Set(usedIds.map(elementIndex));
  for (let i = 0; i < BOARD_ELEMENTS.length; i++) if (!used.has(i)) return i;
  return 0;
}

/** Troca o primeiro dígito de um UUID para que ele carregue o elemento `index` (continua um UUID válido). */
export function withElement(uuid: string, index: number, random = Math.random): string {
  const digit = index + BOARD_ELEMENTS.length * Math.floor(random() * 4);   // 0–15, com digit % 4 === index
  return digit.toString(16) + uuid.slice(1);
}
