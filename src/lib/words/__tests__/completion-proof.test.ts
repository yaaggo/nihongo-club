// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createWordsProof, validateWordsProof } from '../completion-proof';
import type { GuidedItem } from '../tutorial';

const items = [{ kind: 'build', options:['あ','い'], answer:'あい', word: { id:'ai',kana:'あい',romaji:'ai',meaning:'amor',module_id:'hiragana-vogais',aliases:[] } }] satisfies GuidedItem[];
describe('server validation of guided word completion', () => {
  it('accepts complete answers only for the signed student and module', () => {
    const token = createWordsProof('student','module',items);
    expect(validateWordsProof('student','module',token,['あい'])).toBe(true);
    expect(validateWordsProof('other','module',token,['あい'])).toBe(false);
    expect(validateWordsProof('student','other',token,['あい'])).toBe(false);
    expect(validateWordsProof('student','module',token,[])).toBe(false);
    expect(validateWordsProof('student','module',token,['いあ'])).toBe(false);
    expect(validateWordsProof('student','module',undefined,['あい'])).toBe(false);
    expect(validateWordsProof('student','module',token+'x',['あい'])).toBe(false);
  });
  it('rejects expired or empty practices', () => {
    const token = createWordsProof('student','module',items);
    const now = Date.now();
    vi.spyOn(Date,'now').mockReturnValue(now+3*60*60*1000);
    expect(validateWordsProof('student','module',token,['あい'])).toBe(false);
    vi.restoreAllMocks();
    expect(validateWordsProof('student','module',createWordsProof('student','module',[]),[])).toBe(false);
  });
});
