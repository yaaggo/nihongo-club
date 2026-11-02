export const SVG_SIZE = 300;
export const MAX_SVG_BYTES = 96 * 1024;
export const MAX_STROKES = 40;

const VALID_D = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]+$/;
const PATH_D = /<path\b[^>]*?\sd="([^"]*)"/gi;

export function buildSvg(paths: string[]): string {
  const body = paths.map((d) => `<path d="${d}" fill="currentColor"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_SIZE} ${SVG_SIZE}">${body}</svg>`;
}

/** Extrai só os atributos `d` válidos; devolve null se algo estiver fora dos limites. */
export function extractPaths(input: string): string[] | null {
  if (input.length > MAX_SVG_BYTES) return null;

  const paths: string[] = [];
  for (const match of input.matchAll(PATH_D)) {
    const d = match[1].trim();
    if (d === '' || !VALID_D.test(d)) return null;
    paths.push(d);
    if (paths.length > MAX_STROKES) return null;
  }
  return paths;
}

/** Vértices aproximados do contorno de um path do pincel (para o apagador em traços restaurados). */
export function pathToPoints(d: string): Array<{ x: number; y: number }> {
  const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) points.push({ x: nums[i], y: nums[i + 1] });
  return points;
}
