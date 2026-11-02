import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isSpeechSupported, playJapaneseText } from '../speech';

describe('Web Speech API Audio Utility', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('detects if speech synthesis is supported', () => {
    // In JSDOM, window is present
    expect(typeof isSpeechSupported()).toBe('boolean');
  });

  it('cancels pending speech and speaks Japanese text with ja-JP lang', () => {
    const cancelMock = vi.fn();
    const speakMock = vi.fn();
    const getVoicesMock = vi.fn().mockReturnValue([
      { lang: 'en-US', name: 'English Voice' },
      { lang: 'ja-JP', name: 'Kyoko Japanese' },
    ]);

    // Mock window.speechSynthesis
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
