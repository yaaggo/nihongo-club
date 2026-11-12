/**
 * Efeitos sonoros do NihongoClimb, tocados pela Web Audio API.
 * O timbre lembra um koto/pluck em escala pentatônica (dó, ré, mi, sol, lá): curto, suave e coeso com o site.
 * As preferências (ligado e volume) ficam só neste aparelho, em localStorage.
 */
export type SfxName =
  | 'correct'   // acerto: duas notas subindo
  | 'wrong'     // erro: duas notas graves descendo, bem suaves
  | 'link'      // fio ligado ou palavra achada
  | 'complete'  // atividade concluída
  | 'fail'      // atividade falhou
  | 'tick'      // contagem regressiva
  | 'go'        // largada
  | 'hit'       // dano no duelo
  | 'tugPull'   // puxão de corda gravado
  | 'win'       // vitória no duelo
  | 'lose'      // derrota no duelo
  | 'tap'       // toque discreto
  | 'rankup'    // subida de elo (fanfarra de ~5 s, sincronizada com a animação)
  | 'rankdown'; // descida de elo (música triste de ~7 s, sincronizada com a animação)

import { rankDownScore, rankUpScore, type Score } from './rank-scores';

export interface SfxSettings { enabled: boolean; volume: number }
export const SFX_STORAGE_KEY = 'nihongo-sfx';
const DEFAULTS: SfxSettings = { enabled: true, volume: 0.6 };

const listeners = new Set<() => void>();
let cached: SfxSettings | null = null;

function clampVolume(value: unknown) {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : DEFAULTS.volume;
  return Math.min(1, Math.max(0, n));
}

export function getSfxSettings(): SfxSettings {
  if (cached) return cached;
  let parsed: Partial<SfxSettings> = {};
  try { parsed = JSON.parse(localStorage.getItem(SFX_STORAGE_KEY) ?? '{}'); } catch { /* sem armazenamento: usa o padrão */ }
  cached = { enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULTS.enabled, volume: clampVolume(parsed.volume) };
  return cached;
}

export function setSfxSettings(next: Partial<SfxSettings>) {
  const current = getSfxSettings();
  cached = { enabled: next.enabled ?? current.enabled, volume: next.volume === undefined ? current.volume : clampVolume(next.volume) };
  try { localStorage.setItem(SFX_STORAGE_KEY, JSON.stringify(cached)); } catch { /* ignora */ }
  listeners.forEach(listener => listener());
}

export function subscribeSfx(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Só para testes: esquece as preferências em memória. */
export function resetSfxCache() { cached = null; context = null; tugPullBuffer = null; }

type Ctx = AudioContext;
let context: Ctx | null = null;
let tugPullBuffer: Promise<AudioBuffer> | null = null;
function audio(): Ctx | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { context ??= new Ctor(); } catch { return null; }
  return context;
}

function loadTugPull(ctx: Ctx) {
  tugPullBuffer ??= fetch('/audio/tug-pull.wav')
    .then(response => {
      if (!response.ok) throw new Error('Falha ao carregar o som da corda.');
      return response.arrayBuffer();
    })
    .then(bytes => ctx.decodeAudioData(bytes))
    .catch(error => {
      tugPullBuffer = null;
      throw error;
    });
  return tugPullBuffer;
}

export function preloadTugPull() {
  const ctx = audio();
  if (ctx) void loadTugPull(ctx).catch(() => undefined);
}

/** Nota "pluck": ataque rápido e queda suave, como corda beliscada. */
function note(ctx: BaseAudioContext, out: AudioNode, freq: number, start: number, length: number, gain: number, type: OscillatorType = 'triangle') {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, start);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(out);
  osc.start(start); osc.stop(start + length + 0.05);
}

/** Queda de frequência (impacto). */
function sweep(ctx: BaseAudioContext, out: AudioNode, from: number, to: number, start: number, length: number, gain: number) {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(from, start); osc.frequency.exponentialRampToValueAtTime(to, start + length);
  env.gain.setValueAtTime(gain, start); env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(out); osc.start(start); osc.stop(start + length + 0.05);
}

// Notas da escala pentatônica (Hz)
const C4 = 261.63, A4 = 440, G4 = 392, E4 = 329.63;
const C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5;

/** Sino de templo: fundamental + parciais inarmônicos, cauda longa. */
function bell(ctx: BaseAudioContext, out: AudioNode, freq: number, start: number, length: number, gain: number) {
  note(ctx, out, freq, start, length, gain, 'sine');
  note(ctx, out, freq * 2.76, start, length * 0.55, gain * 0.22, 'sine');
  note(ctx, out, freq * 5.4, start, length * 0.3, gain * 0.08, 'sine');
}
/** Corda de koto: triângulo com o oitavado suave por cima. */
function koto(ctx: BaseAudioContext, out: AudioNode, freq: number, start: number, length: number, gain: number) {
  note(ctx, out, freq, start, length, gain, 'triangle');
  note(ctx, out, freq * 2, start, length * 0.5, gain * 0.2, 'sine');
}
/** Bordão que cresce devagar até o volume cheio e some no fim. */
function pad(ctx: BaseAudioContext, out: AudioNode, freq: number, start: number, length: number, gain: number, attack: number) {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(freq, start);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + Math.min(attack, length * 0.8));
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(out); osc.start(start); osc.stop(start + length + 0.05);
}
const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseSource(ctx: BaseAudioContext) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;   // ruído branco
    noiseBuffers.set(ctx, buffer);
  }
  const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
  return source;
}
/** Rajada de ruído filtrado (brilho de explosão ou vidro quebrando). */
function noiseBurst(ctx: BaseAudioContext, out: AudioNode, center: number, start: number, length: number, gain: number) {
  const source = noiseSource(ctx), filter = ctx.createBiquadFilter(), env = ctx.createGain();
  filter.type = 'bandpass'; filter.frequency.value = center; filter.Q.value = 0.7;
  env.gain.setValueAtTime(gain, start); env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(env).connect(out); source.start(start); source.stop(start + length + 0.05);
}
/** Varredura que vai ficando mais forte (tensão antes do clímax). */
function riser(ctx: BaseAudioContext, out: AudioNode, from: number, to: number, start: number, length: number, gain: number) {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(from, start); osc.frequency.exponentialRampToValueAtTime(to, start + length);
  env.gain.setValueAtTime(0.0001, start); env.gain.exponentialRampToValueAtTime(gain, start + length);
  env.gain.linearRampToValueAtTime(0, start + length + 0.03);
  osc.connect(env).connect(out); osc.start(start); osc.stop(start + length + 0.08);
}
/** Flauta de bambu: sopro com vibrato que entra depois do ataque e um fio de ar. */
function flute(ctx: BaseAudioContext, out: AudioNode, freq: number, start: number, length: number, gain: number) {
  const main = ctx.createOscillator(), upper = ctx.createOscillator(), upperGain = ctx.createGain(), env = ctx.createGain();
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  main.type = 'sine'; upper.type = 'triangle'; upperGain.gain.value = 0.18;
  main.frequency.setValueAtTime(freq, start); upper.frequency.setValueAtTime(freq * 2, start);
  lfo.frequency.value = 5; depth.gain.setValueAtTime(0, start); depth.gain.linearRampToValueAtTime(freq * 0.007, start + Math.min(0.5, length * 0.6));
  lfo.connect(depth); depth.connect(main.frequency); depth.connect(upper.frequency);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.14);
  env.gain.setValueAtTime(gain, start + Math.max(0.15, length - 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  main.connect(env); upper.connect(upperGain).connect(env); env.connect(out);
  for (const osc of [main, upper, lfo]) { osc.start(start); osc.stop(start + length + 0.05); }
  noiseBurst(ctx, out, freq * 2, start, Math.min(0.5, length), gain * 0.12);
}

/** Cor de cada música: quanto eco e de que tamanho (a descida é mais seca e distante). */
interface Space { level: number; echo: number; feedback: number; delay: number }
const SPACE_UP: Space = { level: 0.55, echo: 0.38, feedback: 0.34, delay: 0.21 };
const SPACE_DOWN: Space = { level: 0.6, echo: 0.3, feedback: 0.42, delay: 0.34 };

/**
 * Toca uma partitura (`lib/audio/rank-scores.ts`) a partir de `t`. `offset` (s) pula o começo: usado nas evoluções seguintes de uma
 * sequência, que já começam carregando. Exportada também para medir a música sem tocá-la (OfflineAudioContext).
 */
export function renderScore(ctx: BaseAudioContext, out: AudioNode, t: number, score: Score, space: Space = SPACE_UP, offset = 0) {
  const bus = ctx.createGain(); bus.gain.value = space.level; bus.connect(out);
  const echo = ctx.createDelay(1), feedback = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = space.delay; feedback.gain.value = space.feedback; wet.gain.value = space.echo;
  bus.connect(echo); echo.connect(feedback).connect(echo); echo.connect(wet).connect(out);
  for (const event of score) {
    if (event.t < offset) continue;
    const at = t + event.t - offset, freq = event.freq ?? 440;
    switch (event.voice) {
      case 'koto': koto(ctx, bus, freq, at, event.len, event.gain); break;
      case 'bell': bell(ctx, bus, freq, at, event.len, event.gain); break;
      case 'pad': pad(ctx, bus, freq, at, event.len, event.gain, event.attack ?? 0.5); break;
      case 'flute': flute(ctx, bus, freq, at, event.len, event.gain); break;
      case 'thump': sweep(ctx, bus, freq, event.to ?? freq / 4, at, event.len, event.gain); break;
      case 'riser': riser(ctx, bus, freq, event.to ?? freq * 4, at, event.len, event.gain); break;
      case 'noise': noiseBurst(ctx, bus, freq, at, event.len, event.gain); break;
    }
  }
}
export const RANK_UP_SPACE = SPACE_UP, RANK_DOWN_SPACE = SPACE_DOWN;

const RECIPES: Record<Exclude<SfxName, 'tugPull'>, (ctx: Ctx, out: AudioNode, t: number, offset?: number) => void> = {
  correct: (c, o, t) => { note(c, o, E5, t, 0.22, 0.5); note(c, o, A5, t + 0.09, 0.3, 0.45); },
  wrong: (c, o, t) => { note(c, o, A4 / 2, t, 0.26, 0.35, 'sine'); note(c, o, E4 / 2, t + 0.11, 0.34, 0.32, 'sine'); },
  link: (c, o, t) => { note(c, o, G5, t, 0.16, 0.32); },
  complete: (c, o, t) => { [C5, E5, G5, C6].forEach((f, i) => note(c, o, f, t + i * 0.11, 0.5, 0.42)); note(c, o, C5 / 2, t, 0.8, 0.25, 'sine'); },
  fail: (c, o, t) => { [G4, E4, C4].forEach((f, i) => note(c, o, f, t + i * 0.16, 0.45, 0.34, 'sine')); },
  tick: (c, o, t) => { note(c, o, D5, t, 0.1, 0.3); },
  go: (c, o, t) => { note(c, o, A5, t, 0.28, 0.42); note(c, o, C6, t + 0.05, 0.36, 0.34); },
  hit: (c, o, t) => { sweep(c, o, 190, 45, t, 0.28, 0.7); note(c, o, 95, t, 0.18, 0.28, 'sine'); },
  win: (c, o, t) => { [C5, D5, G5, A5, C6].forEach((f, i) => note(c, o, f, t + i * 0.12, 0.55, 0.42)); note(c, o, C5 / 2, t, 1, 0.28, 'sine'); },
  lose: (c, o, t) => { [A4, G4, E4, C4].forEach((f, i) => note(c, o, f, t + i * 0.2, 0.55, 0.3, 'sine')); },
  tap: (c, o, t) => { note(c, o, C6, t, 0.05, 0.14); },
  rankup: (c, o, t, offset) => renderScore(c, o, t, rankUpScore(), SPACE_UP, offset),
  rankdown: (c, o, t, offset) => renderScore(c, o, t, rankDownScore(), SPACE_DOWN, offset),
};

/** Chamado por um gesto do usuário: prepara o áudio antes de efeitos automáticos posteriores. */
export function unlockSfx() {
  const ctx = audio();
  if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
}

/** Toca um efeito, se o som estiver ligado. Nunca lança erro: sem áudio disponível, simplesmente não toca. */
export function playSfx(name: SfxName, options: { force?: boolean; /** Segundos a pular do começo (só rankup/rankdown). */ offset?: number } = {}) {
  try {
    const settings = getSfxSettings();
    if ((!settings.enabled && !options.force) || settings.volume <= 0) return;
    const ctx = audio();
    if (!ctx) return;
    // Não agendar sons em um relógio suspenso: eles seriam reproduzidos todos juntos no próximo gesto.
    if (ctx.state !== 'running') {
      if (ctx.state === 'suspended' && navigator.userActivation?.isActive) {
        const requestedAt = performance.now();
        void ctx.resume().then(() => {
          if (ctx.state === 'running' && performance.now() - requestedAt < 300) playSfx(name, options);
        }).catch(() => undefined);
      }
      return;
    }
    if (name === 'tugPull') {
      const requestedAt = performance.now();
      void loadTugPull(ctx).then(buffer => {
        const latest = getSfxSettings();
        if ((!latest.enabled && !options.force) || latest.volume <= 0
          || ctx.state !== 'running' || performance.now() - requestedAt >= 250) return;
        const gain = ctx.createGain();
        gain.gain.value = latest.volume * 0.175;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(gain).connect(ctx.destination);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start();
      }).catch(() => undefined);
      return;
    }
    const master = ctx.createGain();
    master.gain.value = settings.volume * 0.5;
    master.connect(ctx.destination);
    RECIPES[name](ctx, master, ctx.currentTime + 0.01, options.offset);
  } catch { /* som é só um complemento */ }
}
