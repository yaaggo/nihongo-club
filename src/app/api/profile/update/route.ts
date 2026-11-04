import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { updateProfile } from '@/lib/db';
import { saveProfileMedia } from '@/lib/profile/media';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try {
    if (Number(request.headers.get('content-length')) > 4 * 1024 * 1024) return NextResponse.json({ error: 'As imagens são muito grandes.' }, { status: 413 });
    const multipart = request.headers.get('content-type')?.includes('multipart/form-data');
    const form = multipart ? await request.formData() : null;
    const body = form ? { displayName: form.get('displayName'), bio: form.get('bio') } : await request.json();
    if (typeof body.displayName !== 'string' || body.displayName.trim().length < 2 || body.displayName.trim().length > 50) return NextResponse.json({ error: 'Use um nome entre 2 e 50 caracteres.' }, { status: 400 });
    if (body.bio !== undefined && (typeof body.bio !== 'string' || body.bio.length > 240)) return NextResponse.json({ error: 'A bio deve ter até 240 caracteres.' }, { status: 400 });
    const avatar = form?.get('avatar'), banner = form?.get('banner');
    for (const file of [avatar, banner]) if (file && (!(file instanceof File) || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024)) return NextResponse.json({ error: 'Imagem inválida ou maior que 2 MB.' }, { status: 400 });
    const [avatarUrl, bannerUrl] = await Promise.all([
      avatar instanceof File ? saveProfileMedia(user.id, avatar, 'avatar', false) : null,
      banner instanceof File ? saveProfileMedia(user.id, banner, 'banner', false) : null,
    ]);
    const profile = await updateProfile(user.id, { display_name: body.displayName.trim(), ...(typeof body.bio === 'string' ? { bio: body.bio.trim() } : {}),
      ...(avatarUrl ? { avatar_url: avatarUrl } : {}), ...(bannerUrl ? { banner_url: bannerUrl } : form?.get('resetBanner') === '1' ? { banner_url: null } : {}) });
    if (!profile) throw new Error('Perfil não encontrado.');
    return NextResponse.json({ success: true, profile });
  } catch { return NextResponse.json({ error: 'Não foi possível salvar o perfil. Confira as imagens e tente novamente.' }, { status: 500 }); }
}
