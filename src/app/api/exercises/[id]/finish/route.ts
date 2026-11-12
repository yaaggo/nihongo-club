import {observeRoute} from '@/lib/observability';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getExerciseLeaderboardBestTime } from '@/lib/db';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { activeExercises } from '@/lib/exercises/active-sessions';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { attachExercisePresentation, commitExerciseReceipt, readExerciseReceipt, type ExerciseReceipt } from '@/lib/exercises/finish';
import { captureCompletion, buildCompletion } from '@/lib/journey/completion-service';
import { FINAL_PASS_PERCENT, finalMinCorrect, passesFinal } from '@/lib/journey/pass';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';

async function handlePOST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const {attemptId,answers}=await readJson(request,512_000);
    const submittedAt=new Date().toISOString();
    const user=await getCurrentUser();
    if(!user) throw new RequestError('Não autorizado.',401);
    const {id:exerciseId}=await params;
    if(typeof attemptId!=='string'||!Array.isArray(answers)||answers.length>100||answers.some(a=>!a||typeof a.questionId!=='string'||a.questionId.length>100||typeof a.selectedOption!=='string'||a.selectedOption.length>4096)||new Set(answers.map(a=>a.questionId)).size!==answers.length) throw new RequestError('Dados da tentativa inválidos.');
    const saved=await readExerciseReceipt(attemptId,user.id,exerciseId);
    if(saved) {
      if(saved.passed && saved.leaderboardBestMs === undefined) {
        saved.leaderboardBestMs = await getExerciseLeaderboardBestTime(exerciseId).catch(() => undefined);
      }
      return NextResponse.json(saved,{headers:{'Cache-Control':'no-store'}});
    }
    const session=await activeExercises.get(attemptId);
    if(!session||session.userId!==user.id||session.exerciseId!==exerciseId) throw new RequestError('Tentativa não encontrada ou expirada. Reabra a atividade.',400);
    if(session.competitive&&(session.submittedAnswers?.length??0)!==session.questions.length)throw new RequestError('Conclua as questões antes de enviar o resultado.',409);
    const submitted=new Map<string,string>((session.competitive?session.submittedAnswers!:answers).map(a=>[a.questionId,a.selectedOption]));
    const feedback=session.questions.map(q=>({questionId:q.id,prompt:q.prompt,selected:submitted.get(q.id)||'Não respondido',correct:q.correctAnswer,isCorrect:submitted.has(q.id)&&isAnswerCorrect(q.format,submitted.get(q.id)!,q.accepted)}));
    const correct=feedback.filter(q=>q.isCorrect).length,incorrect=feedback.length-correct;
    const content=await getContent(), exercise=content.EXERCISES.find(e=>e.id===exerciseId);
    if(!exercise) throw new RequestError('Exercício indisponível.',404);
    const config=await getPersistedJourneyConfig(exercise.module_id),step=config.steps.find(s=>s.exerciseId===exerciseId);
    const qualifiesForLeaderboard=incorrect===0;
    const passed=step?.key==='summit'?passesFinal(correct,session.questions.length):qualifiesForLeaderboard&&correct>0;
    const before=await captureCompletion(user.id,exercise.module_id);
    const result:Omit<ExerciseReceipt,'attempt'>={success:true,qualifiesForLeaderboard,passed,
      finalRequirement:step?.key==='summit'?{percent:FINAL_PASS_PERCENT,minCorrect:finalMinCorrect(session.questions.length)}:null,
      stepCompleted:!!step&&passed,completion:null,personalBest:null,isNewPersonalBest:false,rankPosition:null,feedback};
    const receipt=await commitExerciseReceipt({id:attemptId,userId:user.id,exerciseId,correct,incorrect,submittedAt,moduleId:exercise.module_id,step:passed&&step?step.key:null,result});
    try {
      [receipt.completion, receipt.leaderboardBestMs] = await Promise.all([
        buildCompletion(user.id,exercise.module_id,step?.key??'',before),
        passed ? getExerciseLeaderboardBestTime(exerciseId).catch(() => undefined) : undefined,
      ]);
      await attachExercisePresentation(attemptId,user.id,receipt);
    } catch { /* The immutable official result is already recoverable after a network failure. */ }
    return NextResponse.json(receipt,{headers:{'Cache-Control':'no-store'}});
  } catch(error) { return requestErrorResponse(error,'Não foi possível concluir agora. Reenvie o resultado para recuperar sua tentativa.'); }
}

export const POST=observeRoute('exercise.finish',handlePOST);
