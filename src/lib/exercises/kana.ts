/** Segment learned kana by the longest available unit, keeping yōon such as きゃ together. */
export function splitKana(text: string, available: string[]): string[] {
  const units = [...new Set(available.filter(Boolean))].sort((a, b) => b.length - a.length);
  const result: string[] = [];
  for (let index = 0; index < text.length;) {
    const unit = units.find(candidate => text.startsWith(candidate, index)) ?? String.fromCodePoint(text.codePointAt(index)!);
    result.push(unit);
    index += unit.length;
  }
  return result;
}

/**
 * Grafias aceitas ao DIGITAR o romaji. O curso usa Hepburn (sha, cha, ja), mas quem digita com o teclado japonês
 * costuma escrever sya, tya/cya e zya/jya. Aceitamos essas variantes para as combinações (きゃ, しゃ, ちゃ, じゃ…);
 * a resposta exibida continua sendo a grafia Hepburn. Em escolhas e peças nada muda.
 */
export function romajiVariants(romaji: string): string[] {
  const variants = new Set([romaji]);
  const make = (sh: string, ch: string, j: string) => romaji.replace(/sh(?=[auo])/g, sh).replace(/ch(?=[auo])/g, ch).replace(/j(?=[auo])/g, j);
  for (const [sh, ch, j] of [['sy', 'ty', 'zy'], ['sy', 'cy', 'jy'], ['sy', 'ty', 'jy']] as const) variants.add(make(sh, ch, j));
  return [...variants];
}
