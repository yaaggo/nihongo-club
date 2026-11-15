/**
 * Preferência do teclado de kana nas questões de montagem (ligado por padrão).
 * Desligado, as questões voltam à grade de peças de antes. Fica só neste aparelho, em localStorage,
 * como as preferências de som (`sfx.ts`).
 */
export const KANA_KEYBOARD_STORAGE_KEY = 'nihongo-kana-keyboard';

const listeners = new Set<() => void>();
let cached: boolean | null = null;

export function getKanaKeyboardEnabled(): boolean {
  if (cached !== null) return cached;
  let stored: string | null = null;
  try { stored = localStorage.getItem(KANA_KEYBOARD_STORAGE_KEY); } catch { /* sem armazenamento: usa o padrão */ }
  cached = stored !== 'off';
  return cached;
}

export function setKanaKeyboardEnabled(enabled: boolean) {
  cached = enabled;
  try { localStorage.setItem(KANA_KEYBOARD_STORAGE_KEY, enabled ? 'on' : 'off'); } catch { /* ignora */ }
  listeners.forEach(listener => listener());
}

export function subscribeKanaKeyboard(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Só para testes: esquece a preferência em memória. */
export function resetKanaKeyboardCache() { cached = null; }
