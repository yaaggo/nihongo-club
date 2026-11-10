import { supabase } from '@/lib/db/client';
import { updateChallengeAttempt } from '@/lib/db';
import { GeneratedQuestion } from './generator';
import {isAnswerCorrect} from './answers';
import {RequestError} from '@/lib/http/request';

interface ActiveExerciseSession {
  attemptId: string;
  userId: string;
  exerciseId: string;
  startedAt: number;
  questions: GeneratedQuestion[];
  competitive?:boolean;
  lastAnswerAt?:string;
  submittedAnswers?:{questionId:string;selectedOption:string;isCorrect:boolean;correctAnswer:string}[];
}

interface ActiveChallengeSession {
  attemptId: string;
  userId: string;
  challengeId: string;
  moduleId?: string;
  startedAt: number;
  currentQuestion: GeneratedQuestion;
  upcomingQuestions?: GeneratedQuestion[];
  correctAnswers: number;
  incorrectAnswers: number;
  lastCharacterId?: string;
}

const TTL_MS = 2 * 60 * 60 * 1000;
function sessionStore<T extends ActiveExerciseSession | ActiveChallengeSession>(kind: 'exercise' | 'challenge') {
  const local = new Map<string, T>();
  return {
    async get(id: string): Promise<T | undefined> {
      if (!supabase) {
        const value = local.get(id);
        if (value && Date.now() - value.startedAt < TTL_MS) return structuredClone(value);
        local.delete(id);
        return undefined;
      }
      const { data, error } = await supabase.from('active_attempt_sessions').select('payload')
        .eq('attempt_id', id).eq('kind', kind).gt('expires_at', new Date().toISOString()).maybeSingle();
      if (error) throw new Error(error.message);
      return data?.payload as T | undefined;
    },
    async set(id: string, value: T): Promise<void> {
      if (!supabase) {
        for (const [key, session] of local) if (Date.now() - session.startedAt >= TTL_MS) local.delete(key);
        local.set(id, structuredClone(value));
        return;
      }
      const { error } = await supabase.from('active_attempt_sessions').insert({ attempt_id: id, kind, user_id: value.userId,
        payload: value, expires_at: new Date(value.startedAt + TTL_MS).toISOString() });
      if (error) throw new Error(error.message);
    },
    async delete(id: string): Promise<void> {
      if (!supabase) { local.delete(id); return; }
      const { error } = await supabase.from('active_attempt_sessions').delete().eq('attempt_id', id).eq('kind', kind);
      if (error) throw new Error(error.message);
    },
    async answerExercise(id:string,userId:string,exerciseId:string,questionId:string,value:string){
      const session=await this.get(id) as ActiveExerciseSession|undefined;
      if(!session||session.userId!==userId||session.exerciseId!==exerciseId||!session.competitive)throw new RequestError('Tentativa indisponível.',404);
      const q=session.questions.find(question=>question.id===questionId);if(!q)throw new RequestError('Questão inválida.');
      const correct=isAnswerCorrect(q.format,value,q.accepted);
      if(supabase){
        const {data,error}=await supabase.rpc('commit_exercise_answer',{p_attempt_id:id,p_user_id:userId,p_question_id:questionId,p_value:value,p_correct:correct});
        if(error)throw new RequestError('Responda à questão atual. Se a conexão falhou, reenvie a mesma resposta.',409);
        return data as {isCorrect:boolean;correctAnswer:string};
      }
      const current=local.get(id) as ActiveExerciseSession|undefined;if(!current)throw new RequestError('Tentativa indisponível.',404);
      const answers=current.submittedAnswers??=[];
      const old=answers.find(answer=>answer.questionId===questionId);
      if(old){if(old.selectedOption!==value)throw new RequestError('Esta questão já foi respondida.',409);return {isCorrect:old.isCorrect,correctAnswer:old.correctAnswer};}
      if(current.questions[answers.length]?.id!==questionId)throw new RequestError('Responda à questão atual.',409);
      answers.push({questionId,selectedOption:value,isCorrect:correct,correctAnswer:q.correctAnswer});
      current.submittedAnswers=answers;
      current.lastAnswerAt=new Date().toISOString();
      return{isCorrect:correct,correctAnswer:q.correctAnswer};
    },
    async commitChallenge(value: ActiveChallengeSession, previousQuestionId: string, finished: boolean) {
      if (supabase) {
        const { data, error } = await supabase.rpc('commit_challenge_answer', { p_attempt_id: value.attemptId,
          p_user_id: value.userId, p_question_id: previousQuestionId, p_payload: value, p_finished: finished });
        if (error) throw new Error(error.message);
        return data;
      }
      const current = local.get(value.attemptId) as ActiveChallengeSession | undefined;
      if (!current || current.currentQuestion.id !== previousQuestionId) return null;
      if (finished) local.delete(value.attemptId); else local.set(value.attemptId, structuredClone(value) as T);
      return updateChallengeAttempt(value.attemptId, value.userId, value.correctAnswers, value.incorrectAnswers, finished);
    },
  };
}
export const activeExercises = sessionStore<ActiveExerciseSession>('exercise');
export const activeChallenges = sessionStore<ActiveChallengeSession>('challenge');
