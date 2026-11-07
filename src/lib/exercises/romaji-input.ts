/**
 * Romaji → hiragana ao digitar (como um teclado japonês, só que leve: uma tabela e um laço, sem biblioteca).
 * O texto que já é hiragana passa direto; o final ainda incompleto ("k", "sh", "n"…) fica em letras até a próxima tecla.
 * Aceita Hepburn (shi, chi, tsu, fu, ja) e as grafias de teclado (si, ti, tu, hu, zi, sya, tya, jya…).
 */
const VOWELS = 'aiueo';
const BASE: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ', ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ', za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と', da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ', ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ', pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も', ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ', wa: 'わ', wo: 'を',
  // combinações (yōon)
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
};
const MAX_LEN = 3;

/** Hiragana (e outros caracteres que não são letras latinas) passam direto. */
const isLatin = (char: string) => /[a-zA-Z']/.test(char);

function convert(input: string, final: boolean): string {
  const text = input.toLowerCase();
  let out = '';
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (!isLatin(char)) { out += input[i]; i++; continue; }
    if (char === "'") { i++; continue; }                                   // "n'" separa o ん: o apóstrofo some
    const next = text[i + 1];
    // ん: "nn", "n'" ou "n" antes de consonante que não seja y (kan-ji → かんじ, kanya → かにゃ continua sendo "nya")
    if (char === 'n' && next !== undefined && !VOWELS.includes(next) && next !== 'y') {
      // "nna" = んな (o segundo n abre a próxima sílaba); "nn" no fim ou antes de consoante = ん
      const after = text[i + 2];
      out += 'ん'; i += (next === 'n' && !(after !== undefined && (VOWELS.includes(after) || after === 'y'))) || next === "'" ? 2 : 1; continue;
    }
    // っ: consoante dobrada (kk, ss, tt, pp…) — "tch" também (matcha)
    if (next !== undefined && char === next && !VOWELS.includes(char) && char !== 'n') { out += 'っ'; i++; continue; }
    if (char === 't' && text.startsWith('tch', i)) { out += 'っ'; i++; continue; }
    // maior sílaba que bate com o que foi digitado
    let matched = '';
    for (let len = Math.min(MAX_LEN, text.length - i); len >= 1; len--) {
      const kana = BASE[text.slice(i, i + len)];
      if (kana && text.slice(i, i + len).split('').every(isLatin)) { matched = kana; i += len; break; }
    }
    if (matched) { out += matched; continue; }
    // início de sílaba ainda incompleto (k, sh, ky…): fica em letras até a próxima tecla; no fim, "n" sozinho vira ん
    if (final && char === 'n' && next === undefined) { out += 'ん'; i++; continue; }
    out += input[i]; i++;
  }
  return out;
}

/** Conversão ao vivo: o que está completo vira hiragana, o resto continua em letras. */
export function romajiToKana(input: string): string { return convert(input, false); }

/** Ao enviar a resposta: igual à ao vivo, mas um "n" sobrando no fim também vira ん. */
export function finalizeKana(input: string): string { return convert(input, true); }
