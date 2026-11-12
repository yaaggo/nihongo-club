import {observeRoute} from '@/lib/observability';
import { getCurrentUser } from '@/lib/auth/get-user';
import { gradeFlashcardReview } from '@/lib/flashcards/service';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';
async function handlePOST(request:Request){
  try{
    const user=await getCurrentUser();if(!user)throw new RequestError('Não autorizado.',401);
    const body=await readJson(request,8192);
    if(typeof body.reviewId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.reviewId)||typeof body.wordId!=='string'||body.wordId.length>100||!['jp-pt','pt-ro'].includes(String(body.direction))||typeof body.value!=='string'||body.value.length>512)throw new RequestError('Informe uma resposta válida.');
    const roundId = body.roundId;
    if (roundId !== undefined && (typeof roundId !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(roundId))) {
      throw new RequestError('Rodada inválida.');
    }
    const stat=await gradeFlashcardReview(user.id,{reviewId:body.reviewId,wordId:body.wordId,direction:body.direction as 'jp-pt'|'pt-ro',value:body.value,roundId});
    if(!stat)throw new RequestError('Palavra não encontrada.',404);
    return Response.json({success:true,stat},{headers:{'Cache-Control':'no-store'}});
  }catch(error){return requestErrorResponse(error,'Não foi possível registrar a resposta.');}
}

export const POST=observeRoute('flashcard.review',handlePOST);
