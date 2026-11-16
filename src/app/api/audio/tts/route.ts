import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { normalizeTtsText } from '@/lib/audio/tts-text';
import { audioArchiveBase, audioFilePath } from '@/lib/audio/audio-file';

/**
 * Áudio da pronúncia gerado no servidor. É a alternativa para navegadores sem voz japonesa
 * no `speechSynthesis` (Brave, Opera e Firefox costumam não ter "Google 日本語" nem as vozes
 * online do Edge; num Windows sem o pacote de voz japonês eles ficam mudos).
 */
export const runtime = 'nodejs';

const UPSTREAM = 'https://translate.google.com/translate_tts';
const noStore = { 'Cache-Control': 'no-store' };

// Cache pequeno na memória do processo: o curso repete muito os mesmos caracteres e palavras.
const MAX_CACHED = 400;
const cache = new Map<string, ArrayBuffer>();

// Limite simples por conta: 120 pedidos por minuto.
const WINDOW_MS = 60_000, MAX_REQUESTS = 120;
const hits = new Map<string, number[]>();

function allow(userId: string, now: number): boolean {
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) { hits.set(userId, recent); return false; }
  recent.push(now);
  hits.set(userId, recent);
  return true;
}

async function fetchAudio(url: string): Promise<ArrayBuffer> {
  const upstream = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (NihongoClimb pronunciation)' },
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  const type = upstream.headers.get('content-type') ?? '';
  if (!upstream.ok || !type.includes('audio')) throw new Error(`upstream ${upstream.status} ${type}`);
  const body = await upstream.arrayBuffer();
  if (!body.byteLength) throw new Error('upstream vazio');
  return body;
}

function audioResponse(body: ArrayBuffer) {
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(body.byteLength),
      'Cache-Control': 'private, max-age=2592000, immutable',
    },
  });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers: noStore });

  const text = normalizeTtsText(new URL(request.url).searchParams.get('text'));
  if (!text) return NextResponse.json({ error: 'Texto inválido.' }, { status: 400, headers: noStore });

  const cached = cache.get(text);
  if (cached) return audioResponse(cached);

  if (!allow(user.id, Date.now())) {
    return NextResponse.json({ error: 'Muitos pedidos de áudio. Aguarde um pouco.' }, { status: 429, headers: noStore });
  }

  try {
    // Acervo pré-gerado (VOICEVOX, voz padrão; ver docs/AUDIO.md). Nomes imutáveis: SHA-256 do texto normalizado.
    // Texto sem arquivo no acervo (ex.: sequências sorteadas de kana) cai no Google Tradutor.
    const archive = audioArchiveBase();
    const body = (archive ? await fetchAudio(`${archive}/${audioFilePath(text, undefined)}`).catch(() => null) : null)
      ?? await fetchAudio(`${UPSTREAM}?ie=UTF-8&tl=ja&client=tw-ob&q=${encodeURIComponent(text)}`);
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string);
    cache.set(text, body);
    return audioResponse(body);
  } catch (error) {
    console.warn('[TTS] Falha ao gerar áudio:', error);
    return NextResponse.json({ error: 'Áudio indisponível no momento.' }, { status: 502, headers: noStore });
  }
}
