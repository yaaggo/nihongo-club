import { describe, it, expect } from 'vitest';
import { collectSpokenTexts, staticSpokenTexts } from '../spoken-texts';
import { CHARACTERS, WORDS } from '@/lib/content/data';
import { RULES } from '@/lib/content/regras';
import { normalizeTtsText } from '../tts-text';

describe('spoken texts for the pre-generated audio', () => {
  it('collects only spoken fields, normalized and without duplicates', () => {
    expect(collectSpokenTexts([{ kana: ' あ ', meaning: 'あ', nested: [{ japanese: 'あいは  たいせつです。' }, { kana: 'あ' }] }, { romaji: 'a', kanji: '雨' }]))
      .toEqual(['あ', 'あいは たいせつです。']);
  });

  it('covers every character, word, rule check, katakana cell and the voice sample', () => {
    const texts = new Set(staticSpokenTexts());
    for (const c of CHARACTERS) expect(texts.has(normalizeTtsText(c.japanese_character)!)).toBe(true);
    for (const w of WORDS) expect(texts.has(normalizeTtsText(w.kana)!)).toBe(true);
    for (const rule of Object.values(RULES)) for (const slide of rule.slides ?? []) if (slide.check?.audio) expect(texts.has(normalizeTtsText(slide.check.audio)!)).toBe(true);
    expect(texts.has('ア')).toBe(true);
    expect(texts.has('こんにちは')).toBe(true);
  });
});
