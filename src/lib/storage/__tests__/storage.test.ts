import { describe, it, expect } from 'vitest';
import { validateAvatarFile, ALLOWED_MIME_TYPES, MAX_FILE_SIZE, uploadAvatar } from '../index';

describe('Storage & Avatar Upload', () => {
  it('validates allowed MIME types and size', () => {
    expect(validateAvatarFile({ type: 'image/png', size: 1024 * 500 }).valid).toBe(true);
    expect(validateAvatarFile({ type: 'image/jpeg', size: 1024 * 1024 }).valid).toBe(true);
    expect(validateAvatarFile({ type: 'image/webp', size: 1024 * 1500 }).valid).toBe(true);

    // Invalid format
    const invalidFormat = validateAvatarFile({ type: 'image/gif', size: 1024 });
    expect(invalidFormat.valid).toBe(false);
    expect(invalidFormat.error).toContain('Formato inválido');

    // Exceeds 2MB
    const tooLarge = validateAvatarFile({ type: 'image/png', size: MAX_FILE_SIZE + 1 });
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.error).toContain('2MB');
  });

  it('uploads avatar in local fallback mode and returns data uri', async () => {
    const dummyBuffer = Buffer.from('fake-image-bytes');
    const url = await uploadAvatar('usr_1', dummyBuffer, 'image/png', 'avatar.png');
    expect(url).toContain('data:image/png;base64,');
  });
});
