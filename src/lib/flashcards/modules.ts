/**
 * Regras puras do seletor de módulos dos flashcards (sem banco: testáveis isoladamente).
 *
 * As palavras de um módulo entram nos flashcards assim que a pessoa CHEGA à prática com ajuda do nível Palavras
 * (o tutorial grava a etapa `words_tutorial` em `module_step_progress`), ou se o nível Palavras já foi concluído
 * (contas antigas, que concluíram antes desta regra).
 */

/** Etapa gravada quando a pessoa chega à "Pratique com ajuda" do tutorial de palavras. */
export const WORDS_SEEN_STEP = 'words_tutorial';

/** Chave do navegador com os módulos escolhidos no seletor (lista de ids; vazia = todos). */
export const FLASH_MODULES_KEY = 'nihongo-flash-modules';

export interface FlashModule { id: string; title: string; kana: string; words: number; unlocked: boolean }

/** A pessoa já conhece as palavras do módulo: chegou à prática com ajuda ou concluiu o nível Palavras. */
export function knowsModuleWords(completed: ReadonlySet<string>, stored: readonly string[]): boolean {
  return completed.has('words') || stored.includes(WORDS_SEEN_STEP);
}

/** Mantém só os módulos escolhidos que ainda existem e estão liberados (seleção antiga ou de outra conta é descartada). */
export function sanitizeModuleSelection(saved: unknown, modules: readonly FlashModule[]): string[] {
  if (!Array.isArray(saved)) return [];
  const open = new Set(modules.filter((module) => module.unlocked).map((module) => module.id));
  return [...new Set(saved.filter((id): id is string => typeof id === 'string' && open.has(id)))];
}

/** Palavras dos módulos escolhidos. Nada escolhido (ou nada sobrou) = todas, como antes do seletor. */
export function filterWordsByModules<T extends { moduleId?: string }>(words: readonly T[], selected: readonly string[]): T[] {
  if (!selected.length) return [...words];
  const chosen = new Set(selected);
  const filtered = words.filter((word) => word.moduleId !== undefined && chosen.has(word.moduleId));
  return filtered.length ? filtered : [...words];
}
