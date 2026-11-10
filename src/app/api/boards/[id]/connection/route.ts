import {cookies} from 'next/headers';
import {getCurrentUser} from '@/lib/auth/get-user';
import {readSessionToken,SESSION_COOKIE_NAME} from '@/lib/auth/session';
import {boardConnection} from '@/lib/boards/realtime-auth';
import {assertSameOrigin,RequestError,requestErrorResponse} from '@/lib/http/request';

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    assertSameOrigin(request);
    const user=await getCurrentUser();if(!user)throw new RequestError('Não autorizado.',401);
    const claims=readSessionToken((await cookies()).get(SESSION_COOKIE_NAME)?.value);if(!claims)throw new RequestError('Não autorizado.',401);
    const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))throw new RequestError('Quadro inválido.');
    return Response.json(await boardConnection({id:user.id,name:user.display_name,avatar:user.avatar_url},claims.sid,id),{headers:{'Cache-Control':'no-store'}});
  }catch(error){return requestErrorResponse(error,'Não foi possível conectar ao quadro.');}
}
