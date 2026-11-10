import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { saveProfileMedia } from '@/lib/profile/media';
import {readFormData,RequestError,requestErrorResponse} from '@/lib/http/request';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try {
    const file = (await readFormData(request,2_200_000)).get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Escolha uma imagem.' }, { status: 400 });
    return NextResponse.json({ success: true, bannerUrl: await saveProfileMedia(user.id, file, 'banner') });
  } catch (error) { if(error instanceof RequestError)return requestErrorResponse(error,'Erro ao salvar o banner.');return NextResponse.json({ error: error instanceof Error ? error.message : 'Erro ao salvar o banner.' }, { status: 400 }); }
}
