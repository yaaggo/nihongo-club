import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChallengeRun } from '../useChallengeRun';
import { hashAnswer } from '@/lib/exercises/answers';

const question=(id:string)=>({id,format:'choice',type:'char_to_romaji',prompt:'あ',options:['a','i'],acceptedHashes:[hashAnswer('a','choice')]});
const response=(data:unknown)=>new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
const start=(id='attempt-a')=>({attemptId:id,maxErrors:1,timeLimitMs:60000,remainingTimeMs:60000,firstQuestion:question(id+'-1'),upcomingQuestions:[question(id+'-2'),question(id+'-3')]});
const next=(n:number)=>({isFinished:false,correctCount:n,incorrectCount:0,nextQuestion:question('attempt-a-'+(n+1)),upcomingQuestions:[question('attempt-a-'+(n+2)),question('attempt-a-'+(n+3))],remainingTimeMs:59000});
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(r=>{resolve=r;});return {promise,resolve};}
async function kickoff(){await act(async()=>{vi.advanceTimersByTime(0);});}

beforeEach(()=>{vi.useFakeTimers();});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});

describe('fast timed challenge lifecycle',()=>{
  it('waits for committed server feedback in competitive rounds and blocks a second answer',async()=>{
    const slow=deferred<Response>();
    const fetch=vi.fn().mockResolvedValueOnce(response({...start(),serverGraded:true})).mockReturnValueOnce(slow.promise);
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));await kickoff();
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    expect(result.current.currentQuestion?.id).toBe('attempt-a-1');
    expect(result.current.correctCount).toBe(0);expect(result.current.feedback).toBeNull();
    expect(result.current.submitting).toBe(true);
    act(()=>result.current.handleAnswer('i','attempt-a-1'));
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async()=>{slow.resolve(response({...next(1),isCorrect:true,correctOption:'a'}));});
    expect(result.current.currentQuestion?.id).toBe('attempt-a-2');
    expect(result.current.correctCount).toBe(1);expect(result.current.submitting).toBe(false);
  });
  it('advances immediately while the server is slow and batches pending answers without resurrecting old questions',async()=>{
    const slow=deferred<Response>();
    const fetch=vi.fn().mockResolvedValueOnce(response(start())).mockReturnValueOnce(slow.promise).mockResolvedValueOnce(response(next(2)));
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));
    await kickoff();
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    expect(result.current.currentQuestion?.id).toBe('attempt-a-2');
    expect(result.current.correctCount).toBe(1);
    expect(result.current.submitting).toBe(false);
    act(()=>result.current.handleAnswer('a','attempt-a-2'));
    expect(result.current.currentQuestion?.id).toBe('attempt-a-3');
    expect(fetch).toHaveBeenCalledTimes(2);
    // A queued double-click from the previous DOM cannot answer the new question.
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    expect(result.current.correctCount).toBe(2);
    await act(async()=>{slow.resolve(response(next(1)));});
    expect(result.current.currentQuestion?.id).toBe('attempt-a-3');
    expect(result.current.correctCount).toBe(2);
    const sent=fetch.mock.calls.slice(1).map(([,init])=>JSON.parse(init.body).answers);
    expect(sent).toEqual([[{questionId:'attempt-a-1',selectedOption:'a'}],[{questionId:'attempt-a-2',selectedOption:'a'}]]);
  });

  it('clears the previous attempt immediately on retry and ignores its late result even if abort is ignored',async()=>{
    const oldAnswer=deferred<Response>(),restart=deferred<Response>();
    const fetch=vi.fn().mockResolvedValueOnce(response(start())).mockReturnValueOnce(oldAnswer.promise).mockReturnValueOnce(restart.promise);
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));
    await kickoff();
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    let restarting!:Promise<void>;
    act(()=>{restarting=result.current.startChallenge();});
    expect(result.current.loading).toBe(true);
    expect(result.current.attemptId).toBeNull();
    expect(result.current.deadline).toBeNull();
    expect(result.current.timeLimitMs).toBeNull();
    act(()=>result.current.expire());
    expect(fetch).toHaveBeenCalledTimes(3);
    await act(async()=>{restart.resolve(response(start('attempt-b')));await restarting;});
    act(()=>result.current.expire());
    expect(fetch).toHaveBeenCalledTimes(3);
    await act(async()=>{oldAnswer.resolve(response({isFinished:true,correctCount:99,incorrectCount:1}));});
    expect(result.current.attemptId).toBe('attempt-b');
    expect(result.current.currentQuestion?.id).toBe('attempt-b-1');
    expect(result.current.finishedResult).toBeNull();
    expect(result.current.correctCount).toBe(0);
    expect(result.current.error).toBeNull();
    expect((fetch.mock.calls[1][1].signal as AbortSignal).aborted).toBe(true);
  });

  it('finishes expiry that happens during an in-flight answer instead of getting stuck at zero',async()=>{
    const slow=deferred<Response>();
    const fetch=vi.fn().mockResolvedValueOnce(response(start())).mockReturnValueOnce(slow.promise).mockResolvedValueOnce(response({isFinished:true,timedOut:true,correctCount:1,incorrectCount:0,duration_ms:60000,personalBest:null,rankPosition:null}));
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));
    await kickoff();
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    vi.setSystemTime(Date.now()+60001);
    act(()=>result.current.expire());
    expect(result.current.submitting).toBe(true);
    await act(async()=>{slow.resolve(response(next(1)));});
    expect(JSON.parse(fetch.mock.calls[2][1].body).answers).toEqual([]);
    expect(result.current.finishedResult?.timedOut).toBe(true);
    expect(result.current.finishedResult?.correctCount).toBe(1);
  });

  it('disables a wrong answer immediately and preserves the first-error ending rule',async()=>{
    const slow=deferred<Response>();
    const fetch=vi.fn().mockResolvedValueOnce(response(start())).mockReturnValueOnce(slow.promise);
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));
    await kickoff();
    act(()=>result.current.handleAnswer('i','attempt-a-1'));
    expect(result.current.feedback?.isCorrect).toBe(false);
    expect(result.current.submitting).toBe(true);
    act(()=>result.current.handleAnswer('a','attempt-a-1'));
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async()=>{slow.resolve(response({isFinished:true,correctCount:0,incorrectCount:1,duration_ms:1000,personalBest:null,rankPosition:null}));});
    expect(result.current.finishedResult?.incorrectCount).toBe(1);
  });

  it('aborts pending start and answer requests on unmount',async()=>{
    const pending=deferred<Response>();const fetch=vi.fn().mockReturnValue(pending.promise);vi.stubGlobal('fetch',fetch);
    const {unmount}=renderHook(()=>useChallengeRun('timed'));await kickoff();
    unmount();expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async()=>{pending.resolve(response(start()));});
  });

  it('respects custom error limits instead of freezing a timed game that allows another mistake',async()=>{
    const fetch=vi.fn().mockResolvedValueOnce(response({...start(),maxErrors:3}))
      .mockResolvedValueOnce(response({...next(1),correctCount:0,incorrectCount:1}));
    vi.stubGlobal('fetch',fetch);
    const {result}=renderHook(()=>useChallengeRun('timed'));
    await kickoff();
    await act(async()=>{result.current.handleAnswer('i','attempt-a-1');});
    expect(result.current.finishedResult).toBeNull();expect(result.current.submitting).toBe(false);
    expect(result.current.currentQuestion?.id).toBe('attempt-a-2');expect(result.current.incorrectCount).toBe(1);
    expect(result.current.feedback).toBeNull();
  });
});
