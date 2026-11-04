import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { saveProfileMedia } from '@/lib/profile/media';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try {
    if (Number(request.headers.get('content-length')) > 2.1 * 1024 * 1024) return NextResponse.json({ error: 'A imagem é muito grande.' }, { status: 413 });
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Escolha uma imagem.' }, { status: 400 });
    return NextResponse.json({ success: true, bannerUrl: await saveProfileMedia(user.id, file, 'banner') });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Erro ao salvar o banner.' }, { status: 400 }); }
}
