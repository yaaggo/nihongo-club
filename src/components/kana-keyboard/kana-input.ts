/** Regras de digitação do teclado de kana: funções puras sobre o texto digitado. */

// Ciclos do ゛゜: base → dakuten → (handakuten) → base.
const MARK_CYCLES = [
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご',
  'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つづ', 'てで', 'とど',
  'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ',
].map(cycle => [...cycle]);

// Alternância do 小: grande ↔ pequeno.
const SMALL_PAIRS: [string, string][] = [
  ['あ', 'ぁ'], ['い', 'ぃ'], ['う', 'ぅ'], ['え', 'ぇ'], ['お', 'ぉ'],
  ['つ', 'っ'], ['や', 'ゃ'], ['ゆ', 'ゅ'], ['よ', 'ょ'],
];

const chars = (text: string) => [...text];

/** Põe um kana no fim, respeitando o limite de tamanho. */
export function appendKana(value: string, char: string, maxLength = Infinity): string {
  return chars(value).length >= maxLength ? value : value + char;
}

/** Apaga o último caractere. */
export function backspace(value: string): string {
  return chars(value).slice(0, -1).join('');
}

function replaceLast(value: string, transform: (last: string) => string | null): string {
  const list = chars(value);
  const last = list[list.length - 1];
  if (last === undefined) return value;
  const next = transform(last);
  if (next === null) return value;
  list[list.length - 1] = next;
  return list.join('');
}

/** ゛゜: gira o último kana pelo ciclo (か → が → か; は → ば → ぱ → は). Sem ciclo, devolve o texto igual. */
export function cycleMark(value: string): string {
  return replaceLast(value, last => {
    const cycle = MARK_CYCLES.find(item => item.includes(last));
    return cycle ? cycle[(cycle.indexOf(last) + 1) % cycle.length] : null;
  });
}

/** 小: alterna o último kana entre grande e pequeno (つ ↔ っ, や ↔ ゃ). Sem par, devolve o texto igual. */
export function toggleSmall(value: string): string {
  return replaceLast(value, last => {
    const pair = SMALL_PAIRS.find(([big, small]) => big === last || small === last);
    return pair ? (pair[0] === last ? pair[1] : pair[0]) : null;
  });
}
