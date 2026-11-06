/**
 * Efeitos sonoros do Nihongo Club, sintetizados na hora com a Web Audio API (sem arquivos de áudio).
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
  | 'win'       // vitória no duelo
  | 'lose'      // derrota no duelo
  | 'tap'       // toque discreto
  | 'rankup';   // subida de elo (fanfarra de ~4 s)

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
export function resetSfxCache() { cached = null; context = null; }

type Ctx = AudioContext;
let context: Ctx | null = null;
function audio(): Ctx | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { context ??= new Ctor(); } catch { return null; }
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

/** Nota "pluck": ataque rápido e queda suave, como corda beliscada. */
function note(ctx: Ctx, out: AudioNode, freq: number, start: number, length: number, gain: number, type: OscillatorType = 'triangle') {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, start);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(out);
  osc.start(start); osc.stop(start + length + 0.05);
}

/** Queda de frequência (impacto). */
function sweep(ctx: Ctx, out: AudioNode, from: number, to: number, start: number, length: number, gain: number) {
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(from, start); osc.frequency.exponentialRampToValueAtTime(to, start + length);
  env.gain.setValueAtTime(gain, start); env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(out); osc.start(start); osc.stop(start + length + 0.05);
}

// Notas da escala pentatônica (Hz)
const C4 = 261.63, A4 = 440, G4 = 392, E4 = 329.63;
const C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5;

/** Sino de templo: fundamental + parciais inarmônicos, cauda longa. */
function bell(ctx: Ctx, out: AudioNode, freq: number, start: number, length: number, gain: number) {
  note(ctx, out, freq, start, length, gain, 'sine');
  note(ctx, out, freq * 2.76, start, length * 0.55, gain * 0.22, 'sine');
  note(ctx, out, freq * 5.4, start, length * 0.3, gain * 0.08, 'sine');
}
/** Corda de koto: triângulo com o oitavado suave por cima. */
function koto(ctx: Ctx, out: AudioNode, freq: number, start: number, length: number, gain: number) {
  note(ctx, out, freq, start, length, gain, 'triangle');
  note(ctx, out, freq * 2, start, length * 0.5, gain * 0.2, 'sine');
}

/**
 * Subida de elo: fanfarra própria na escala hirajoshi (ré, mi, fá, lá, si bemol), de sabor japonês.
 * Inspirada no gesto de "item conquistado" dos jogos de aventura (subida rápida, nota brilhante e resolução), mas com melodia,
 * escala e timbre próprios: koto, sinos de templo, um bordão grave e um eco cintilante.
 */
function rankUp(ctx: Ctx, out: AudioNode, t: number) {
  const D3 = 146.83, A3 = 220, D4 = 293.66, F4 = 349.23, A4n = 440, Bb4 = 466.16, D5n = 587.33, F5 = 698.46, A5n = 880, Bb5 = 932.33, D6 = 1174.66, F6 = 1396.91;
  // Folga de volume: o acorde final soma várias cordas e sinos, e o volume máximo não pode estourar.
  const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(out);
  const echo = ctx.createDelay(1), feedback = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = 0.21; feedback.gain.value = 0.34; wet.gain.value = 0.38;
  bus.connect(echo); echo.connect(feedback).connect(echo); echo.connect(wet).connect(out);
  // bordão que cresce junto com a subida
  note(ctx, bus, D3, t, 3.6, 0.2, 'sine'); note(ctx, bus, A3, t + 0.1, 3.4, 0.12, 'sine');
  sweep(ctx, bus, 220, 880, t, 0.55, 0.05);
  // subida rápida em quatro notas e o ponto brilhante
  [A4n, Bb4, D5n, F5].forEach((f, i) => koto(ctx, bus, f, t + i * 0.1, 0.5, 0.36));
  bell(ctx, bus, A5n, t + 0.46, 1.1, 0.34);
  // suspiro descendente
  [Bb5, A5n, F5].forEach((f, i) => koto(ctx, bus, f, t + 0.98 + i * 0.15, 0.55, 0.3));
  // resolução: acorde arpejado com cauda longa
  [D4, D5n, A5n, D6, F6].forEach((f, i) => { koto(ctx, bus, f, t + 1.5 + i * 0.045, 2.2, 0.3); bell(ctx, bus, f, t + 1.5 + i * 0.045, 2.4, 0.16); });
  note(ctx, bus, F4, t + 1.5, 2.4, 0.12, 'sine');
}

const RECIPES: Record<SfxName, (ctx: Ctx, out: AudioNode, t: number) => void> = {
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
  rankup: rankUp,
};

/** Toca um efeito, se o som estiver ligado. Nunca lança erro: sem áudio disponível, simplesmente não toca. */
export function playSfx(name: SfxName, options: { force?: boolean } = {}) {
  try {
    const settings = getSfxSettings();
    if ((!settings.enabled && !options.force) || settings.volume <= 0) return;
    const ctx = audio();
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.value = settings.volume * 0.5;
    master.connect(ctx.destination);
    RECIPES[name](ctx, master, ctx.currentTime + 0.01);
  } catch { /* som é só um complemento */ }
}
