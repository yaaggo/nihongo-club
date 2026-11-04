import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Module, Character, Word } from '@/types';
import { makeRecentDrawer, makeWeightedDrawer, wordUsefulness } from '../sampling';
import { generateExerciseQuestions } from '../generator';
import { CHARACTERS, WORDS } from '@/lib/content/data';

const modules: Module[] = Array.from({length:10},(_,i) => ({id:`m${i+1}`,stage_id:'test',slug:`m${i+1}`,title:`M${i+1}`,description:'',order_index:i+1,is_available:true}));
const characters: Character[] = modules.map((m,i) => ({id:`c${i+1}`,module_id:m.id,japanese_character:String.fromCharCode(0x3042+i),romaji:`r${i+1}`,pronunciation:'',order_index:1}));
const words: Word[] = modules.map((m,i) => ({id:`w${i+1}`,module_id:m.id,kana:characters[i].japanese_character.repeat(2),romaji:`word${i+1}`,meaning:`meaning${i+1}`}));

afterEach(() => vi.restoreAllMocks());
describe('recent and useful content sampling', () => {
  it('allocates 50% current, 30% previous two and 20% older independent of vocabulary size', () => {
    // A large old module must not dominate the draw.
    const items = [...words,...Array.from({length:100},(_,i) => ({...words[0],id:`extra${i}`}))];
    const draw = makeRecentDrawer(items,100,'m10',modules);
    const result = Array.from({length:100},draw);
    expect(result.filter((w) => w.module_id==='m10')).toHaveLength(50);
    expect(result.filter((w) => w.module_id==='m9')).toHaveLength(20);
    expect(result.filter((w) => w.module_id==='m8')).toHaveLength(10);
    const older = result.filter((w) => !['m8','m9','m10'].includes(w.module_id));
    expect(older).toHaveLength(20);
    expect(new Set(older.map((w) => w.module_id)).size).toBe(7);
  });
  it('weights useful words while retaining specialized ones and normalizes sparse pools', () => {
    const common = {...words[0],kana:'いす'};
    const rare = {...words[1],kana:'すす'};
    expect(wordUsefulness(common)).toBe(4);
    expect(wordUsefulness(rare)).toBe(1);
    expect(wordUsefulness({...words[0],kana:'未分類'})).toBe(2);
    const draw = makeWeightedDrawer([common,rare],wordUsefulness);
    const result = Array.from({length:50},draw);
    expect(result.filter((w) => w===common)).toHaveLength(40);
    expect(result.filter((w) => w===rare)).toHaveLength(10);
    const only = makeRecentDrawer([common],56,'m10',modules,wordUsefulness);
    expect(Array.from({length:56},only).every((w) => w===common)).toBe(true);
  });
  it('uses runtime module order, maintains four difficulty levels and reviews older words in future finals', () => {
    let seed = 31;
    vi.spyOn(Math,'random').mockImplementation(() => ((seed = (seed*1664525+1013904223)>>>0)/2**32));
    const questions = generateExerciseQuestions('mixed',56,characters,words,{profile:'progressive',currentModuleId:'m10',modules});
    expect(questions).toHaveLength(56);
    expect(new Set(questions.map((q) => q.difficulty))).toEqual(new Set([1,2,3,4]));
    const wordQuestions = questions.filter((q) => words.some((w) => q.id.endsWith(`_${w.id}`)));
    const current = wordQuestions.filter((q) => q.id.endsWith('_w10'));
    expect(current.length/wordQuestions.length).toBeGreaterThan(0.45);
    expect(current.length/wordQuestions.length).toBeLessThan(0.56);
    expect(wordQuestions.some((q) => words.slice(0,7).some((w) => q.id.endsWith(`_${w.id}`)))).toBe(true);
    expect(questions.every((q) => q.accepted.includes(q.correctAnswer))).toBe(true);
  });
  it('prioritizes a useful mixed word over a specialized pure word in the actual vocabulary exercise', () => {
    const pool = WORDS.filter((word) => ['word-s-isu','word-s-susu'].includes(word.id));
    const questions = generateExerciseQuestions('word',50,CHARACTERS,pool,{profile:'progressive',currentModuleId:'hiragana-linha-s'});
    expect(questions.filter((q) => q.id.endsWith('_word-s-isu'))).toHaveLength(40);
    expect(questions.filter((q) => q.id.endsWith('_word-s-susu'))).toHaveLength(10);
    for (const question of questions.filter((q) => q.kind === 'word-choice-romaji')) {
      expect(question.options.every((option) => pool.some((word) => word.romaji === option))).toBe(true);
    }
  });
});
