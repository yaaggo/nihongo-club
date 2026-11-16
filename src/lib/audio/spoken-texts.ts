/**
 * Lista de todo texto japonês que o app pode falar, para gerar um MP3 por texto (ver
 * `scripts/generate-japanese-audio.mjs` e docs/AUDIO.md). Só para scripts e testes: puxa todo o conteúdo do curso,
 * então nunca importe isto em código do navegador.
 *
 * Fica de fora o que não dá para listar antes: as sequências sorteadas de 3 kana (`audio-type-sequence`). Elas, e
 * qualquer texto sem arquivo, caem na voz do navegador.
 */
import { CHARACTERS, WORDS } from '@/lib/content/data';
import { CHARACTER_EXAMPLES, COMBO_EXAMPLES } from '@/lib/content/examples';
import { RULES } from '@/lib/content/regras';
import { HIRAGANA_BASIC_ROWS, HIRAGANA_DAKUTEN_ROWS, HIRAGANA_SMALL_ROWS, HIRAGANA_YOON_ROWS, KATAKANA_BASIC_ROWS, toKatakana } from '@/lib/content/syllabary';
import { normalizeTtsText } from './tts-text';

/** Campos que guardam texto falado em algum ponto do app (cartões, exemplos, regras, silabário, questões). */
const SPOKEN_KEYS = new Set(['kana', 'japanese_character', 'japanese', 'audio', 'audioPrompt', 'text', 'reading']);
const HAS_KANA = /[぀-ゟ゠-ヿ]/;

/** Textos fixos das telas: amostra da voz no perfil e leitura das partículas no cartão de vocabulário. */
export const FIXED_SPOKEN_TEXTS = ['こんにちは', 'わ', 'え', 'お'];

/** Percorre objetos/listas e junta os textos falados (já normalizados como a rota de áudio normaliza). */
export function collectSpokenTexts(sources: unknown[]): string[] {
  const found = new Set<string>();
  const seen = new WeakSet<object>();
  const add = (value: string) => {
    const text = normalizeTtsText(value);
    if (text && HAS_KANA.test(text)) found.add(text);
  };
  const walk = (value: unknown, key?: string) => {
    if (typeof value === 'string') { if (key && SPOKEN_KEYS.has(key)) add(value); return; }
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) { for (const item of value) walk(item, key); return; }
    for (const [childKey, child] of Object.entries(value)) walk(child, childKey);
  };
  for (const source of sources) walk(source);
  return [...found].sort();
}

/** Todo texto falado que sai do conteúdo do repositório (sem o banco). */
export function staticSpokenTexts(): string[] {
  const syllabary = [HIRAGANA_BASIC_ROWS, HIRAGANA_DAKUTEN_ROWS, HIRAGANA_YOON_ROWS, HIRAGANA_SMALL_ROWS, KATAKANA_BASIC_ROWS];
  // A aba Katakana do silabário fala cada célula convertida por `toKatakana`.
  const katakana = collectSpokenTexts(syllabary).map((kana) => ({ kana: toKatakana(kana) }));
  return collectSpokenTexts([
    CHARACTERS, WORDS, CHARACTER_EXAMPLES, COMBO_EXAMPLES, RULES, syllabary, katakana,
    FIXED_SPOKEN_TEXTS.map((text) => ({ text })),
  ]);
}
