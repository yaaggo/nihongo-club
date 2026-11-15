import { describe, expect, it } from 'vitest';
import { isAmbiguousToHear, isAmbiguousToSpell, joinRomaji, soundKey, type KanaUnit } from '../ambiguity';
import { generateExerciseQuestions, generateTimeModeQuestion, getCumulativeCharacters, readableCharacters } from '../generator';
import { CHARACTERS, WORDS, MODULES } from '@/lib/content/data';

const known: KanaUnit[] = readableCharacters(CHARACTERS).map((c) => ({ kana: c.japanese_character, romaji: c.romaji }));
const byKana = new Map(known.map((unit) => [unit.kana, unit]));
const seq = (kana: string) => [...kana].map((char) => byKana.get(char)!);

describe('sequências sorteadas com resposta única', () => {
  it('vogal longa: e+i soa ee e o+u soa oo', () => {
    expect(soundKey('tokei')).toBe(soundKey('tokee'));
    expect(soundKey('kou')).toBe(soundKey('koo'));
  });

  it.each(['とけい', 'とけえ', 'こうか', 'こおか', 'せいた', 'おをか', 'ろうあ', 'あえい'])('ouvir %s é ambíguo', (kana) => {
    expect(isAmbiguousToHear(seq(kana), known)).toBe(true);
  });

  it.each(['かきく', 'とかい', 'あいう', 'かんあ', 'じぢず', 'こいけ', 'えあお', 'うおあ'])('ouvir %s tem resposta única', (kana) => {
    expect(isAmbiguousToHear(seq(kana), known)).toBe(false);
  });

  it('ouvir yōon com vogal longa (きょう × きょお) é ambíguo', () => {
    expect(isAmbiguousToHear([byKana.get('か')!, byKana.get('きょ')!, byKana.get('う')!], known)).toBe(true);
  });

  it("romaji escrito em Hepburn: ん antes de vogal ou y ganha apóstrofo", () => {
    expect(joinRomaji(['ka', 'n', 'a'])).toBe("kan'a");
    expect(joinRomaji(['ka', 'na'])).toBe('kana');
    expect(joinRomaji(['n', 'ya'])).toBe("n'ya");
    expect(joinRomaji(['ka', 'n', 'ka'])).toBe('kanka');
  });

  it('montar a partir do romaji: かな, かんあ, にょ+か e ん+よ+か têm leitura única', () => {
    for (const kana of ['かな', 'かんあ', 'んよか', 'なにぬ', 'あんな']) expect(isAmbiguousToSpell(seq(kana), known), kana).toBe(false);
    expect(isAmbiguousToSpell([byKana.get('にょ')!, byKana.get('か')!], known)).toBe(false);
  });

  it('montar a partir do romaji é ambíguo quando o romaji se divide de dois jeitos', () => {
    // Sem o apóstrofo do Hepburn, "kana" serviria para か+な e para か+ん+あ.
    const plain = [{ kana: 'X', romaji: 'ka' }, { kana: 'Y', romaji: 'k' }, { kana: 'Z', romaji: 'a' }];
    expect(isAmbiguousToSpell([plain[0]], plain)).toBe(true);
  });

  it('nenhuma combinação de 3 kana do conteúdo atual dá ambiguidade ao montar pelo romaji', () => {
    const units = known;
    for (const a of units) for (const b of units) for (const c of units) {
      if (isAmbiguousToSpell([a, b, c], units)) throw new Error(`ambíguo: ${a.kana}${b.kana}${c.kana}`);
    }
  }, 60_000);
});

describe('gerador nunca sorteia sequência ambígua', () => {
  const audioUnits = (q: { audioPrompt?: string }, units: KanaUnit[]) => {
    const kana = units.map((u) => u.kana).sort((x, y) => y.length - x.length);
    const out: KanaUnit[] = [];
    for (let i = 0; i < q.audioPrompt!.length;) { const k = kana.find((u) => q.audioPrompt!.startsWith(u, i))!; out.push(byKana.get(k)!); i += k.length; }
    return out;
  };

  for (const moduleId of ['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-t', 'hiragana-linha-w-n', 'hiragana-dakuten']) {
    it(moduleId, () => {
      const chars = getCumulativeCharacters(moduleId);
      if (!chars.length) return;
      const words = WORDS.filter((w) => chars.some((c) => c.module_id === w.module_id));
      let checked = 0;
      for (let round = 0; round < 120; round++) {
        for (const q of generateExerciseQuestions('mixed', 12, chars, words, { currentModuleId: moduleId, modules: MODULES, onlyKind: 'audio-type-sequence' })) {
          if (q.kind !== 'audio-type-sequence') continue;
          expect(isAmbiguousToHear(audioUnits(q, known), known), q.audioPrompt).toBe(false);
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(500);
    }, 30_000);
  }

  it('Modo Tempo', () => {
    const chars = readableCharacters(CHARACTERS);
    for (let round = 0; round < 800; round++) {
      const q = generateTimeModeQuestion(undefined, chars, WORDS);
      if (q.kind === 'audio-type-sequence') expect(isAmbiguousToHear(audioUnits(q, known), known), q.audioPrompt).toBe(false);
    }
  }, 30_000);
});
