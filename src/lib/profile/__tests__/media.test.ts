// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/db/client', () => ({ supabase: null }));
import { createUser, getProfileById } from '@/lib/db';
import { saveProfileMedia } from '../media';
describe('Profile media processing', () => {
  it('decodes, resizes and stores real lightweight WebP banners and avatars', async () => {
    const user=await createUser('media_student','test-hash','Media Student');
    const pixels=await sharp({create:{width:3000,height:1000,channels:3,background:'#b83c45'}}).png().toBuffer();
    const file=new File([new Uint8Array(pixels)],'large.png',{type:'image/png'});
    const banner=await saveProfileMedia(user.id,file,'banner');
    const decoded=Buffer.from(banner.split(',')[1],'base64');
    expect((await sharp(decoded).metadata())).toMatchObject({format:'webp',width:1600,height:320});
    expect(decoded.length).toBeLessThan(512*1024);
    expect((await getProfileById(user.id))?.banner_url).toBe(banner);
    const avatar=await saveProfileMedia(user.id,file,'avatar');
    expect(await sharp(Buffer.from(avatar.split(',')[1],'base64')).metadata()).toMatchObject({format:'webp',width:512,height:512});
  });
  it('rejects forged MIME types and unsafe image payloads', async () => {
    await expect(saveProfileMedia('user',new File(['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="red"/></svg>'],'fake.png',{type:'image/png'}),'banner')).rejects.toThrow('processar');
    await expect(saveProfileMedia('user',new File(['gif'],'fake.gif',{type:'image/gif'}),'avatar')).rejects.toThrow('Envie');
  });
  it('preserves small images without upscaling after client compression', async () => {
    const pixels = await sharp({ create: { width: 500, height: 100, channels: 3, background: '#333333' } }).webp().toBuffer();
    const result = await saveProfileMedia('user', new File([new Uint8Array(pixels)], 'small.webp', { type: 'image/webp' }), 'banner', false);
    expect(await sharp(Buffer.from(result.split(',')[1], 'base64')).metadata()).toMatchObject({ width: 500, height: 100 });
  });
});
