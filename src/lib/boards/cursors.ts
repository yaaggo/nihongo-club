/**
 * Cores de cursor do quadro: cada pessoa tem uma cor só dela. Não há servidor decidindo: cada um anuncia a cor que quer
 * (com a hora em que escolheu) e todos rodam a mesma regra determinística, então todo mundo enxerga o mesmo resultado.
 * Em caso de empate de cor, fica com ela quem escolheu primeiro (e, no mesmo instante, o menor id); o outro troca sozinho.
 */

/** 12 cores (mais que `MAX_PEOPLE`), todas legíveis sobre o fundo escuro do quadro e distintas entre si. */
export const CURSOR_COLORS = [
  '#ff6b6b', '#ff9f43', '#ffd43b', '#a9e34b', '#51cf66', '#20c997',
  '#22b8cf', '#4dabf7', '#748ffc', '#b197fc', '#e599f7', '#f783ac',
] as const;

export interface ColorClaim { id: string; color?: string; /** desde quando pede essa cor (ms) */ cs?: number }

/** Mais antigo primeiro; quem não informou o horário vai para o fim (sem `Infinity - Infinity`, que daria NaN). */
const order = (a?: number, b?: number) => (a === undefined ? (b === undefined ? 0 : 1) : b === undefined ? -1 : a - b);
const hash = (text: string) => { let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return Math.abs(h); };

/** Cor inicial de quem ainda não escolheu: varia por pessoa, para que dois recém-chegados raramente comecem iguais. */
export const defaultCursorColor = (id: string): string => CURSOR_COLORS[hash(id) % CURSOR_COLORS.length];

export const isCursorColor = (color: unknown): color is string => typeof color === 'string' && (CURSOR_COLORS as readonly string[]).includes(color);

/**
 * Cor final de cada pessoa. Quem pediu primeiro fica com a cor pedida; quem perdeu a disputa recebe a primeira cor que
 * ninguém pediu (assim a troca não "rouba" a cor de um terceiro e não gera trocas em cadeia).
 */
export function resolveCursorColors(claims: ColorClaim[]): Map<string, string> {
  const ordered = [...claims].sort((a, b) => order(a.cs, b.cs) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const requested = new Set(ordered.map((c) => c.color).filter(isCursorColor));
  const taken = new Set<string>();
  const out = new Map<string, string>();
  const losers: string[] = [];
  for (const claim of ordered) {
    const wanted = isCursorColor(claim.color) ? claim.color : defaultCursorColor(claim.id);
    if (!taken.has(wanted)) { taken.add(wanted); out.set(claim.id, wanted); } else losers.push(claim.id);
  }
  for (const id of losers) {
    const free = CURSOR_COLORS.find((c) => !taken.has(c) && !requested.has(c)) ?? CURSOR_COLORS.find((c) => !taken.has(c)) ?? CURSOR_COLORS[0];
    taken.add(free); out.set(id, free);
  }
  return out;
}

/**
 * Intervalo entre envios da posição do cursor. Cada mensagem é entregue a todas as outras pessoas, então o intervalo cresce
 * com a sala: quem mexe o mouse gera ~15–36 entregas/s (15 envios/s com 1 colega; 4 envios/s com 9),
 * e quem recebe suaviza o movimento. Sozinho na sala, nada é enviado.
 */
export function cursorInterval(others: number): number {
  if (others <= 0) return Infinity;
  return Math.min(250, Math.max(66, others * 40));
}
