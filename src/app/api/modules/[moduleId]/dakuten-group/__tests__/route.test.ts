// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { POST } from '../route';
import { getCurrentUser } from '@/lib/auth/get-user';
import { createUser, finishExerciseAttempt, getStoredSteps, startExerciseAttempt } from '@/lib/db';
import { EXERCISES } from '@/lib/content/data';
import { completeStep } from '@/lib/journey/service';
import { dakutenGroup } from '@/lib/journey/dakuten';
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: vi.fn() }));
const params = Promise.resolve({moduleId:'hiragana-dakuten'});
const send = (group:string, origin='http://localhost:3000', answers = dakutenGroup(group)?.kana.split(' ')) => POST(new Request('http://localhost:3000/api/modules/hiragana-dakuten/dakuten-group', {method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({group,answers})}),{params});
describe('Dakuten group progression',()=>{
 it('requires authentication, module access and the correct order, then saves the introduction once',async()=>{
  vi.mocked(getCurrentUser).mockResolvedValue(null);
  expect((await send('g')).status).toBe(401);
  const user=await createUser('dakuten_group_test','hash','Aluno');
  vi.mocked(getCurrentUser).mockResolvedValue({id:user.id,username:user.username,display_name:'Aluno',avatar_url:null});
  expect((await send('g','https://other.invalid')).status).toBe(403);
  expect((await send('g')).status).toBe(403);
  const earlier=['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final'];
  for(const id of earlier){const ex=EXERCISES.find(e=>e.id===id)!;const attempt=await startExerciseAttempt(user.id,id);await finishExerciseAttempt(attempt.id,user.id,ex.question_count,0);}
  expect((await send('g','http://localhost:3000',['が'])).status).toBe(400);
  expect(await completeStep(user.id,'hiragana-dakuten','learn')).toEqual({ok:false,reason:'incomplete'});
  expect((await send('z')).status).toBe(409);
  for(const id of ['g','z','d','b']) {
    const response = await send(id);
    expect(response.status).toBe(200);
    expect((await response.json()).completion).toBeNull();
  }
  const last = await send('p');
  expect(last.status).toBe(200);
  expect((await last.json()).completion.awardedRp).toBe(5);
  const stored=await getStoredSteps(user.id,'hiragana-dakuten');
  expect(stored.filter(s=>s.startsWith('daku_learn_'))).toHaveLength(5);
  expect(stored.filter(s=>s==='learn')).toHaveLength(1);
  const replay = await send('p');
  expect(replay.status).toBe(200);
  expect((await replay.json()).completion.awardedRp).toBe(0);
  expect((await getStoredSteps(user.id,'hiragana-dakuten')).filter(s=>s==='learn')).toHaveLength(1);
 });
});
