import {getCurrentUser} from '@/lib/auth/get-user';
import {BoardContentError,listBoardRevisions,restoreBoardRevision} from '@/lib/boards/service';
import {readJson,RequestError,requestErrorResponse} from '@/lib/http/request';
const fail=(error:unknown)=>error instanceof BoardContentError?Response.json({error:error.reason==='conflict'?'O quadro mudou desde que o histórico foi aberto. Abra o histórico novamente.':'Não foi possível acessar esta versão.'},{status:error.reason==='forbidden'?403:error.reason==='conflict'?409:404}):requestErrorResponse(error,'Não foi possível acessar o histórico.');
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  try{const user=await getCurrentUser();if(!user)throw new RequestError('Não autorizado.',401);return Response.json(await listBoardRevisions((await params).id,user.id),{headers:{'Cache-Control':'no-store'}});}catch(error){return fail(error);}
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const user=await getCurrentUser();if(!user)throw new RequestError('Não autorizado.',401);
    const {revisionId,expectedVersion}=await readJson(request,2048);
    if(typeof revisionId!=='string'||!/^[a-f0-9-]{36}$/i.test(revisionId)||!Number.isSafeInteger(expectedVersion)||Number(expectedVersion)<0)throw new RequestError('Versão inválida.');
    return Response.json(await restoreBoardRevision((await params).id,user.id,revisionId,Number(expectedVersion)),{headers:{'Cache-Control':'no-store'}});
  }catch(error){return fail(error);}
}
