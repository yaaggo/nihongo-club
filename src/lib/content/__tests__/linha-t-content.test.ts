import { describe, it, expect } from 'vitest';
import { MODULES, CHARACTERS, WORDS, EXERCISES, STAGE_CHALLENGES } from '../data';
import { CHARACTER_EXAMPLES } from '../examples';
import { getJourneySteps } from '@/lib/journey/steps';
import { getCumulativeCharacters, getCumulativeWords, generateExerciseQuestions } from '@/lib/exercises/generator';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';
import { isModuleUnlocked, isChallengeUnlocked } from '@/lib/journey/service';
const id='hiragana-linha-t';
describe('Linha T',()=>{
 it('provides the five characters, reviewed cards and four exercises without future kana',()=>{
  expect(MODULES.find(m=>m.id===id)).toMatchObject({is_available:true,order_index:4});
  const chars=CHARACTERS.filter(c=>c.module_id===id);
  expect(chars.map(c=>[c.japanese_character,c.romaji,c.stroke_count])).toEqual([['た','ta',4],['ち','chi',2],['つ','tsu',1],['て','te',1],['と','to',2]]);
  for(const char of chars) for(const ex of CHARACTER_EXAMPLES[char.japanese_character]) expect(ex.kana).toMatch(/^[あいうえおかきくけこさしすせそたちつてと]+$/);
  const words=WORDS.filter(w=>w.module_id===id); expect(words).toHaveLength(15);
  expect(words.map(w=>w.id)).not.toContain('word-t-chika');
  expect(words.map(w=>w.id)).not.toContain('word-t-teki');
  for (const kana of ['た','ち','つ','て','と']) expect(words.some(w=>w.kana.includes(kana))).toBe(true);
  expect(words.filter(w=>w.example?.vocabulary.some(v=>v.text === 'あります' || v.text === 'います')).length).toBeLessThanOrEqual(2);
  for(const w of words){expect(w.kana).toMatch(/^[あいうえおかきくけこさしすせそたちつてと]+$/);expect(w.kana).toMatch(/[たちつてと]/);expect(w.example?.japanese).toContain(w.kana);expect(w.example?.vocabulary.map(v=>v.text).join('')).toBe(w.example?.japanese.replace(/[\s。、]/g,''));expect(w.example?.romaji && w.example?.translation && w.example?.tip).toBeTruthy();}
  expect(EXERCISES.filter(e=>e.module_id===id).map(e=>e.question_count)).toEqual([12,12,24,56]);
  expect(getJourneySteps(id)).toHaveLength(7);
  expect(STAGE_CHALLENGES.find(c=>c.id==='challenge-linha-t-tempo')).toMatchObject({time_limit_ms:60000,max_errors:1});
 });
 it('generates the progressive final with accumulated content and all four levels',()=>{
  const questions=generateExerciseQuestions('mixed',56,getCumulativeCharacters(id),getCumulativeWords(id),{profile:'progressive',currentModuleId:id,modules:MODULES});
  expect(questions).toHaveLength(56);expect(new Set(questions.map(q=>q.difficulty))).toEqual(new Set([1,2,3,4]));
 });
 it('requires all previous finals and keeps timed mode locked before the T final',async()=>{
  const user=await createUser('linha_t_test','hash','Aluno T');
  const finish=async(exerciseId:string)=>{const e=EXERCISES.find(x=>x.id===exerciseId)!;const a=await startExerciseAttempt(user.id,exerciseId);await finishExerciseAttempt(a.id,user.id,e.question_count,0);};
  expect(await isModuleUnlocked(user.id,id)).toBe(false);
  for(const ex of ['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final']) await finish(ex);
  expect(await isModuleUnlocked(user.id,id)).toBe(true);
  expect(await isChallengeUnlocked(user.id,'challenge-linha-t-tempo')).toBe(false);
  for (const step of getJourneySteps(id).filter(s => s.key !== 'summit')) {
   if (step.exerciseId) await finish(step.exerciseId); else await storeStep(user.id,id,step.key);
  }
  await finish('ex-hiragana-t-final');
  expect(await isChallengeUnlocked(user.id,'challenge-linha-t-tempo')).toBe(true);
 });
});
