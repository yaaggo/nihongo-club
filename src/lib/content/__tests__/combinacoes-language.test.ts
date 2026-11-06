import { describe, expect, it } from 'vitest';
import { COMBINACOES_WORDS, COMBINACOES_CHARACTERS } from '../combinacoes';
import { COMBO_SUB_ALL_WORDS } from '../combinacoes-sub-words';
import { COMBO_GROUPS } from '@/lib/journey/combinacoes';
import { COMBO_EXAMPLES } from '../examples';
import { comboMnemonic } from '../combinacoes';

const BASE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo', ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
};
const SMALL: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
function toRomaji(text: string): string {
  let out = '';
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (/[\s。、？！]/.test(c)) continue;
    if (c === 'ー') { out += out.slice(-1); continue; }
    if (c === 'っ') { const next = BASE[chars[i + 1]] ?? ''; out += next.startsWith('ch') ? 't' : next[0] ?? ''; continue; }
    const next = chars[i + 1];
    if (next && SMALL[next] && BASE[c]) {
      const b = BASE[c];
      const v = SMALL[next];
      const stem = b === 'shi' ? 'sh' : b === 'chi' ? 'ch' : b === 'ji' ? 'j' : b.slice(0, -1) + 'y';
      out += (stem.endsWith('y') || stem === 'sh' || stem === 'ch' || stem === 'j') ? stem + v : stem + v;
      i++; continue;
    }
    out += BASE[c] ?? `[${c}]`;
  }
  return out;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z\[\]]/g, '').replace(/m(?=[bmp])/g, 'n');
function sentenceRomaji(japanese: string) {
  return japanese.split(/\s+/).filter(Boolean).map(chunk => {
    const m = chunk.match(/^(.+?)([はをへ])(。?)$/);
    if (m && m[1].length > 0 && !/^[はをへ]$/.test(chunk)) return toRomaji(m[1]) + (m[2] === 'は' ? 'wa' : m[2] === 'を' ? 'o' : 'e');
    if (chunk === 'は' || chunk === 'を' || chunk === 'へ') return chunk === 'は' ? 'wa' : chunk === 'を' ? 'o' : 'e';
    return toRomaji(chunk);
  }).join('');
}

describe('Combinações: revisão do japonês', () => {
 it('romaji, frases, grupos e sons conferem com o kana', () => {
  const problems: string[] = [];
  for (const ch of COMBINACOES_CHARACTERS) if (norm(toRomaji(ch.japanese_character)) !== norm(ch.romaji)) problems.push(`CHAR ${ch.japanese_character} romaji=${ch.romaji} esperado=${toRomaji(ch.japanese_character)}`);
  const all = [...COMBINACOES_WORDS, ...COMBO_SUB_ALL_WORDS];
  const seen = new Set<string>();
  for (const w of all) {
    if (seen.has(w.id)) continue; seen.add(w.id);
    if (norm(toRomaji(w.kana)) !== norm(w.romaji)) problems.push(`WORD ${w.kana} romaji=${w.romaji} esperado=${toRomaji(w.kana)}`);
    if (w.example) {
      const exp = sentenceRomaji(w.example.japanese);
      if (norm(exp) !== norm(w.example.romaji)) problems.push(`EX ${w.example.japanese} romaji="${w.example.romaji}" esperado=${exp}`);
      if (!w.example.japanese.includes(w.kana)) problems.push(`EX sem a palavra ${w.kana}: ${w.example.japanese}`);
      for (const v of w.example.vocabulary) if (!w.example.japanese.includes(v.text)) problems.push(`VOCAB fora da frase ${v.text} em ${w.example.japanese}`);
    }
    // todo caractere da palavra e do exemplo deve ser conhecido (hiragana)
    if (/[^぀-ゟ\s。、ー]/.test(w.kana)) problems.push(`WORD com caractere não-hiragana: ${w.kana}`);
  }
  // cada grupo: palavras do grupo usam só combinações do próprio grupo e dos anteriores
  const order = COMBO_GROUPS.map(g => g.kana.split(' '));
  COMBO_GROUPS.forEach((g, gi) => {
    const allowed = new Set(order.slice(0, gi + 1).flat());
    const sub = COMBO_SUB_ALL_WORDS.filter(w => w.module_id.endsWith('-' + g.id));
    for (const w of sub) for (const m of [...(w.kana + (w.example?.japanese ?? '')).matchAll(/[きしちにひみりぎじびぴ][ゃゅょ]/g)]) if (!allowed.has(m[0])) problems.push(`GRUPO ${g.id}: ${w.kana} usa ${m[0]} de grupo posterior`);
    if (sub.length !== 3) problems.push(`GRUPO ${g.id} tem ${sub.length} palavras`);
    const used = new Set(sub.map(w => (w.kana.match(/[きしちにひみりぎじびぴ][ゃゅょ]/g) ?? [])).flat());
    const missing = g.kana.split(' ').filter(k => !used.has(k));
    if (missing.length) problems.push(`GRUPO ${g.id}: sons sem palavra: ${missing.join(' ')}`);
  });
  // números e contadores se escrevem juntos (ひゃくえん, さんびゃくえん), sem espaço
  for (const w of all) if (w.example && /(ひゃく|じゅう|びゃく)s+えん/.test(w.example.japanese)) problems.push('ESPAÇO entre número e えん: ' + w.example.japanese);
  expect(problems).toEqual([]);
 });

 it('todo som tem exemplos reais, com o próprio som e romaji certo', () => {
  const problems: string[] = [];
  for (const ch of COMBINACOES_CHARACTERS) {
    const list = COMBO_EXAMPLES[ch.japanese_character];
    if (!list || list.length === 0) { problems.push('sem exemplo: ' + ch.japanese_character); continue; }
    for (const example of list) {
      if (!example.kana.includes(ch.japanese_character)) problems.push(example.kana + ' não contém ' + ch.japanese_character);
      if (norm(toRomaji(example.kana)) !== norm(example.romaji)) problems.push(example.kana + ' romaji=' + example.romaji + ' esperado=' + toRomaji(example.kana));
      if (/[^぀-ゟ]/.test(example.kana)) problems.push('não é hiragana: ' + example.kana);
    }
  }
  expect(problems).toEqual([]);
 });

 it('a dica de cada combinação explica o par numa batida só', () => {
  for (const ch of COMBINACOES_CHARACTERS) {
    expect(ch.mnemonic).toContain('numa batida só');
    expect(ch.mnemonic).toContain(ch.japanese_character);
    expect(ch.mnemonic).toBe(comboMnemonic(ch.japanese_character, ch.romaji));
  }
  expect(comboMnemonic('じゃ', 'ja')).toContain('"ji-ya"');
 });

 it('cobre as 11 colunas e as 33 combinações do hiragana, sem repetir som', () => {
  const kana = COMBINACOES_CHARACTERS.map(c => c.japanese_character);
  expect(kana).toHaveLength(33);
  expect(new Set(kana).size).toBe(33);
  expect(COMBO_GROUPS).toHaveLength(11);
  for (const g of COMBO_GROUPS) for (const k of g.kana.split(' ')) expect(kana).toContain(k);
 });
});
