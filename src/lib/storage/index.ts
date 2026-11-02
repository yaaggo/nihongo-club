import { supabase } from '@/lib/db';

export const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const BUCKET_NAME = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'avatars';

export function validateAvatarFile(file: { type: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Formato inválido. Apenas PNG, JPEG e WebP são permitidos.',
    };
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: 'Tamanho excede o limite máximo de 2MB.',
    };
  }

  return { valid: true };
}

export async function uploadAvatar(
  userId: string,
  buffer: Buffer,
  mimeType: string,
  originalName: string
): Promise<string> {
  const ext = originalName.split('.').pop()?.toLowerCase() || 'png';
  const filePath = `${userId}/${Date.now()}.${ext}`;

  if (supabase) {
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, buffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (error) {
      throw new Error(`Erro no upload para Supabase Storage: ${error.message}`);
    }

    const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
    return data.publicUrl;
  }

  // Local fallback: generate base64 data URI so avatars display immediately without external storage
  const base64 = buffer.toString('base64');
  return `data:${mimeType};base64,${base64}`;
}
