import { describe, expect, it } from 'vitest';
import { CHARACTERS, EXERCISES, MODULES, WORDS } from '../data';
import { getJourneySteps } from '@/lib/journey/steps';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, tilesFor } from '@/lib/exercises/generator';
import { splitKana } from '@/lib/exercises/kana';
import { breakdownWord, buildGuidedItems } from '@/lib/words/tutorial';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';
import { isChallengeUnlocked, isModuleUnlocked } from '@/lib/journey/service';
const id='hiragana-combinacoes';
describe('Combinações',()=>{
 it('provides 33 combinations, fifteen complete cards and the standard journey',()=>{
  const chars=CHARACTERS.filter(c=>c.module_id===id),words=WORDS.filter(w=>w.module_id===id);
  expect(MODULES.find(m=>m.id===id)).toMatchObject({is_available:true,order_index:16,title:'Combinações'});
  expect(chars).toHaveLength(33);expect(words).toHaveLength(15);
  for(const w of words){expect(chars.some(c=>w.kana.includes(c.japanese_character))).toBe(true);expect(w.example?.japanese).toContain(w.kana);expect(w.example?.vocabulary.map(v=>v.text).join('')).toBe(w.example?.japanese.replace(/[\s。、]/g,''));expect(breakdownWord(w,CHARACTERS).map(p=>p.romaji).join('')).toBe(w.romaji);}
  expect(EXERCISES.filter(e=>e.module_id===id).map(e=>e.question_count)).toEqual([12,12,24,56]);expect(getJourneySteps(id)).toHaveLength(7);
 });
 it('keeps small kana together in word cards and build keyboards',()=>{
  const words=WORDS.filter(w=>w.module_id===id), chars=getCumulativeCharacters(id), all=chars.map(c=>c.japanese_character);
  expect(splitKana('きょう',all)).toEqual(['きょ','う']);
  expect(breakdownWord(words.find(w=>w.kana==='きょう')!,chars)).toEqual([{kana:'きょ',romaji:'kyo'},{kana:'う',romaji:'u'}]);
  for(const item of buildGuidedItems(words,chars).filter(i=>i.kind==='build')) for(const unit of splitKana(item.word.kana,all)) expect(item.options).toContain(unit);
  expect(tilesFor('ぎゅうにゅう',all)).toEqual(expect.arrayContaining(['ぎゅ','う','にゅ']));
 });
 it('generates final and timed word questions using combination units',()=>{
  const questions=generateExerciseQuestions('mixed',56,getCumulativeCharacters(id),getCumulativeWords(id),{profile:'progressive',currentModuleId:id,modules:MODULES});
  expect(questions).toHaveLength(56);expect(new Set(questions.map(q=>q.difficulty))).toEqual(new Set([1,2,3,4]));
  for (const q of questions.filter(q=>q.format==='choice' || q.format==='tiles')) {
   expect(q.options.length).toBeLessThanOrEqual(26);
   if (q.format==='choice') expect(q.options).toContain(q.correctAnswer);
  }
  const onlyWords=generateExerciseQuestions('word',50,getCumulativeCharacters(id),getCumulativeWords(id),{profile:'balanced',currentModuleId:id,modules:MODULES});
  expect(onlyWords.every(q=>WORDS.filter(w=>w.module_id===id).some(w=>q.id.endsWith(w.id)))).toBe(true);
 });
 it('requires all previous finals and unlocks timed mode after completing the journey',async()=>{
  const user=await createUser('combo_test','hash','Aluno');
  const finish=async(ex:string)=>{const e=EXERCISES.find(x=>x.id===ex)!;const a=await startExerciseAttempt(user.id,ex);await finishExerciseAttempt(a.id,user.id,e.question_count,0);};
  expect(await isModuleUnlocked(user.id,id)).toBe(false);
  for(const ex of ['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final','hiragana-dakuten-g-final','hiragana-dakuten-z-final','hiragana-dakuten-d-final','hiragana-dakuten-b-final','hiragana-dakuten-p-final'])await finish(ex);
  expect(await isModuleUnlocked(user.id,id)).toBe(true);expect(await isChallengeUnlocked(user.id,'challenge-combinacoes-tempo')).toBe(false);
  for(const step of getJourneySteps(id)){if(step.exerciseId)await finish(step.exerciseId);else await storeStep(user.id,id,step.key);}
  expect(await isChallengeUnlocked(user.id,'challenge-combinacoes-tempo')).toBe(true);
 });
});
