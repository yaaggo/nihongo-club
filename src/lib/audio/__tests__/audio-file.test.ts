import { describe, it, expect, afterEach, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { sha256Hex, archiveAudioUrl } from '../audio-file';

describe('audio-file', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('matches the SHA-256 the server uses for archive names, for short and multi-block texts', () => {
    for (const text of ['', 'あ', 'おおい', 'きょうはいいてんきですね。', 'あ'.repeat(120), 'abc'.repeat(30)]) {
      expect(sha256Hex(text)).toBe(createHash('sha256').update(text).digest('hex'));
    }
  });

  it('builds the archive URL from the normalized text, and nothing without an https archive or Japanese text', () => {
    expect(archiveAudioUrl('あ')).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', 'https://cdn.example.com/ja/');
    expect(archiveAudioUrl(' おおい ')).toBe(`https://cdn.example.com/ja/tsumugi/${createHash('sha256').update('おおい').digest('hex')}.mp3`);
    expect(archiveAudioUrl('おおい', 'masculina')).toBe(`https://cdn.example.com/ja/ryusei/${createHash('sha256').update('おおい').digest('hex')}.mp3`);
    expect(archiveAudioUrl('おおい', 'desconhecida')).toContain('/tsumugi/');
    expect(archiveAudioUrl('hello')).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', 'http://insecure.example.com');
    expect(archiveAudioUrl('あ')).toBeNull();
  });
});
