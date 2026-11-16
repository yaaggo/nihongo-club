/**
 * Utilitário de reprodução fonética usando a Web Speech API nativa.
 * Configurado especificamente para pronúncia de caracteres e palavras em japonês (ja-JP),
 * com suporte aprimorado para Microsoft Edge, pré-carregamento assíncrono de vozes naturais
 * e sanitização fonética para evitar falhas de pronúncia de romaji.
 */

import { ttsUrl } from './tts-text';
import { archiveAudioUrl, audioArchiveBase } from './audio-file';
import { getVoiceSettings, voiceVolume } from './voice-settings';

export interface SpeechOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
}

// Mapa rápido de conversão de romaji para hiragana caso romaji seja enviado para a fala
const ROMAJI_TO_KANA: Record<string, string> = {
  // Vogais isoladas
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  // Palavras de vogais comuns
  ai: 'あい', au: 'あう', ao: 'あお', ie: 'いえ', ue: 'うえ', oi: 'おい', ii: 'いい', ooi: 'おおい',
  // Linha K
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  // Combinações
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ', ja: 'じゃ', ju: 'じゅ', jo: 'じょ', bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  // Sons com dakuten e handakuten
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご', za: 'ざ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ', da: 'だ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ', pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  // Palavras da Linha K
  kao: 'かお', eki: 'えき', aki: 'あき', ike: 'いけ', koe: 'こえ',
  akai: 'あかい', kioku: 'きおく', keiko: 'けいこ', kikai: 'きかい', ookii: 'おおきい',
  kasa: 'かさ', kawa: 'かわ', kumo: 'くも', kesa: 'けさ', kemuri: 'けむり',
  kodomo: 'こども', kokoro: 'こころ',
  // Linha S
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ',
  // Linha T
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と',
  // Linha N
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の', n: 'ん',
  // Linha H
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  // Linha M
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  // Linha Y
  ya: 'や', yu: 'ゆ', yo: 'よ',
  // Linha R
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  // Linha W
  wa: 'わ', wo: 'を',
};

/**
 * Converte romaji básico para hiragana, preservando textos já escritos em kana.
 */
export function sanitizeToJapaneseKana(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();

  // Preserva palavras que já contêm kana.
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(trimmed)) {
    return trimmed;
  }

  // 3. Busca direta no dicionário de palavras/sílabas
  if (ROMAJI_TO_KANA[lower]) {
    return ROMAJI_TO_KANA[lower];
  }

  // Decomposição gulosa de romaji em sílabas de 3, 2 ou 1 letras
  let result = '';
  let i = 0;
  while (i < lower.length) {
    const chunk3 = lower.slice(i, i + 3);
    const chunk2 = lower.slice(i, i + 2);
    const chunk1 = lower.slice(i, i + 1);

    if (ROMAJI_TO_KANA[chunk3]) {
      result += ROMAJI_TO_KANA[chunk3];
      i += 3;
    } else if (ROMAJI_TO_KANA[chunk2]) {
      result += ROMAJI_TO_KANA[chunk2];
      i += 2;
    } else if (ROMAJI_TO_KANA[chunk1]) {
      result += ROMAJI_TO_KANA[chunk1];
      i += 1;
    } else {
      result += lower[i];
      i++;
    }
  }

  return result || trimmed;
}

let cachedVoice: SpeechSynthesisVoice | null = null;

/**
 * Verifica se a Web Speech API está disponível no ambiente atual.
 */
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && !!window.speechSynthesis;
}

/**
 * Carrega e prioriza a voz japonesa ideal no navegador (especialmente Microsoft Edge).
 */
export function getBestJapaneseVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;

  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) {
      return null;
    }

    // Filtra todas as vozes com tag japonesa
    const jaVoices = voices.filter((v) => {
      const l = (v.lang || '').toLowerCase();
      const n = (v.name || '').toLowerCase();
      return l === 'ja-jp' || l === 'ja_jp' || l.startsWith('ja') || n.includes('japan') || n.includes('japanese');
    });

    if (jaVoices.length === 0) {
      return null;
    }

    // 0. Voz instalada no aparelho: começa a falar quase na hora. As vozes online (Edge Natural, "Google 日本語")
    // mandam cada frase para um servidor e levam de 300 ms a 1 s para começar.
    const localVoice = jaVoices.find((v) => v.localService === true);
    if (localVoice) {
      cachedVoice = localVoice;
      return localVoice;
    }

    // 1. Sem voz local: vozes Naturais Online do Edge (Nanami, Keita, etc.)
    const naturalVoice = jaVoices.find(
      (v) =>
        (v.name.includes('Natural') || v.name.includes('Online')) &&
        (v.name.includes('Nanami') || v.name.includes('Keita') || v.lang.toLowerCase().startsWith('ja'))
    );
    if (naturalVoice) {
      cachedVoice = naturalVoice;
      return naturalVoice;
    }

    // 2. Vozes Microsoft Japonesas conhecidas (Nanami, Keita, Haruka, Ayumi, Ichiro)
    const msVoice = jaVoices.find((v) =>
      ['nanami', 'keita', 'haruka', 'ayumi', 'ichiro', 'sayaka'].some((name) =>
        v.name.toLowerCase().includes(name)
      )
    );
    if (msVoice) {
      cachedVoice = msVoice;
      return msVoice;
    }

    // 3. Qualquer voz que comece exatamente com 'ja-jp'
    const exactJaJp = jaVoices.find((v) => v.lang.toLowerCase() === 'ja-jp' || v.lang.toLowerCase() === 'ja_jp');
    if (exactJaJp) {
      cachedVoice = exactJaJp;
      return exactJaJp;
    }

    // 4. Primeira voz japonesa encontrada
    cachedVoice = jaVoices[0];
    return jaVoices[0];
  } catch {
    return cachedVoice;
  }
}

// Inicializa a detecção de vozes e escuta o evento assíncrono onvoiceschanged
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    getBestJapaneseVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        getBestJapaneseVoice();
      });
    }
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      const original = window.speechSynthesis.onvoiceschanged;
      window.speechSynthesis.onvoiceschanged = (e) => {
        getBestJapaneseVoice();
        if (typeof original === 'function') {
          original.call(window.speechSynthesis, e);
        }
      };
    }
  } catch {}
}

// Aquece o motor de fala no primeiro toque/tecla da página (o navegador só deixa falar depois de um gesto): uma fala
// muda carrega a voz e abre a conexão das vozes online, e a primeira pronúncia de verdade sai mais rápido.
function warmUpSpeech() {
  document.removeEventListener('pointerdown', warmUpSpeech, true);
  document.removeEventListener('keydown', warmUpSpeech, true);
  try {
    const voice = getBestJapaneseVoice();
    const synth = window.speechSynthesis;
    if (!voice || synth.speaking || synth.pending || typeof window.SpeechSynthesisUtterance === 'undefined') return;
    const utterance = new window.SpeechSynthesisUtterance(' ');
    utterance.lang = 'ja-JP';
    utterance.voice = voice;
    utterance.volume = 0;
    synth.speak(utterance);
  } catch {}
}
// Com o acervo pré-gerado a voz do navegador vira só plano B, e não vale acordar o motor de fala.
if (typeof document !== 'undefined' && typeof window !== 'undefined' && 'speechSynthesis' in window && !audioArchiveBase()) {
  document.addEventListener('pointerdown', warmUpSpeech, true);
  document.addEventListener('keydown', warmUpSpeech, true);
}

// Áudio gerado no servidor: usado quando o navegador não tem voz japonesa (Brave, Opera, Firefox
// num Windows sem o pacote de voz japonês) ou quando a fala nativa falha / nunca começa.
let remoteAudio: HTMLAudioElement | null = null;
let speechWatchdog: ReturnType<typeof setTimeout> | null = null;
/** Tempo máximo para a fala nativa começar antes de trocar pelo áudio do servidor. */
export const SPEECH_START_TIMEOUT_MS = 800;
// Elementos de áudio já baixados e decodificados (ver `preloadJapaneseText`), por URL.
const MAX_PRELOADED = 60;
const preloaded = new Map<string, HTMLAudioElement>();

/** Só chama `cancel()` quando há algo falando: chamar sempre atrasa o `speak()` seguinte em alguns navegadores. */
function cancelSpeechIfBusy() {
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
  } catch {}
}

function clearWatchdog() {
  if (speechWatchdog) clearTimeout(speechWatchdog);
  speechWatchdog = null;
}

/** URL do acervo na voz escolhida no perfil. */
function archiveUrl(kana: string): string | null {
  return archiveAudioUrl(kana, getVoiceSettings().voice);
}

// Sequências de kana montadas na hora (Web Audio): cada kana é um MP3 do acervo, tocados um depois do outro.
let audioContext: AudioContext | null = null;
const decoded = new Map<string, Promise<AudioBuffer>>();
let sequenceSources: AudioBufferSourceNode[] = [];
let sequenceToken = 0;
/** Pausa entre os kana de uma sequência. */
export const SEQUENCE_GAP_S = 0.12;
// O script de geração põe 0,1 s de silêncio antes e 0,15 s depois de cada fala; na sequência corta quase tudo.
const TRIM_START_S = 0.07, TRIM_END_S = 0.1;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { audioContext ??= new Ctor(); } catch { return null; }
  return audioContext;
}

function decodeUrl(context: AudioContext, url: string): Promise<AudioBuffer> {
  let pending = decoded.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((response) => { if (!response.ok) throw new Error(`áudio ${response.status}`); return response.arrayBuffer(); })
      .then((data) => context.decodeAudioData(data));
    pending.catch(() => decoded.delete(url));
    if (decoded.size >= MAX_PRELOADED * 2) decoded.delete(decoded.keys().next().value as string);
    decoded.set(url, pending);
  }
  return pending;
}

function sequenceUrls(parts: readonly string[]): string[] | null {
  if (!parts.length || typeof fetch === 'undefined') return null;
  const urls = parts.map((part) => archiveUrl(sanitizeToJapaneseKana(part.trim())));
  return urls.every((url): url is string => !!url) ? urls : null;
}

/** Deixa os kana de uma sequência baixados e decodificados (só com o acervo). */
export function preloadJapaneseSequence(parts: readonly string[]): void {
  if (voiceVolume() <= 0) return;
  const urls = sequenceUrls(parts);
  const context = urls && getAudioContext();
  if (!urls || !context) return;
  for (const url of urls) void decodeUrl(context, url).catch(() => undefined);
}

/**
 * Toca uma sequência de kana sorteada (ex.: か + さ + き) juntando o MP3 de cada kana, com uma pausa curta entre eles.
 * Sem acervo, sem Web Audio ou se algum arquivo falhar, fala a sequência inteira com `playJapaneseText`.
 * Toca na velocidade original: a Web Audio desacelera abaixando o tom, o que deixa a voz grave e embolada.
 */
export function playJapaneseSequence(parts: readonly string[], options: SpeechOptions = {}): boolean {
  const joined = parts.join('');
  const urls = sequenceUrls(parts);
  const context = urls && getAudioContext();
  if (!urls || !context) return playJapaneseText(joined, options);
  const volume = Math.min(1, Math.max(0, (options.volume ?? 1) * voiceVolume()));
  stopJapaneseAudio();
  if (volume <= 0) return true;
  // Precisa ser chamado dentro do toque (iPhone); o agendamento pode vir depois, com o contexto já liberado.
  try { void context.resume?.(); } catch {}
  const token = sequenceToken;
  Promise.all(urls.map((url) => decodeUrl(context, url))).then((buffers) => {
    if (token !== sequenceToken) return;
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.connect(context.destination);
    let at = context.currentTime + 0.02;
    sequenceSources = buffers.map((buffer) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      const start = Math.min(TRIM_START_S, buffer.duration / 4);
      const length = Math.max(0.05, buffer.duration - start - TRIM_END_S);
      source.start(at, start, length);
      at += length + SEQUENCE_GAP_S;
      return source;
    });
  }).catch(() => {
    if (token === sequenceToken) speakNative(sanitizeToJapaneseKana(joined), options.rate ?? 0.85, options.pitch ?? 1, volume);
  });
  return true;
}

/** Para qualquer pronúncia em andamento (fala nativa, MP3 e sequência de kana). */
export function stopJapaneseAudio(): void {
  sequenceToken++;
  for (const source of sequenceSources) { try { source.stop(); } catch {} }
  sequenceSources = [];
  clearWatchdog();
  if (isSpeechSupported()) cancelSpeechIfBusy();
  if (remoteAudio) {
    try { remoteAudio.pause(); } catch {}
    remoteAudio = null;
  }
}

function canPlayRemote(): boolean {
  return typeof window !== 'undefined' && typeof window.Audio === 'function';
}

/**
 * Toca um MP3 (acervo pré-gerado ou rota do servidor), reaproveitando o elemento já pré-carregado daquela URL.
 * `onFail` roda uma vez se o arquivo não existir ou não puder ser lido, e só se ele ainda for o som atual.
 */
function playAudioUrl(url: string, rate: number, volume: number, onFail?: () => void): boolean {
  if (!canPlayRemote()) return false;
  try {
    if (remoteAudio) { try { remoteAudio.pause(); } catch {} }
    const ready = preloaded.get(url);
    // O pré-carregamento já falhou (ex.: arquivo que não existe no acervo): o evento de erro já passou.
    if (ready?.error) {
      preloaded.delete(url);
      if (onFail) { remoteAudio = null; onFail(); return true; }
    }
    const audio = ready && !ready.error ? ready : new window.Audio(url);
    if (audio === ready) { try { audio.currentTime = 0; } catch {} }
    audio.playbackRate = Math.min(1, Math.max(0.5, rate));
    audio.volume = Math.min(1, Math.max(0, volume));
    remoteAudio = audio;
    let failed = false;
    const fail = () => {
      if (failed || !onFail) return;
      failed = true;
      preloaded.delete(url);
      if (remoteAudio === audio) { remoteAudio = null; onFail(); }
    };
    if (onFail && typeof audio.addEventListener === 'function') audio.addEventListener('error', fail, { once: true });
    const played = audio.play();
    if (played && typeof played.catch === 'function') {
      played.catch((err: unknown) => {
        if (!onFail) console.warn('[Audio] Falha ao tocar o áudio:', err);
        else if (audio.error) fail();
      });
    }
    return true;
  } catch (err) {
    console.warn('[Audio] Falha ao tocar o áudio:', err);
    return false;
  }
}

/** Toca a pronúncia pelo áudio do servidor (`/api/audio/tts`). */
export function playRemoteJapanese(kanaText: string, rate = 1, volume = voiceVolume()): boolean {
  return playAudioUrl(ttsUrl(kanaText), rate, volume);
}

function preloadUrl(url: string) {
  if (preloaded.has(url)) return;
  try {
    const audio = new window.Audio(url);
    audio.preload = 'auto';
    if (typeof audio.load === 'function') audio.load();
    if (preloaded.size >= MAX_PRELOADED) preloaded.delete(preloaded.keys().next().value as string);
    preloaded.set(url, audio);
  } catch {}
}

/**
 * Baixa antes o áudio de um texto para que tocar depois seja instantâneo: o elemento de áudio já fica carregado e o
 * arquivo fica no cache do navegador. Com o acervo pré-gerado configurado, sempre baixa o MP3 dele. Sem acervo, só
 * baixa o áudio da rota quando o navegador não tem voz japonesa (a voz nativa não tem como ser pré-carregada).
 */
export function preloadJapaneseText(text: string): void {
  if (typeof text !== 'string' || !text.trim()) return;
  if (!canPlayRemote() || voiceVolume() <= 0) return;
  const kana = sanitizeToJapaneseKana(text.trim());
  const archived = archiveUrl(kana);
  if (archived) return preloadUrl(archived);
  if (isSpeechSupported() && getBestJapaneseVoice()) return;
  preloadUrl(ttsUrl(kana));
}

async function fetchAudio(url: string, signal?: AbortSignal): Promise<boolean> {
  const response = await fetch(url, {signal: signal ?? AbortSignal.timeout(8000)});
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) return false;
  return (await response.arrayBuffer()).byteLength > 0;
}

/** Confirms that a pronunciation source is available before entering an audio-only match. */
export async function prepareJapaneseText(text: string, signal?: AbortSignal): Promise<void> {
  if (!text.trim() || voiceVolume() <= 0) throw new Error('Ative a voz e aumente o volume nas configurações de áudio.');
  const kana = sanitizeToJapaneseKana(text.trim());
  const archived = canPlayRemote() ? archiveUrl(kana) : null;
  if (archived && await fetchAudio(archived, signal).catch(() => false)) return;
  if (isSpeechSupported() && getBestJapaneseVoice()) return;
  if (!canPlayRemote()) throw new Error('Este navegador não consegue reproduzir a pronúncia.');
  const response = await fetch(ttsUrl(kana), {signal: signal ?? AbortSignal.timeout(8000)});
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error('Não foi possível carregar a pronúncia. Tente novamente.');
  if (!(await response.arrayBuffer()).byteLength) throw new Error('A pronúncia recebida está vazia. Tente novamente.');
}

/**
 * Reproduz o texto em japonês com velocidade calibrada para aprendizagem.
 * Cancela qualquer fala anterior imediatamente para evitar filas de áudio indesejadas.
 * Ordem: MP3 pré-gerado do acervo (`NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL`, VOICEVOX); se não houver
 * acervo ou o arquivo faltar, a voz japonesa do navegador; sem ela (ou se a fala falhar ou não começar), o áudio
 * gerado na rota do servidor.
 *
 * @param text Caractere ou palavra em japonês a ser vocalizada.
 * @param options Taxa de fala (rate, padrão 0.85), tom (pitch, padrão 1.0) e volume.
 * @returns boolean indicando se a reprodução foi iniciada.
 */
export function playJapaneseText(text: string, options: SpeechOptions = {}): boolean {
  if (typeof text !== 'string') return false;

  const trimmed = text.trim();
  if (!trimmed) return false;

  // Converte para kana fonético se for romaji
  const phoneticText = sanitizeToJapaneseKana(trimmed);
  const rate = options.rate ?? 0.85;
  // Volume da voz escolhido no perfil (separado dos efeitos), multiplicado pelo pedido da tela.
  const volume = Math.min(1, Math.max(0, (options.volume ?? 1) * voiceVolume()));

  stopJapaneseAudio();
  // Voz desligada (ou no zero): fica em silêncio de propósito; não é falha do navegador.
  if (volume <= 0) return true;

  const pitch = options.pitch ?? 1.0;
  // 1. MP3 pré-gerado (mesma voz em todo navegador, pré-carregável). Se o arquivo não existir, cai na voz do navegador.
  // Toca na velocidade original da gravação: a voz já foi gerada num ritmo de estudo e desacelerar distorce.
  const archived = canPlayRemote() ? archiveUrl(phoneticText) : null;
  if (archived) return playAudioUrl(archived, 1, volume, () => { speakNative(phoneticText, rate, pitch, volume); });
  return speakNative(phoneticText, rate, pitch, volume);
}

/** Fala com a voz japonesa do navegador; sem ela (ou se falhar ou não começar), toca o áudio da rota do servidor. */
function speakNative(phoneticText: string, rate: number, pitch: number, volume: number): boolean {
  const voice = getBestJapaneseVoice();
  // Sem voz japonesa o navegador lê o kana com a voz padrão (portuguesa/inglesa), que fica muda.
  if (!isSpeechSupported() || !voice) return playRemoteJapanese(phoneticText, rate, volume);

  try {
    // Em JSDOM ou testes sem construtor completo
    const UtteranceConstructor =
      typeof window.SpeechSynthesisUtterance !== 'undefined'
        ? window.SpeechSynthesisUtterance
        : class {
            text = '';
            lang = '';
            rate = 1;
            pitch = 1;
            volume = 1;
            voice: SpeechSynthesisVoice | null = null;
            onstart: (() => void) | null = null;
            onerror: ((e: { error?: string }) => void) | null = null;
            constructor(t?: string) {
              if (t) this.text = t;
            }
          };

    const utterance = new UtteranceConstructor(phoneticText);
    utterance.lang = 'ja-JP';
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    utterance.voice = voice;

    let started = false;
    let fellBack = false;
    const fallBack = () => {
      if (started || fellBack) return;
      fellBack = true;
      clearWatchdog();
      cancelSpeechIfBusy();
      playRemoteJapanese(phoneticText, rate, volume);
    };
    utterance.onstart = () => { started = true; clearWatchdog(); };
    utterance.onerror = (event: { error?: string }) => {
      // "interrupted"/"canceled" vêm do nosso próprio cancel() ao tocar outro som.
      if (event?.error === 'interrupted' || event?.error === 'canceled') return;
      fallBack();
    };
    speechWatchdog = setTimeout(fallBack, SPEECH_START_TIMEOUT_MS);

    window.speechSynthesis.speak(utterance as unknown as SpeechSynthesisUtterance);
    return true;
  } catch (err) {
    console.warn('[Audio] Falha ao reproduzir fala via Web Speech API:', err);
    clearWatchdog();
    return playRemoteJapanese(phoneticText, rate, volume);
  }
}
