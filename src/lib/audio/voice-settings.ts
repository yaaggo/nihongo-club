/**
 * Preferências da voz que pronuncia o japonês (ligada, volume e voz do acervo), separadas dos efeitos sonoros (`sfx.ts`).
 * Valem para a voz do navegador (`speechSynthesis`) e para o MP3 do servidor (`/api/audio/tts`).
 * Ficam só neste aparelho, em localStorage.
 */
import { ARCHIVE_VOICES, DEFAULT_ARCHIVE_VOICE, type ArchiveVoiceId } from './audio-file';

/** `voice`: qual voz do acervo pré-gerado toca (feminina ou masculina). Sem acervo, vale a voz do navegador. */
export interface VoiceSettings { enabled: boolean; volume: number; voice: ArchiveVoiceId }
export const VOICE_STORAGE_KEY = 'nihongo-voice';
export const VOICE_DEFAULTS: VoiceSettings = { enabled: true, volume: 1, voice: DEFAULT_ARCHIVE_VOICE };

const isVoiceId = (value: unknown): value is ArchiveVoiceId => ARCHIVE_VOICES.some((voice) => voice.id === value);

const listeners = new Set<() => void>();
let cached: VoiceSettings | null = null;

function clampVolume(value: unknown) {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : VOICE_DEFAULTS.volume;
  return Math.min(1, Math.max(0, n));
}

export function getVoiceSettings(): VoiceSettings {
  if (cached) return cached;
  let parsed: Partial<VoiceSettings> = {};
  try { parsed = JSON.parse(localStorage.getItem(VOICE_STORAGE_KEY) ?? '{}'); } catch { /* sem armazenamento: usa o padrão */ }
  cached = {
    enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : VOICE_DEFAULTS.enabled,
    volume: clampVolume(parsed.volume),
    voice: isVoiceId(parsed.voice) ? parsed.voice : VOICE_DEFAULTS.voice,
  };
  return cached;
}

export function setVoiceSettings(next: Partial<VoiceSettings>) {
  const current = getVoiceSettings();
  cached = {
    enabled: next.enabled ?? current.enabled,
    volume: next.volume === undefined ? current.volume : clampVolume(next.volume),
    voice: isVoiceId(next.voice) ? next.voice : current.voice,
  };
  try { localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(cached)); } catch { /* ignora */ }
  listeners.forEach(listener => listener());
}

export function subscribeVoice(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Volume efetivo da voz (0 quando desligada). */
export function voiceVolume(): number {
  const settings = getVoiceSettings();
  return settings.enabled ? settings.volume : 0;
}

/** Só para testes: esquece as preferências em memória. */
export function resetVoiceCache() { cached = null; }
