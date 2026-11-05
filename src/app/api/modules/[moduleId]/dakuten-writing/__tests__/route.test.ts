// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { POST } from '../route';
import { getCurrentUser } from '@/lib/auth/get-user';
import { createUser, finishExerciseAttempt, getStoredSteps, saveWritingDrawing, startExerciseAttempt, storeStep, WRITING_PHASES } from '@/lib/db';
import { CHARACTERS, EXERCISES } from '@/lib/content/data';
import { DAKUTEN_GROUPS } from '@/lib/journey/dakuten';
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: vi.fn() }));
const params = Promise.resolve({moduleId:'hiragana-dakuten'});
const send = (group:string) => POST(new Request('http://localhost:3000/api/modules/hiragana-dakuten/dakuten-writing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({group})}),{params});
describe('Dakuten writing groups',()=>{
 it('saves each family separately and awards writing RP only after all drawings exist',async()=>{
  const user=await createUser('dakuten_writing_test','hash','Aluno');
  vi.mocked(getCurrentUser).mockResolvedValue({id:user.id,username:user.username,display_name:'Aluno',avatar_url:null});
  const earlier=['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final'];
  for(const id of earlier){const e=EXERCISES.find(x=>x.id===id)!;const a=await startExerciseAttempt(user.id,id);await finishExerciseAttempt(a.id,user.id,e.question_count,0);}
  expect((await send('g')).status).toBe(403);
  await storeStep(user.id,'hiragana-dakuten','learn');
  const quiz=EXERCISES.find(e=>e.id==='ex-hiragana-daku-char-romaji')!;
  const attempt=await startExerciseAttempt(user.id,quiz.id);await finishExerciseAttempt(attempt.id,user.id,quiz.question_count,0);
  expect((await send('g')).status).toBe(409);
  for(const [index,group] of DAKUTEN_GROUPS.entries()){
    const chars=CHARACTERS.filter(c=>c.module_id==='hiragana-dakuten' && group.kana.split(' ').includes(c.japanese_character));
    for(const c of chars)for(const phase of WRITING_PHASES)await saveWritingDrawing(user.id,'hiragana-dakuten',{character_id:c.id,phase,svg:'<svg></svg>',stroke_count:c.stroke_count!});
    const response=await send(group.id);expect(response.status).toBe(200);
    const data=await response.json();expect(data.allDone).toBe(index===4);
    if(index===4)expect(data.completion.awardedRp).toBe(20);
    else expect((await getStoredSteps(user.id,'hiragana-dakuten')).includes('writing')).toBe(false);
  }
  const replay=await send('p');expect((await replay.json()).completion.awardedRp).toBe(0);
 });
});
