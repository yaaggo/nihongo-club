/** Strip legacy numbering and pronunciation lists from navigation titles. */
export function learningTitle(title: string): string {
  return title.replace(/^(?:m[oó]dulo|etapa)\s*\d+\s*[:—–-]\s*/i, '').replace(/\s*\([^)]*\)/g, '').trim();
}
