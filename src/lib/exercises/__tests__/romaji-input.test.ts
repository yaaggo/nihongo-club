import { describe, expect, it } from 'vitest';
import { finalizeKana, romajiToKana } from '../romaji-input';

describe('romajiToKana (ao vivo)', () => {
  it.each([
    ['a', 'あ'], ['ai', 'あい'], ['kioku', 'きおく'], ['keiko', 'けいこ'], ['shi', 'し'], ['si', 'し'], ['tsu', 'つ'], ['fu', 'ふ'],
    ['kyou', 'きょう'], ['sha', 'しゃ'], ['sya', 'しゃ'], ['cha', 'ちゃ'], ['ja', 'じゃ'], ['nyuu', 'にゅう'], ['ookii', 'おおきい'],
    ['kitte', 'きって'], ['matcha', 'まっちゃ'], ['kanji', 'かんじ'], ['konnichiwa', 'こんにちわ'], ['kinnen', 'きんねん'], ["kon'ya", 'こんや'], ['nna', 'んな'], ['wo', 'を'],
  ])('%s → %s', (input, kana) => expect(finalizeKana(input)).toBe(kana));
  it('o final incompleto fica em letras até a próxima tecla', () => {
    expect(romajiToKana('k')).toBe('k');
    expect(romajiToKana('ka')).toBe('か');
    expect(romajiToKana('kak')).toBe('かk');
    expect(romajiToKana('kasn')).toBe('かsn');
    expect(romajiToKana('kan')).toBe('かn');
    expect(romajiToKana('kany')).toBe('かny');
    expect(romajiToKana('sh')).toBe('sh');
  });
  it('"n" sobrando no fim vira ん só ao enviar', () => {
    expect(romajiToKana('hon')).toBe('ほn');
    expect(finalizeKana('hon')).toBe('ほん');
    expect(romajiToKana('honn')).toBe('ほん');
  });
  it('digitar letra por letra converte passo a passo e hiragana já escrito passa direto', () => {
    let shown = '';
    for (const key of 'keiko') shown = romajiToKana(shown + key);
    expect(shown).toBe('けいこ');
    expect(romajiToKana('あいk')).toBe('あいk');
    expect(romajiToKana('KA')).toBe('か');
    expect(romajiToKana('')).toBe('');
  });
});
