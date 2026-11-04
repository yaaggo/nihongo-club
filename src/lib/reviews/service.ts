import { cache } from 'react';
import { supabase } from '@/lib/db/client';
import { getContent } from '@/lib/content/repository';
import { getGlobalRanking, type RankingEntry } from '@/lib/ranking/service';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, type GeneratedQuestion } from '@/lib/exercises/generator';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { reviewQuestionCount } from './config';

export interface ModuleReview {
  user_id: string; module_id: string; last_passed_at: string; due_at: string;
  interval_hours: number; successes: number; full_required: boolean; held_rp: number;
  final_rp: number; completion_rp: number; cycle: number;
}
export interface ReviewAttempt {
  id: string; user_id: string; module_id: string; mode: 'short' | 'full'; cycle: number;
  questions: GeneratedQuestion[]; started_at: string; expires_at: string;
  completed_at: string | null; correct_answers: number | null; passed: boolean | null; restored_rp: number;
}
export interface EloState {
  as_of: string;
  personal: RankingEntry | null; players: number; reviews: ModuleReview[];
  completed_module_ids: string[]; owned_records: number; review_successes: number;
}

export const getEloState = cache(async (userId: string): Promise<EloState> => {
  if (supabase) {
    const { data, error } = await supabase.rpc('get_elo_state', { p_user_id: userId });
    if (error) throw new Error(`Não foi possível carregar seu elo: ${error.message}`);
    return data as EloState;
  }
  const { localDb } = await import('@/lib/db');
  const { MODULES } = await getContent();
  const { getCompletedSteps } = await import('@/lib/journey/service');
  for (const moduleItem of MODULES.filter((m) => m.is_available)) {
    if ((await getCompletedSteps(userId,moduleItem.id)).has('summit')) {
      const { getPersistedJourneyConfig } = await import('@/lib/journey/config');
      const { steps } = await getPersistedJourneyConfig(moduleItem.id);
      const done = await getCompletedSteps(userId,moduleItem.id);
      if (!steps.length || !steps.every((s) => done.has(s.key))) continue;
      const exerciseId = steps.find((s) => s.key === 'summit')?.exerciseId;
      const latest = [...localDb.exerciseAttempts.values()].filter((a) => a.user_id===userId && a.exercise_id===exerciseId && a.is_completed && a.incorrect_answers===0).sort((a,b) => (b.completed_at??'').localeCompare(a.completed_at??''))[0];
      ensureLocalReview(userId,moduleItem.id,latest?.completed_at ?? new Date().toISOString());
    }
  }
  refreshLocalReviews();
  const ranking = await getGlobalRanking(userId);
  const reviews = [...local.reviews.values()].filter((r) => r.user_id===userId);
  return { as_of:new Date().toISOString(),personal: ranking.personal, players: ranking.total, reviews,
    completed_module_ids:reviews.map((r) => r.module_id),owned_records:0,review_successes:reviews.reduce((sum,r) => sum+r.successes,0) };
});

const globalReviews = globalThis as unknown as { __nihongoReviews?: { reviews: Map<string,ModuleReview>; attempts: Map<string,ReviewAttempt> } };
const local = globalReviews.__nihongoReviews ??= { reviews:new Map(),attempts:new Map() };
const key = (userId:string,moduleId:string) => `${userId}|${moduleId}`;
function ensureLocalReview(userId:string,moduleId:string,completedAt:string) {
  const id=key(userId,moduleId);
  if (!local.reviews.has(id)) local.reviews.set(id,{user_id:userId,module_id:moduleId,last_passed_at:completedAt,due_at:new Date(Date.parse(completedAt)+24*3600000).toISOString(),interval_hours:24,successes:0,full_required:false,held_rp:0,final_rp:35,completion_rp:20,cycle:1});
}
function refreshLocalReviews() {
  for (const r of local.reviews.values()) if (Date.parse(r.due_at)<=Date.now() && !r.held_rp) r.held_rp=r.final_rp;
}
export function localReviewHeld(userId:string) {
  refreshLocalReviews();
  return [...local.reviews.values()].filter((r) => r.user_id===userId).reduce((sum,r) => sum+r.held_rp,0);
}

export async function startReview(userId:string,moduleId:string):Promise<ReviewAttempt> {
  const state = await getEloState(userId);
  const review = state.reviews.find((r) => r.module_id===moduleId);
  if (!review || Date.parse(review.due_at)>Date.now()) throw new Error('Esta revisão ainda não está disponível.');
  const content = await getContent();
  const { getPersistedJourneyConfig } = await import('@/lib/journey/config');
  const { steps } = await getPersistedJourneyConfig(moduleId);
  const finalId = steps.find((s) => s.key==='summit')?.exerciseId;
  const exercise = content.EXERCISES.find((e) => e.id===finalId && e.is_available);
  const moduleItem = content.MODULES.find((m) => m.id===moduleId && m.is_available);
  if (!exercise || !moduleItem || !content.STAGES.some((s) => s.id===moduleItem.stage_id && s.is_available)) throw new Error('Desafio final indisponível.');
  const questions = generateExerciseQuestions(exercise.exercise_type,review.full_required ? exercise.question_count : reviewQuestionCount(exercise.question_count),
    getCumulativeCharacters(moduleId,content),getCumulativeWords(moduleId,content),{profile:review.full_required?'progressive':'balanced',currentModuleId:moduleId,modules:content.MODULES});
  if (supabase) {
    const { data,error } = await supabase.rpc('start_module_review',{p_user_id:userId,p_module_id:moduleId,p_questions:questions});
    if (error) throw new Error(error.message);
    return data as ReviewAttempt;
  }
  const previous = [...local.attempts.values()].find((a) => a.user_id===userId && a.module_id===moduleId && a.cycle===review.cycle && !a.completed_at && Date.parse(a.expires_at)>Date.now());
  if (previous) return structuredClone(previous);
  const attempt:ReviewAttempt = {id:crypto.randomUUID(),user_id:userId,module_id:moduleId,mode:review.full_required?'full':'short',cycle:review.cycle,questions,started_at:new Date().toISOString(),expires_at:new Date(Date.now()+7200000).toISOString(),completed_at:null,correct_answers:null,passed:null,restored_rp:0};
  local.attempts.set(attempt.id,attempt);
  return structuredClone(attempt);
}

export async function finishReview(userId:string,attemptId:string,answers:unknown) {
  let attempt:ReviewAttempt | undefined;
  if (supabase) {
    const { data,error }=await supabase.from('rp_review_attempts').select('*').eq('id',attemptId).eq('user_id',userId).maybeSingle();
    if (error) throw new Error(error.message);
    attempt=data as ReviewAttempt | undefined;
  } else attempt=local.attempts.get(attemptId);
  if (!attempt || attempt.user_id!==userId) throw new Error('Tentativa não encontrada.');
  if (!Array.isArray(answers) || answers.length!==attempt.questions.length || answers.length>100 || answers.some((a) => !a || typeof a.questionId!=='string' || typeof a.selectedOption!=='string' || a.selectedOption.length>1000) || new Set(answers.map((a) => a.questionId)).size!==answers.length) throw new Error('Envie todas as respostas, sem duplicações.');
  const submitted = new Map(answers.map((a) => [a.questionId,a.selectedOption as string]));
  if (attempt.questions.some((q) => !submitted.has(q.id))) throw new Error('Perguntas inválidas.');
  const correct = attempt.questions.filter((q) => isAnswerCorrect(q.format,submitted.get(q.id)!,q.accepted)).length;
  if (supabase) {
    const { data,error }=await supabase.rpc('finish_module_review',{p_user_id:userId,p_attempt_id:attemptId,p_correct:correct});
    if (error) throw new Error(error.message);
    return {...data,total:attempt.questions.length,questions:undefined};
  }
  if (attempt.completed_at) return {...attempt,total:attempt.questions.length,questions:undefined};
  const review=local.reviews.get(key(userId,attempt.module_id));
  if (!review || review.cycle!==attempt.cycle || Date.parse(attempt.expires_at)<=Date.now()) throw new Error('Esta tentativa expirou.');
  const passed=attempt.mode==='full'?correct===attempt.questions.length:correct*100>=attempt.questions.length*80;
  if (passed) {
    attempt.restored_rp=review.held_rp; review.held_rp=0; review.full_required=false; review.successes++;review.interval_hours+=12;
    review.last_passed_at=new Date().toISOString();review.due_at=new Date(Date.now()+review.interval_hours*3600000).toISOString();review.cycle++;
  } else if (attempt.mode==='short') {review.full_required=true;review.held_rp=review.final_rp+review.completion_rp;}
  attempt.correct_answers=correct;attempt.passed=passed;attempt.completed_at=new Date().toISOString();
  const { recordLocalReviewActivity } = await import('@/lib/profile/service');
  recordLocalReviewActivity(userId, attemptId, attempt.completed_at, correct, attempt.questions.length);
  return {...attempt,total:attempt.questions.length,questions:undefined};
}
