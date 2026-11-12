import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SFX_STORAGE_KEY, getSfxSettings, playSfx, preloadTugPull, resetSfxCache, setSfxSettings, subscribeSfx, type SfxName } from '../sfx';

const NAMES: SfxName[] = ['correct', 'wrong', 'link', 'complete', 'fail', 'tick', 'go', 'hit', 'win', 'lose', 'tap'];

function fakeAudio() {
  const started: number[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  class FakeContext {
    state = 'running'; currentTime = 0; destination = {};
    resume = vi.fn(async () => undefined);
    createGain() { return { gain: param(), connect: (next: unknown) => next }; }
    createOscillator() { return { type: 'sine', frequency: param(), connect: (next: unknown) => next, start: () => { started.push(1); }, stop: vi.fn() }; }
  }
  Object.defineProperty(window, 'AudioContext', { value: FakeContext, configurable: true });
  return started;
}

beforeEach(() => { localStorage.clear(); resetSfxCache(); });
afterEach(() => { Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true }); vi.unstubAllGlobals(); });

describe('efeitos sonoros', () => {
  it('começa ligado, com volume médio, e guarda as preferências neste aparelho', () => {
    expect(getSfxSettings()).toEqual({ enabled: true, volume: 0.6 });
    setSfxSettings({ enabled: false, volume: 2 });
    expect(getSfxSettings()).toEqual({ enabled: false, volume: 1 });
    expect(JSON.parse(localStorage.getItem(SFX_STORAGE_KEY)!)).toEqual({ enabled: false, volume: 1 });
    resetSfxCache();
    expect(getSfxSettings().enabled).toBe(false);
  });
  it('avisa quem acompanha as preferências', () => {
    const listener = vi.fn(); const stop = subscribeSfx(listener);
    setSfxSettings({ volume: 0.2 }); expect(listener).toHaveBeenCalledTimes(1);
    stop(); setSfxSettings({ volume: 0.3 }); expect(listener).toHaveBeenCalledTimes(1);
  });
  it('ignora preferências corrompidas', () => {
    localStorage.setItem(SFX_STORAGE_KEY, '{nao-e-json');
    expect(getSfxSettings()).toEqual({ enabled: true, volume: 0.6 });
  });
  it('toca todos os efeitos quando ligado', () => {
    const started = fakeAudio();
    for (const name of NAMES) { const before = started.length; playSfx(name); expect(started.length, name).toBeGreaterThan(before); }
  });
  it('não toca com o som desligado, a menos que seja um teste forçado, nem com volume zero', () => {
    const started = fakeAudio();
    setSfxSettings({ enabled: false });
    playSfx('correct'); expect(started).toHaveLength(0);
    playSfx('correct', { force: true }); expect(started.length).toBeGreaterThan(0);
    const count = started.length;
    setSfxSettings({ enabled: true, volume: 0 }); playSfx('wrong'); expect(started).toHaveLength(count);
  });
  it('não acumula sons enquanto o contexto está suspenso', () => {
    const createGain = vi.fn();
    class SuspendedContext { state = 'suspended'; currentTime = 0; resume = vi.fn(async () => undefined); createGain = createGain; }
    Object.defineProperty(window, 'AudioContext', { value: SuspendedContext, configurable: true });
    playSfx('rankdown'); playSfx('correct');
    expect(createGain).not.toHaveBeenCalled();
  });
  it('reaproveita o WAV do puxão e respeita o volume e o mudo do perfil', async () => {
    const start = vi.fn();
    const gain = { value: 0 };
    const fetchSample = vi.fn(async () => new Response(new ArrayBuffer(8)));
    class SampleContext {
      state = 'running'; destination = {};
      decodeAudioData = vi.fn(async () => ({}));
      createGain() { return { gain, connect: vi.fn() }; }
      createBufferSource() { return { start, connect: (next: unknown) => next }; }
    }
    Object.defineProperty(window, 'AudioContext', { value: SampleContext, configurable: true });
    vi.stubGlobal('fetch', fetchSample);
    preloadTugPull();
    setSfxSettings({ volume: 0.5 });
    playSfx('tugPull');
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(fetchSample).toHaveBeenCalledExactlyOnceWith('/audio/tug-pull.wav');
    expect(gain.value).toBeCloseTo(0.0875);

    playSfx('tugPull');
    setSfxSettings({ enabled: false });
    await Promise.resolve();
    expect(start).toHaveBeenCalledTimes(1);
  });
  it('nunca lança erro, mesmo sem suporte a áudio', () => {
    expect(() => playSfx('win')).not.toThrow();
  });
});
