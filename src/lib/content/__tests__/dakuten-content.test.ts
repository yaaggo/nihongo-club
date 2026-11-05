import { describe, expect, it } from 'vitest';
import { CHARACTERS, EXERCISES, MODULES, WORDS } from '../data';
import { getJourneySteps } from '@/lib/journey/steps';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { isChallengeUnlocked, isModuleUnlocked } from '@/lib/journey/service';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';
const id='hiragana-dakuten';
describe('Dakuten',()=>{
 it('has fifteen complete beginner cards using only taught kana and five characters',()=>{
  expect(MODULES.find(m=>m.id===id)).toMatchObject({is_available:true,order_index:11});
  expect(CHARACTERS.filter(c=>c.module_id===id).map(c=>c.japanese_character)).toEqual(['が','ぎ','ぐ','げ','ご','ざ','じ','ず','ぜ','ぞ','だ','ぢ','づ','で','ど','ば','び','ぶ','べ','ぼ','ぱ','ぴ','ぷ','ぺ','ぽ']);
  const words=WORDS.filter(w=>w.module_id===id);expect(words).toHaveLength(15);
  for(const w of words){expect(w.kana).toMatch(/^[あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]+$/);expect(w.kana).toMatch(/[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/);expect(w.example?.japanese).toContain(w.kana);expect(w.example?.vocabulary.map(v=>v.text).join('')).toBe(w.example?.japanese.replace(/[\s。、]/g,''));expect(w.example?.romaji&&w.example?.translation&&w.example?.tip).toBeTruthy();}
  expect(EXERCISES.filter(e=>e.module_id===id).map(e=>e.question_count)).toEqual([12,12,24,56]);expect(getJourneySteps(id)).toHaveLength(7);
 });
 it('generates a progressive 56-question final from learned content',()=>{
  const questions=generateExerciseQuestions('mixed',56,getCumulativeCharacters(id),getCumulativeWords(id),{profile:'progressive',currentModuleId:id,modules:MODULES});expect(questions).toHaveLength(56);expect(new Set(questions.map(q=>q.difficulty))).toEqual(new Set([1,2,3,4]));
 });
 it('does not offer two indistinguishable kana or readings for the same audio',()=>{
  const questions=generateExerciseQuestions('mixed',400,getCumulativeCharacters(id),getCumulativeWords(id),{currentModuleId:id,modules:MODULES});
  for(const q of questions.filter(q=>q.kind==='audio-choice-char' && ['お','を'].includes(q.correctAnswer))) expect(q.options.filter(v=>v==='お'||v==='を')).toHaveLength(1);
  for(const q of questions.filter(q=>q.kind==='audio-choice-romaji')) expect(q.options).not.toContain('wo');
  for(const q of questions.filter(q=>q.kind==='audio-choice-char' && ['じ','ぢ','ず','づ'].includes(q.correctAnswer))) expect(q.options.filter(v=>q.correctAnswer==='じ'||q.correctAnswer==='ぢ' ? v==='じ'||v==='ぢ' : v==='ず'||v==='づ')).toHaveLength(1);
 });
 it('requires all previous finals and unlocks timed mode on completion',async()=>{
  const user=await createUser('dakuten_test','hash','Aluno D');
  const finish=async(ex:string)=>{const e=EXERCISES.find(x=>x.id===ex)!;const a=await startExerciseAttempt(user.id,ex);await finishExerciseAttempt(a.id,user.id,e.question_count,0);};
  expect(await isModuleUnlocked(user.id,id)).toBe(false);
  for(const ex of ['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final'])await finish(ex);
  expect(await isModuleUnlocked(user.id,id)).toBe(true);expect(await isChallengeUnlocked(user.id,'challenge-dakuten-tempo')).toBe(false);
  for(const step of getJourneySteps(id)){if(step.exerciseId)await finish(step.exerciseId);else await storeStep(user.id,id,step.key);}
  expect(await isChallengeUnlocked(user.id,'challenge-dakuten-tempo')).toBe(true);
 });
});
