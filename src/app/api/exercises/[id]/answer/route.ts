import {observeRoute} from '@/lib/observability';
import {getCurrentUser} from '@/lib/auth/get-user';
import {activeExercises} from '@/lib/exercises/active-sessions';
import {readJson,RequestError,requestErrorResponse} from '@/lib/http/request';
async function handlePOST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const user=await getCurrentUser();if(!user)throw new RequestError('Não autorizado.',401);
    const {attemptId,questionId,selectedOption}=await readJson(request,8192);
    if(typeof attemptId!=='string'||attemptId.length>80||typeof questionId!=='string'||questionId.length>100||typeof selectedOption!=='string'||selectedOption.length>4096)throw new RequestError('Resposta inválida.');
    return Response.json(await activeExercises.answerExercise(attemptId,user.id,(await params).id,questionId,selectedOption),{headers:{'Cache-Control':'no-store'}});
  }catch(error){return requestErrorResponse(error,'Não foi possível confirmar a resposta. Reenvie para recuperar a correção.');}
}

export const POST=observeRoute('exercise.answer',handlePOST);
