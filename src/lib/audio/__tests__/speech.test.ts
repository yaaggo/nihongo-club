import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isSpeechSupported, playJapaneseText, sanitizeToJapaneseKana } from '../speech';

describe('Web Speech API Audio Utility', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects if speech synthesis is supported', () => {
    expect(typeof isSpeechSupported()).toBe('boolean');
  });

  it('converts romaji like "au" to Japanese kana "あう" for authentic pronunciation', () => {
    expect(sanitizeToJapaneseKana('au')).toBe('あう');
    expect(sanitizeToJapaneseKana('ka')).toBe('か');
    expect(sanitizeToJapaneseKana('あ')).toBe('あ');
    expect(sanitizeToJapaneseKana('あう')).toBe('あう');
  });

  it('speaks ooi as a single word using the normal TTS settings', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => [] });
    expect(sanitizeToJapaneseKana('ooi')).toBe('おおい');
    expect(playJapaneseText('おおい')).toBe(true);
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0][0]).toMatchObject({ text: 'おおい', lang: 'ja-JP', rate: 0.85 });
  });

  it('returns false when speech synthesis is unavailable', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    expect(playJapaneseText('おおい')).toBe(false);
  });

  it('cancels pending speech and speaks Japanese text with ja-JP lang', () => {
    const cancelMock = vi.fn();
    const speakMock = vi.fn();
    const getVoicesMock = vi.fn().mockReturnValue([
      { lang: 'en-US', name: 'English Voice' },
      { lang: 'ja-JP', name: 'Kyoko Japanese' },
    ]);

    vi.stubGlobal('speechSynthesis', {
      cancel: cancelMock,
      speak: speakMock,
      getVoices: getVoicesMock,
    });

    const result = playJapaneseText('あ');

    expect(result).toBe(true);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);

    const utterance = speakMock.mock.calls[0][0];
    expect(utterance.text).toBe('あ');
    expect(utterance.lang).toBe('ja-JP');
    expect(utterance.voice?.name).toBe('Kyoko Japanese');
    expect(utterance.rate).toBeCloseTo(0.85);
  });

  it('prioritizes Microsoft Natural/Online voices in Edge', () => {
    const cancelMock = vi.fn();
    const speakMock = vi.fn();
    const getVoicesMock = vi.fn().mockReturnValue([
      { lang: 'pt-BR', name: 'Microsoft Maria Desktop - Portuguese(Brazil)' },
      { lang: 'ja-JP', name: 'Microsoft Haruka Desktop - Japanese' },
      { lang: 'ja-JP', name: 'Microsoft Nanami Online (Natural) - Japanese (Japan)' },
    ]);

    vi.stubGlobal('speechSynthesis', {
      cancel: cancelMock,
      speak: speakMock,
      getVoices: getVoicesMock,
    });

    playJapaneseText('au');

    const utterance = speakMock.mock.calls[0][0];
    expect(utterance.text).toBe('あう');
    expect(utterance.voice?.name).toBe('Microsoft Nanami Online (Natural) - Japanese (Japan)');
  });

  it('handles empty text gracefully without speaking', () => {
    const speakMock = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      speak: speakMock,
      getVoices: vi.fn().mockReturnValue([]),
    });

    const result = playJapaneseText('   ');
    expect(result).toBe(false);
    expect(speakMock).not.toHaveBeenCalled();
  });
});
