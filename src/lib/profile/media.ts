import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { supabase } from '@/lib/db/client';
import { updateProfile } from '@/lib/db';

export type ProfileMediaKind = 'avatar' | 'banner';
export async function saveProfileMedia(userId: string, file: File, kind: ProfileMediaKind, persist = true) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size < 1 || file.size > 2 * 1024 * 1024) throw new Error('Envie uma imagem PNG, JPG ou WebP de até 2 MB.');
  const source = Buffer.from(await file.arrayBuffer());
  let encoded: Buffer;
  try {
    const image = sharp(source, { limitInputPixels: 40_000_000, animated: false }).rotate();
    const metadata = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(metadata.format ?? '')) throw new Error();
    encoded = await image.resize(kind === 'banner' ? 1600 : 512, kind === 'banner' ? 320 : 512, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer();
    if (encoded.length > 512 * 1024) encoded = await image.resize(kind === 'banner' ? 1200 : 400, kind === 'banner' ? 240 : 400, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
    if (encoded.length > 512 * 1024) throw new Error();
  } catch { throw new Error('Não foi possível processar esta imagem. Escolha outro arquivo.'); }
  let url: string;
  if (supabase) {
    const key = `${userId}/${kind}/${randomUUID()}.webp`;
    const { error } = await supabase.storage.from('profile-media').upload(key, encoded, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
    if (error) throw new Error('Não foi possível enviar a imagem. Tente novamente.');
    url = supabase.storage.from('profile-media').getPublicUrl(key).data.publicUrl;
  } else url = `data:image/webp;base64,${encoded.toString('base64')}`;
  if (persist) {
    const profile = await updateProfile(userId, kind === 'banner' ? { banner_url: url } : { avatar_url: url });
    if (!profile) throw new Error('Não foi possível salvar seu perfil.');
  }
  return url;
}
