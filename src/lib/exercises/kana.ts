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
