/**
 * Regras do texto aceito pela rota de áudio gerado no servidor (`/api/audio/tts`).
 * A rota só fala japonês curto (caracteres, palavras e frases do curso), para não virar
 * um proxy de voz genérico.
 */

export const TTS_MAX_LENGTH = 120;

// Hiragana, katakana, kanji, pontuação japonesa e de largura total, espaços, dígitos e pontuação simples.
const ALLOWED = /^[　-〿぀-ゟ゠-ヿㇰ-ㇿ一-鿿㐀-䶿＀-￯0-9\s.,!?、。…ー〜~()「」]+$/;
const HAS_JAPANESE = /[぀-ゟ゠-ヿ一-鿿㐀-䶿]/;

/** Normaliza o texto e devolve `null` se ele não puder ser falado pela rota. */
export function normalizeTtsText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!text || text.length > TTS_MAX_LENGTH) return null;
  if (!HAS_JAPANESE.test(text) || !ALLOWED.test(text)) return null;
  return text;
}

/** URL da rota para um texto já em kana. */
export function ttsUrl(text: string): string {
  return `/api/audio/tts?text=${encodeURIComponent(text)}`;
}
