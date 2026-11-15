/**
 * Do conjunto de peças de um exercício (kana soltos, combinações como きゃ, っ) para o que o teclado precisa saber:
 * quais kana já estão liberados e se as teclas ゛゜ e 小 servem.
 */

// Kana com ゛゜ ou pequenos → o kana "inteiro" que o aluno aperta no teclado antes de aplicar a tecla.
const BASE: Record<string, string> = {
  が: 'か', ぎ: 'き', ぐ: 'く', げ: 'け', ご: 'こ',
  ざ: 'さ', じ: 'し', ず: 'す', ぜ: 'せ', ぞ: 'そ',
  だ: 'た', ぢ: 'ち', づ: 'つ', で: 'て', ど: 'と',
  ば: 'は', び: 'ひ', ぶ: 'ふ', べ: 'へ', ぼ: 'ほ',
  ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ',
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ',
};
const DAKUTEN = /[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/u;
const SMALL = /[ぁぃぅぇぉっゃゅょ]/u;

/** Kana que o teclado deve liberar: cada letra das peças e a letra "inteira" de onde ela vem (が → か, ゃ → や). */
export function keyboardKana(units: readonly string[]): string[] {
  const out = new Set<string>();
  for (const unit of units) {
    for (const char of unit) {
      out.add(char);
      if (BASE[char]) out.add(BASE[char]);
    }
  }
  return [...out];
}

/** As teclas ゛゜ e 小 só ficam ativas quando alguma peça precisa delas. */
export function keyboardFeatures(units: readonly string[]): { dakuten: boolean; small: boolean } {
  const text = units.join('');
  return { dakuten: DAKUTEN.test(text), small: SMALL.test(text) };
}

/** O teclado serve para peças só de hiragana de até duas letras (kana, combinações, っ). Frases e katakana ficam como estão. */
export function fitsKanaKeyboard(units: readonly string[]): boolean {
  return units.length > 0 && units.every(unit => /^[\u3041-\u3096]{1,2}$/u.test(unit));
}
