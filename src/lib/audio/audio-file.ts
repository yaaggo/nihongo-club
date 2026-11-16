/**
 * Endereço do MP3 pré-gerado (VOICEVOX) de um texto japonês. O caminho é a pasta da voz + o SHA-256 do texto
 * normalizado por `normalizeTtsText`, o mesmo que a rota `/api/audio/tts` usa no acervo. O hash é síncrono de
 * propósito: o áudio precisa começar dentro do próprio toque (o iPhone recusa `play()` depois de um `await`).
 */
import { normalizeTtsText } from './tts-text';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 em hexadecimal do texto em UTF-8. */
export function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLength = bytes.length * 8;
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);

  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
}

/**
 * Vozes do acervo (VOICEVOX). Cada personagem tem a própria pasta: trocar de personagem cria uma pasta nova, e os
 * arquivos imutáveis em cache nos aparelhos nunca se misturam. `speaker` é o id do estilo no VOICEVOX. A licença
 * exige o crédito "VOICEVOX:<personagem>" visível no app (está em Editar perfil → Sons).
 */
export const ARCHIVE_VOICES = [
  { id: 'feminina', label: 'Feminina', folder: 'tsumugi', speaker: 8, credit: 'VOICEVOX:春日部つむぎ' },
  { id: 'masculina', label: 'Masculina', folder: 'ryusei', speaker: 13, credit: 'VOICEVOX:青山龍星' },
] as const;
export type ArchiveVoiceId = (typeof ARCHIVE_VOICES)[number]['id'];
export const DEFAULT_ARCHIVE_VOICE: ArchiveVoiceId = 'masculina';

export function archiveVoice(id: string | undefined) {
  return ARCHIVE_VOICES.find((voice) => voice.id === id) ?? ARCHIVE_VOICES.find((voice) => voice.id === DEFAULT_ARCHIVE_VOICE)!;
}

/** Pasta pública com os MP3 pré-gerados (sem barra no fim), ou `null` quando o acervo não está configurado. */
export function audioArchiveBase(): string | null {
  const base = process.env.NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL;
  return base && base.startsWith('https://') ? base.replace(/\/$/, '') : null;
}

/** Nome do arquivo de um texto já normalizado. */
export function audioFileName(normalizedText: string): string {
  return `${sha256Hex(normalizedText)}.mp3`;
}

/** Caminho do arquivo dentro do acervo: pasta da voz + nome. */
export function audioFilePath(normalizedText: string, voiceId: string | undefined): string {
  return `${archiveVoice(voiceId).folder}/${audioFileName(normalizedText)}`;
}

/** URL do MP3 pré-gerado de um texto em kana na voz pedida, ou `null` sem acervo ou com texto que a voz não fala. */
export function archiveAudioUrl(kanaText: string, voiceId: string | undefined = DEFAULT_ARCHIVE_VOICE): string | null {
  const base = audioArchiveBase();
  const text = normalizeTtsText(kanaText);
  return base && text ? `${base}/${audioFilePath(text, voiceId)}` : null;
}
