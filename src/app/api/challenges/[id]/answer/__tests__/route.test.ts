import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../route';
import { POST as startChallenge } from '../../start/route';
import * as content from '@/lib/content/data';
import { getContent } from '@/lib/content/repository';
import { activeChallenges } from '@/lib/exercises/active-sessions';
import { generateSingleChallengeQuestion, type GeneratedQuestion } from '@/lib/exercises/generator';

vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>({id:'student'})}));
vi.mock('@/lib/content/repository',()=>({getContent:vi.fn()}));
vi.mock('@/lib/db',()=>({getUserChallengeBest:async()=>null,getStageChallengeLeaderboard:async()=>[],startChallengeAttempt:async()=>({id:'new-attempt',started_at:new Date().toISOString()})}));
vi.mock('@/lib/journey/service',()=>({CHALLENGE_UNLOCKS:{'challenge-vogais-tempo':{moduleId:'hiragana-vogais'}},isChallengeUnlocked:async()=>true}));
vi.mock('@/lib/exercises/active-sessions',()=>({activeChallenges:{get:vi.fn(),set:vi.fn(),commitChallenge:vi.fn()}}));

type Session=NonNullable<Awaited<ReturnType<typeof activeChallenges.get>>>;
let stored:Session|null;
let questions:GeneratedQuestion[];
const id='challenge-vogais-tempo';
const params={params:Promise.resolve({id})};
const send=(body:unknown)=>POST(new Request(`http://localhost/api/challenges/${id}/answer`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),params);

beforeEach(()=>{
  vi.clearAllMocks();vi.useFakeTimers();vi.setSystemTime(new Date('2026-11-04T23:00:00Z'));
  vi.mocked(getContent).mockResolvedValue(content);
  const chars=content.CHARACTERS.filter(c=>c.module_id==='hiragana-vogais');
  questions=Array.from({length:3},(_,i)=>({...generateSingleChallengeQuestion(undefined,chars),id:`q-${i}`}));
  stored={attemptId:'attempt',userId:'student',challengeId:id,moduleId:'hiragana-vogais',startedAt:Date.now()-1000,currentQuestion:questions[0],upcomingQuestions:questions.slice(1),correctAnswers:0,incorrectAnswers:0};
  vi.mocked(activeChallenges.get).mockImplementation(async()=>stored?structuredClone(stored):undefined);
  vi.mocked(activeChallenges.set).mockImplementation(async(_id,value)=>{stored=structuredClone(value);});
  vi.mocked(activeChallenges.commitChallenge).mockImplementation(async(value,previous,finished)=>{
    if(!stored||stored.currentQuestion.id!==previous)return null;
    stored=finished?null:structuredClone(value);return {duration_ms:1000};
  });
});
afterEach(()=>vi.useRealTimers());

describe('buffered timed game API',()=>{
  it('starts with a server-owned question buffer, unique IDs, private answers and a synchronized clock',async()=>{
    const response=await startChallenge(new Request(`http://localhost/api/challenges/${id}/start`,{method:'POST'}),params);
    expect(response.status).toBe(200);const data=await response.json();
    expect(data.upcomingQuestions).toHaveLength(12);
    expect(new Set([data.firstQuestion,...data.upcomingQuestions].map(q=>q.id)).size).toBe(13);
    expect(data.remainingTimeMs).toBeGreaterThan(0);
    expect(data.remainingTimeMs).toBeLessThanOrEqual(data.timeLimitMs);
    for(const q of [data.firstQuestion,...data.upcomingQuestions]){expect(q).not.toHaveProperty('accepted');expect(q).not.toHaveProperty('correctAnswer');}
    expect(stored!.upcomingQuestions![0].accepted.length).toBeGreaterThan(0);
  });

  it('grades a batch in order and replenishes the same authoritative frontier atomically',async()=>{
    const response=await send({attemptId:'attempt',answers:questions.slice(0,2).map(q=>({questionId:q.id,selectedOption:q.correctAnswer}))});
    expect(response.status).toBe(200);const data=await response.json();
    expect(data.correctCount).toBe(2);expect(data.nextQuestion.id).toBe('q-2');
    expect(data.upcomingQuestions).toHaveLength(12);
    expect(activeChallenges.commitChallenge).toHaveBeenCalledTimes(1);
    expect(vi.mocked(activeChallenges.commitChallenge).mock.calls[0][1]).toBe('q-0');
    expect(stored!.correctAnswers).toBe(2);
    for(const q of data.upcomingQuestions){expect(q).not.toHaveProperty('accepted');expect(q).not.toHaveProperty('correctAnswer');}
  });

  it('stops at the first error, without crediting subsequent batch answers',async()=>{
    const response=await send({attemptId:'attempt',answers:[{questionId:'q-0',selectedOption:questions[0].correctAnswer},{questionId:'q-1',selectedOption:'wrong'},{questionId:'q-2',selectedOption:questions[2].correctAnswer}]});
    const data=await response.json();expect(data.isFinished).toBe(true);expect(data.correctCount).toBe(1);expect(data.incorrectCount).toBe(1);expect(stored).toBeNull();
  });

  it('rejects forged, repeated and out-of-order answers without persisting partial scores',async()=>{
    const bodies=[{answers:[{questionId:'invented',selectedOption:'a'}]},{answers:[{questionId:'q-0',selectedOption:'a'},{questionId:'q-0',selectedOption:'a'}]},{answers:[{questionId:'q-0',selectedOption:questions[0].correctAnswer},{questionId:'q-2',selectedOption:questions[2].correctAnswer}]}];
    for(const body of bodies)expect((await send({attemptId:'attempt',...body})).status).toBe(400);
    expect(activeChallenges.commitChallenge).not.toHaveBeenCalled();expect(stored!.correctAnswers).toBe(0);
  });

  it('does not credit late batches and accepts an empty expiry notification',async()=>{
    stored!.startedAt=Date.now()-60001;
    const response=await send({attemptId:'attempt',answers:[]});
    const data=await response.json();expect(data.timedOut).toBe(true);expect(data.isFinished).toBe(true);expect(data.correctCount).toBe(0);expect(data.incorrectCount).toBe(0);
  });

  it('grades arrival time rather than making an on-time answer late through database latency',async()=>{
    stored!.startedAt=Date.now()-59000;
    vi.mocked(getContent).mockImplementationOnce(async()=>{vi.setSystemTime(Date.now()+2000);return content;});
    const response=await send({attemptId:'attempt',answers:[{questionId:'q-0',selectedOption:questions[0].correctAnswer}]});
    const data=await response.json();expect(data.correctCount).toBe(1);expect(data.isFinished).toBe(false);expect(data.remainingTimeMs).toBe(0);
  });

  it('does not accept a body that finishes arriving after the deadline',async()=>{
    stored!.startedAt=Date.now()-59000;
    const stream=new ReadableStream({start(controller){vi.setSystemTime(Date.now()+2000);controller.enqueue(new TextEncoder().encode(JSON.stringify({attemptId:'attempt',answers:[{questionId:'q-0',selectedOption:questions[0].correctAnswer}]})));controller.close();}});
    const slowBody=new Request('http://localhost/api/challenges/timed/answer',{method:'POST',headers:{'content-type':'application/json'},body:stream,duplex:'half'} as RequestInit);
    const data=await (await POST(slowBody,params)).json();
    expect(data.timedOut).toBe(true);expect(data.correctCount).toBe(0);
  });

  it('keeps the existing single-answer protocol working',async()=>{
    const response=await send({attemptId:'attempt',questionId:'q-0',selectedOption:questions[0].correctAnswer});
    const data=await response.json();expect(response.status).toBe(200);expect(data.correctCount).toBe(1);expect(data.nextQuestion.id).toBe('q-1');
  });
});
