// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { getVoiceSettings, resetVoiceCache, setVoiceSettings, VOICE_STORAGE_KEY } from '../voice-settings';

afterEach(() => { localStorage.clear(); resetVoiceCache(); });

describe('voz padrão', () => {
  it('é a masculina para quem nunca salvou nada', () => {
    expect(getVoiceSettings().voice).toBe('masculina');
  });
  it('preferência antiga (sem versão) passa para a masculina, mantendo volume e liga/desliga', () => {
    localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify({ enabled: false, volume: 0.4, voice: 'feminina' }));
    expect(getVoiceSettings()).toEqual({ enabled: false, volume: 0.4, voice: 'masculina' });
  });
  it('escolha feita depois da mudança é respeitada', () => {
    setVoiceSettings({ voice: 'feminina' });
    resetVoiceCache();
    expect(getVoiceSettings().voice).toBe('feminina');
  });
});
