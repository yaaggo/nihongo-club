'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isClientAnswerCorrect, revealsTypedAnswer, sealAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import type { ClientQuestion } from '@/lib/exercises/generator';

export interface ChallengeFinishedResult {
  timedOut?: boolean;
  correctCount: number;
  incorrectCount: number;
  duration_ms: number;
  personalBest: { correct_answers: number; duration_ms: number } | null;
  /** Melhor resultado anterior a esta partida e se esta o superou (Modo Tempo). */
  previousBest?: { correct_answers: number; duration_ms: number } | null;
  isNewRecord?: boolean;
  rankPosition: number | null;
}
interface RunState {
  loading: boolean; error: string | null; attemptId: string | null;
  currentQuestion: ClientQuestion | null; correctCount: number; incorrectCount: number;
  maxErrors: number; timeLimitMs: number | null; deadline: number | null;
  feedback: { selected: string; isCorrect: boolean } | null;
  finishedResult: ChallengeFinishedResult | null; submitting: boolean;
  serverGraded?: boolean;
}
type Answer = { questionId: string; selectedOption: string };
interface LiveRun {
  generation: number; controller: AbortController; attemptId: string;
  timed: boolean; questions: ClientQuestion[]; pending: Answer[]; answered: Set<string>;
  deadline: number | null;
  flushing: boolean; serialPending: boolean; stopped: boolean; expired: boolean;
  correct: number; incorrect: number;
  serverGraded?: boolean;
  blockedQuestionId?: string;
  /** Erro de digitação: a resposta certa fica na tela até este instante antes de seguir. */
  holdUntil?: number;
}
const initialState = (): RunState => ({ loading:true,error:null,attemptId:null,currentQuestion:null,correctCount:0,incorrectCount:0,maxErrors:3,timeLimitMs:null,deadline:null,feedback:null,finishedResult:null,submitting:false });

/** Each restart owns its requests and timers; stale responses can never update a new run. */
export function useChallengeRun(challengeId: string) {
  const [state,setState] = useState<RunState>(initialState);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const liveRef = useRef<LiveRun | null>(null);
  const isCurrent = useCallback((live: LiveRun) => liveRef.current === live && generation.current === live.generation && !live.controller.signal.aborted, []);

  const flush = useCallback(async (live: LiveRun) => {
    if (live.flushing || !isCurrent(live)) return;
    live.flushing = true;
    try {
      while (isCurrent(live) && (live.pending.length || live.expired)) {
        const batch = live.pending.splice(0,32);
        const wasExpiry = live.expired;
        live.expired = false;
        const res = await fetch(`/api/challenges/${challengeId}/answer`, {
          method:'POST',headers:{'Content-Type':'application/json'},signal:live.controller.signal,
          body:JSON.stringify(live.timed ? {attemptId:live.attemptId,answers:batch} : {attemptId:live.attemptId,...batch[0]}),
        });
        const data = await res.json();
        if (!isCurrent(live)) return;
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar resposta.');
        // Ranked rounds reveal feedback only after the server has committed the answer.
        const answeredQuestion = live.questions[0];
        if (live.serverGraded && batch.length && answeredQuestion) {
          const wrongTyped = data.isCorrect === false && answeredQuestion.format === 'typed' && typeof data.correctOption === 'string';
          setState(current => ({...current, feedback: {selected:batch[0].selectedOption,isCorrect:data.isCorrect === true},
            currentQuestion: wrongTyped ? {...answeredQuestion,revealSealed:sealAnswer(data.correctOption)} : answeredQuestion}));
          if (wrongTyped) live.holdUntil = Date.now()+TYPED_REVEAL_MS;
        }
        const hold = (live.holdUntil ?? 0) - Date.now();
        live.holdUntil = undefined;
        if (hold > 0) { await new Promise((resolve) => setTimeout(resolve, hold)); if (!isCurrent(live)) return; }
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar resposta.');
        if (data.isFinished) {
          live.stopped = true; live.pending = []; live.expired = false;
          setState(current=>({...current,submitting:false,feedback:null,finishedResult:{correctCount:data.correctCount,incorrectCount:data.incorrectCount,duration_ms:data.duration_ms,personalBest:data.personalBest,previousBest:data.previousBest ?? null,isNewRecord:data.isNewRecord === true,rankPosition:data.rankPosition,timedOut:data.timedOut},correctCount:data.correctCount,incorrectCount:data.incorrectCount}));
          return;
        }
        const frontier: ClientQuestion[] = [data.nextQuestion,...(data.upcomingQuestions ?? [])].filter(Boolean);
        // Answers made during this request may already have consumed some prefetched questions.
        live.questions = frontier.filter(question=>!live.answered.has(question.id));
        live.serialPending = false;
        live.correct = Math.max(live.correct,data.correctCount);
        live.incorrect = Math.max(live.incorrect,data.incorrectCount);
        // A custom timed challenge may allow more than one error. Resume only
        // after the server has acknowledged the specific answer that blocked it.
        const handledWrongAnswer = batch.some(answer=>answer.questionId===live.blockedQuestionId);
        if (handledWrongAnswer) live.blockedQuestionId = undefined;
        if (wasExpiry || (handledWrongAnswer && !live.expired)) live.stopped = false;
        if (wasExpiry && data.remainingTimeMs != null) live.deadline = Date.now()+data.remainingTimeMs;
        setState(current=>({...current,currentQuestion:live.questions[0] ?? current.currentQuestion,
          correctCount:live.correct,incorrectCount:live.incorrect,feedback:live.stopped ? current.feedback : null,
          submitting:live.stopped || !live.questions.length,
          deadline:live.deadline}));
      }
    } catch (error) {
      if (!isCurrent(live)) return;
      live.stopped = true;
      setState(current=>({...current,error:error instanceof Error ? error.message : 'Erro de conexão.',submitting:false,feedback:null}));
    } finally {
      live.flushing = false;
    }
  },[challengeId,isCurrent]);

  const startChallenge = useCallback(async () => {
    const version = ++generation.current;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    liveRef.current = null;
    setState(initialState());
    try {
      const res = await fetch(`/api/challenges/${challengeId}/start`,{method:'POST',signal:request.signal});
      const data = await res.json();
      if (version !== generation.current || request.signal.aborted) return;
      if (!res.ok) throw new Error(data.error || 'Erro ao iniciar o desafio.');
      const questions = [data.firstQuestion,...(data.upcomingQuestions ?? [])];
      const remaining = data.remainingTimeMs ?? data.timeLimitMs;
      const deadline = data.timeLimitMs ? Date.now()+remaining : null;
      liveRef.current = {generation:version,controller:request,attemptId:data.attemptId,timed:!!data.timeLimitMs,deadline,questions,pending:[],answered:new Set(),flushing:false,serialPending:false,stopped:false,expired:false,correct:0,incorrect:0,serverGraded:data.serverGraded===true};
      setState({...initialState(),loading:false,attemptId:data.attemptId,currentQuestion:data.firstQuestion,maxErrors:data.maxErrors ?? 3,timeLimitMs:data.timeLimitMs ?? null,deadline,serverGraded:data.serverGraded===true});
    } catch (error) {
      if (version !== generation.current || request.signal.aborted) return;
      setState(current=>({...current,loading:false,error:error instanceof Error ? error.message : 'Falha de conexão com o servidor.'}));
    }
  },[challengeId]);

  const dispose = useCallback(()=>{
    generation.current++;
    controller.current?.abort();
    liveRef.current=null;
  },[]);

  useEffect(()=>{
    const kickoff = setTimeout(()=>void startChallenge(),0);
    return ()=>{clearTimeout(kickoff);dispose();};
  },[startChallenge,dispose]);

  const handleAnswer = useCallback((value: string, questionId?: string) => {
    const live = liveRef.current;
    if (!live || !isCurrent(live) || live.stopped || live.serialPending) return;
    const question = live.questions[0];
    if (!question || (questionId && question.id !== questionId)) return;
    const correct = live.serverGraded ? undefined : isClientAnswerCorrect(question.format,value,question.acceptedHashes,question.connections);
    live.pending.push({questionId:question.id,selectedOption:value});
    live.answered.add(question.id);
    if (live.timed && correct === true) {
      live.questions.shift();live.correct++;
      setState(current=>({...current,currentQuestion:live.questions[0] ?? question,correctCount:live.correct,submitting:!live.questions.length,feedback:null}));
    } else {
      live.serialPending = true;
      if (correct === false && revealsTypedAnswer(question)) live.holdUntil = Date.now()+TYPED_REVEAL_MS;
      if (live.timed && correct === false) {live.stopped=true;live.incorrect++;live.blockedQuestionId=question.id;}
      setState(current=>({...current,submitting:true,incorrectCount:live.incorrect,feedback:correct === undefined ? null : {selected:value,isCorrect:correct}}));
    }
    void flush(live);
  },[flush,isCurrent]);

  const expire = useCallback(()=>{
    const live=liveRef.current;
    if (!live || !isCurrent(live) || !live.timed || live.stopped) return;
    // An old header callback must not expire the fresh deadline of a restarted run.
    if (live.deadline !== null && Date.now() < live.deadline) return;
    // A pending answer must not swallow expiry: flush sends it after the in-flight batch.
    live.expired=true;live.stopped=true;
    setState(current=>({...current,submitting:true}));
    void flush(live);
  },[flush,isCurrent]);

  return {...state,startChallenge,handleAnswer,expire};
}
