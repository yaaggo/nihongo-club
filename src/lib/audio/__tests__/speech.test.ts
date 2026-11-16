import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isSpeechSupported, playJapaneseText, sanitizeToJapaneseKana, stopJapaneseAudio, prepareJapaneseText, preloadJapaneseText, SPEECH_START_TIMEOUT_MS } from '../speech';
import { resetVoiceCache, setVoiceSettings } from '../voice-settings';
import { playJapaneseSequence, preloadJapaneseSequence } from '../speech';

const JA_VOICES = [{ lang: 'ja-JP', name: 'Kyoko Japanese' }];

type FakeAudioInstance = { src: string; playbackRate: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; listeners: Record<string, () => void> };
function stubAudio() {
  const created: FakeAudioInstance[] = [];
  class FakeAudio {
    src: string;
    playbackRate = 1;
    play = vi.fn(() => Promise.resolve());
    pause = vi.fn();
    listeners: Record<string, () => void> = {};
    addEventListener = (type: string, fn: () => void) => { this.listeners[type] = fn; };
    constructor(src: string) { this.src = src; created.push(this); }
  }
  vi.stubGlobal('Audio', FakeAudio);
  return created;
}

describe('Web Speech API Audio Utility', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    resetVoiceCache();
  });

  afterEach(() => {
    stopJapaneseAudio();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  describe('pre-generated archive', () => {
    const ARCHIVE = 'https://cdn.example.com/ja';
    it('plays the archive MP3 first, even when the browser has a Japanese voice', () => {
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      const speak = vi.fn();
      vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
      const audios = stubAudio();
      expect(playJapaneseText('ka')).toBe(true);
      expect(audios[0].src).toMatch(/^https:\/\/cdn\.example\.com\/ja\/tsumugi\/[a-f0-9]{64}\.mp3$/);
      // Na velocidade original: desacelerar a gravação distorce a voz.
      expect(audios[0].playbackRate).toBe(1);
      expect(speak).not.toHaveBeenCalled();
    });

    it('falls back to the browser voice when the archive file is missing, and ignores errors of an old sound', () => {
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      const speak = vi.fn();
      vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
      const audios = stubAudio();
      playJapaneseText('き');
      playJapaneseText('く');
      audios[0].listeners.error();
      expect(speak).not.toHaveBeenCalled();
      audios[1].listeners.error();
      expect(speak).toHaveBeenCalledOnce();
      expect(speak.mock.calls[0][0].text).toBe('く');
    });

    it('falls back right away when the preloaded archive file had already failed before the tap', () => {
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      const speak = vi.fn();
      vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
      const audios = stubAudio() as (FakeAudioInstance & { error?: unknown })[];
      preloadJapaneseText('こ');
      audios[0].error = { code: 4 };
      playJapaneseText('こ');
      expect(audios[0].play).not.toHaveBeenCalled();
      expect(speak).toHaveBeenCalledOnce();
    });

    it('uses the voice chosen in the profile', () => {
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      vi.stubGlobal('speechSynthesis', undefined);
      const audios = stubAudio();
      setVoiceSettings({ voice: 'masculina' });
      playJapaneseText('あ');
      expect(audios[0].src).toContain('/ryusei/');
    });

    it('plays a kana sequence by joining each kana file, and falls back to the whole text without the archive', async () => {
      const started: { at: number; offset: number; length: number; buffer: unknown }[] = [];
      class FakeContext {
        currentTime = 10;
        destination = {};
        resume = vi.fn(() => Promise.resolve());
        decodeAudioData = vi.fn(async (data: ArrayBuffer) => ({ duration: 0.6, id: new Uint8Array(data)[0] }));
        createGain() { return { gain: { value: 1 }, connect: vi.fn() }; }
        createBufferSource() {
          const node = { buffer: null as unknown, connect: vi.fn(), stop: vi.fn(), start: (at: number, offset: number, length: number) => { started.push({ at, offset, length, buffer: node.buffer }); } };
          return node;
        }
      }
      vi.stubGlobal('AudioContext', FakeContext);
      const fetchMock = vi.fn(async (url: string) => new Response(new Uint8Array([url.length % 250])));
      vi.stubGlobal('fetch', fetchMock);
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      vi.stubGlobal('speechSynthesis', undefined);
      stubAudio();

      preloadJapaneseSequence(['か', 'さ', 'き']);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(playJapaneseSequence(['か', 'さ', 'き'])).toBe(true);
      await vi.waitFor(() => expect(started).toHaveLength(3));
      expect(fetchMock).toHaveBeenCalledTimes(3); // reaproveita o que o pré-carregamento já baixou
      expect(started[1].at).toBeGreaterThan(started[0].at);
      expect(started[0].offset).toBeGreaterThan(0); // corta o silêncio do começo de cada kana

      vi.unstubAllEnvs();
      const audios = stubAudio();
      playJapaneseSequence(['か', 'さ', 'き']);
      expect(audios[0].src).toContain(encodeURIComponent('かさき'));
    });

    it('preloads the archive MP3 even with a Japanese voice and reuses it on play', () => {
      vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL', ARCHIVE);
      vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn(), getVoices: () => JA_VOICES });
      const audios = stubAudio();
      preloadJapaneseText('けさ');
      expect(audios).toHaveLength(1);
      playJapaneseText('けさ');
      expect(audios).toHaveLength(1);
      expect(audios[0].play).toHaveBeenCalledOnce();
    });
  });

  it('detects if speech synthesis is supported', () => {
    expect(typeof isSpeechSupported()).toBe('boolean');
  });

  it('refuses readiness when a browser without Japanese voices receives an HTTP audio error',async()=>{
    vi.stubGlobal('speechSynthesis',undefined);stubAudio();
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('Unavailable',{status:502})));
    await expect(prepareJapaneseText('あ')).rejects.toThrow('carregar');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(new Uint8Array([1,2]),{headers:{'content-type':'audio/mpeg'}})));
    await expect(prepareJapaneseText('あ')).resolves.toBeUndefined();
    setVoiceSettings({enabled:false});await expect(prepareJapaneseText('あ')).rejects.toThrow('Ative a voz');
  });

  it('converts romaji like "au" to Japanese kana "あう" for authentic pronunciation', () => {
    expect(sanitizeToJapaneseKana('au')).toBe('あう');
    expect(sanitizeToJapaneseKana('ka')).toBe('か');
    expect(sanitizeToJapaneseKana('あ')).toBe('あ');
    expect(sanitizeToJapaneseKana('あう')).toBe('あう');
  });

  it('speaks ooi as a single word using the normal TTS settings', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    expect(sanitizeToJapaneseKana('ooi')).toBe('おおい');
    expect(playJapaneseText('おおい')).toBe(true);
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0][0]).toMatchObject({ text: 'おおい', lang: 'ja-JP', rate: 0.85 });
  });

  it('returns false when neither speech synthesis nor audio playback is available', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    vi.stubGlobal('Audio', undefined);
    expect(playJapaneseText('おおい')).toBe(false);
  });

  it('plays server audio when speech synthesis does not exist', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    const audios = stubAudio();
    expect(playJapaneseText('ka')).toBe(true);
    expect(audios).toHaveLength(1);
    expect(audios[0].src).toBe(`/api/audio/tts?text=${encodeURIComponent('か')}`);
    expect(audios[0].play).toHaveBeenCalledOnce();
  });

  it('plays server audio instead of the silent default voice when there is no Japanese voice (Brave/Opera)', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      speak,
      getVoices: () => [{ lang: 'pt-BR', name: 'Microsoft Maria' }, { lang: 'en-US', name: 'Microsoft Zira' }],
    });
    const audios = stubAudio();
    expect(playJapaneseText('おおい')).toBe(true);
    expect(speak).not.toHaveBeenCalled();
    expect(audios[0].src).toContain(encodeURIComponent('おおい'));
  });

  it('plays server audio when the voice list is empty (blocked by fingerprinting protection)', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => [] });
    const audios = stubAudio();
    playJapaneseText('あ');
    expect(speak).not.toHaveBeenCalled();
    expect(audios).toHaveLength(1);
  });

  it('falls back to server audio when native speech errors', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    const audios = stubAudio();
    playJapaneseText('あ');
    speak.mock.calls[0][0].onerror({ error: 'synthesis-failed' });
    expect(audios).toHaveLength(1);
  });

  it('ignores the interruption caused by starting another sound', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    const audios = stubAudio();
    playJapaneseText('あ');
    speak.mock.calls[0][0].onerror({ error: 'interrupted' });
    expect(audios).toHaveLength(0);
  });

  it('falls back to server audio when native speech never starts, but not when it does', () => {
    vi.useFakeTimers();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    const audios = stubAudio();

    playJapaneseText('い');
    speak.mock.calls[0][0].onstart();
    vi.advanceTimersByTime(SPEECH_START_TIMEOUT_MS + 100);
    expect(audios).toHaveLength(0);

    playJapaneseText('う');
    vi.advanceTimersByTime(SPEECH_START_TIMEOUT_MS + 100);
    expect(audios).toHaveLength(1);
    expect(audios[0].src).toContain(encodeURIComponent('う'));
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
      speaking: true,
    });

    const result = playJapaneseText('あ');

    expect(result).toBe(true);
    expect(cancelMock).toHaveBeenCalled();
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

  it('prefers a voice installed on the device over online voices, because it starts speaking sooner', () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(), speak,
      getVoices: () => [
        { lang: 'ja-JP', name: 'Microsoft Nanami Online (Natural) - Japanese (Japan)', localService: false },
        { lang: 'ja-JP', name: 'Microsoft Haruka - Japanese (Japan)', localService: true },
      ],
    });
    playJapaneseText('あ');
    expect(speak.mock.calls[0][0].voice?.name).toBe('Microsoft Haruka - Japanese (Japan)');
  });

  it('only cancels speech when something is speaking or queued', () => {
    const cancel = vi.fn();
    const synth = { cancel, speak: vi.fn(), getVoices: () => JA_VOICES, speaking: false, pending: false };
    vi.stubGlobal('speechSynthesis', synth);
    playJapaneseText('あ');
    expect(cancel).not.toHaveBeenCalled();
    synth.pending = true;
    playJapaneseText('い');
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('reuses the preloaded server audio element instead of downloading again on play', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    const audios = stubAudio();
    preloadJapaneseText('ku');
    expect(audios).toHaveLength(1);
    playJapaneseText('ku');
    expect(audios).toHaveLength(1);
    expect(audios[0].play).toHaveBeenCalledOnce();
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
  it('applies the voice volume to native speech and server audio, independent of the effects', () => {
    setVoiceSettings({ volume: 0.5 });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    playJapaneseText('あ');
    expect(speak.mock.calls[0][0].volume).toBeCloseTo(0.5);

    vi.stubGlobal('speechSynthesis', undefined);
    const audios = stubAudio() as (FakeAudioInstance & { volume?: number })[];
    playJapaneseText('い', { volume: 0.8 });
    expect(audios[0].volume).toBeCloseTo(0.4);
  });

  it('stays silent when the voice is turned off, without reporting a browser failure', () => {
    setVoiceSettings({ enabled: false });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak, getVoices: () => JA_VOICES });
    const audios = stubAudio();
    expect(playJapaneseText('あ')).toBe(true);
    expect(speak).not.toHaveBeenCalled();
    expect(audios).toHaveLength(0);
  });
});
