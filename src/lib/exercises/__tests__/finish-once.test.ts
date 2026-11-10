// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createUser, startExerciseAttempt } from '@/lib/db';
import { activeExercises } from '../active-sessions';
import { generateExerciseQuestions } from '../generator';
import { CHARACTERS } from '@/lib/content/data';
import type { Profile } from '@/types';

const state=vi.hoisted(()=>({user:null as Profile|null}));
vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>state.user}));
import { POST } from '@/app/api/exercises/[id]/finish/route';
const exerciseId='ex-hiragana-vowels-char-to-romaji';

describe('retrying an exercise completion',()=>{
  it('counts time until the complete request body arrives',async()=>{
    const user=await createUser(`body_${Math.random().toString(36).slice(2,8)}`,'fixture','Arrival');state.user=user;
    const attempt=await startExerciseAttempt(user.id,exerciseId),base=Date.parse(attempt.started_at);
    const questions=generateExerciseQuestions('char_to_romaji',1,CHARACTERS.filter(c=>c.module_id==='hiragana-vogais'));
    await activeExercises.set(attempt.id,{attemptId:attempt.id,userId:user.id,exerciseId,startedAt:base,questions});
    vi.useFakeTimers();vi.setSystemTime(base);
    try{
      const stream=new ReadableStream({pull(controller){vi.setSystemTime(base+5000);controller.enqueue(new TextEncoder().encode(JSON.stringify({attemptId:attempt.id,answers:[{questionId:questions[0].id,selectedOption:questions[0].correctAnswer}]})));controller.close();}});
      const request=new Request('http://localhost/api/exercises/x/finish',{method:'POST',headers:{'content-type':'application/json'},body:stream,duplex:'half'} as RequestInit);
      const response=await POST(request,{params:Promise.resolve({id:exerciseId})});expect(response.status).toBe(200);
      expect((await response.json()).attempt.duration_ms).toBe(5000);
    }finally{vi.useRealTimers();}
  });
  it('recovers the same official result after a lost response and competing retries',async()=>{
    const user=await createUser(`finish_${Math.random().toString(36).slice(2,8)}`,'fixture','Finish'); state.user=user;
    const attempt=await startExerciseAttempt(user.id,exerciseId);
    const questions=generateExerciseQuestions('char_to_romaji',2,CHARACTERS.filter(c=>c.module_id==='hiragana-vogais'));
    await activeExercises.set(attempt.id,{attemptId:attempt.id,userId:user.id,exerciseId,startedAt:Date.parse(attempt.started_at),questions});
    const answers=questions.map(q=>({questionId:q.id,selectedOption:q.correctAnswer}));
    const send=(selected=answers)=>POST(new Request('http://localhost/api/exercises/x/finish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({attemptId:attempt.id,answers:selected})}),{params:Promise.resolve({id:exerciseId})});
    const responses=await Promise.all([send(),send()]);
    expect(responses.map(r=>r.status)).toEqual([200,200]);
    const [a,b]=await Promise.all(responses.map(r=>r.json()));
    expect(a.attempt).toEqual(b.attempt);
    expect(a.attempt.correct_answers).toBe(2);
    expect(await activeExercises.get(attempt.id)).toBeUndefined();
    const recovered=await (await send([])).json();
    expect(recovered.attempt).toEqual(a.attempt);
    state.user=await createUser(`other_${Math.random().toString(36).slice(2,8)}`,'fixture','Other');
    expect((await send()).status).toBe(400);
  });
});
