// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeTtsText } from '@/lib/audio/tts-text';

const current = vi.hoisted(() => ({ user: null as null | { id: string; username: string } }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => current.user }));
import { GET } from '../route';

const get = (text: string) => GET(new Request(`http://localhost/api/audio/tts?text=${encodeURIComponent(text)}`));
const mp3 = () => new Response(new Uint8Array([0xff, 0xf3, 1, 2]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });

beforeEach(() => { current.user = { id: `u_${Math.random()}`, username: 'aluno' }; });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs();vi.restoreAllMocks(); });

describe('normalizeTtsText', () => {
  it('aceita kana, kanji e frases curtas', () => {
    expect(normalizeTtsText('  あ ')).toBe('あ');
    expect(normalizeTtsText('ひゃくえんです。')).toBe('ひゃくえんです。');
    expect(normalizeTtsText('日本語')).toBe('日本語');
  });
  it('recusa texto que não é japonês, vazio ou longo demais', () => {
    expect(normalizeTtsText('hello')).toBeNull();
    expect(normalizeTtsText('あ <script>')).toBeNull();
    expect(normalizeTtsText('')).toBeNull();
    expect(normalizeTtsText('あ'.repeat(121))).toBeNull();
    expect(normalizeTtsText(null)).toBeNull();
  });
});

describe('GET /api/audio/tts', () => {
  it('uses the pre-generated archive when configured, and falls back to Google when the file is missing',async()=>{
    vi.stubEnv('NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL','https://recordings.example.com/ja/');
    const fetchMock=vi.fn(async()=>mp3());vi.stubGlobal('fetch',fetchMock);
    expect((await get('音声')).status).toBe(200);
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toMatch(/^https:\/\/recordings\.example\.com\/ja\/tsumugi\/[a-f0-9]{64}\.mp3$/);
    const missing=vi.fn(async(url:string)=>url.startsWith('https://recordings')?new Response('no',{status:404}):mp3());vi.stubGlobal('fetch',missing);
    expect((await get('音読')).status).toBe(200);
    expect((missing.mock.calls[1] as unknown[])[0]).toContain('translate.google.com');
  });
  it('exige login', async () => {
    current.user = null;
    expect((await get('あ')).status).toBe(401);
  });
  it('recusa texto inválido sem chamar o serviço de voz', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await get('hello world')).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('devolve o mp3 em japonês e guarda em cache', async () => {
    const fetchMock = vi.fn(async () => mp3());
    vi.stubGlobal('fetch', fetchMock);
    const first = await get('かお');
    expect(first.status).toBe(200);
    expect(first.headers.get('content-type')).toBe('audio/mpeg');
    expect((await first.arrayBuffer()).byteLength).toBe(4);
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('tl=ja');
    expect(url).toContain(encodeURIComponent('かお'));
    expect((await get('かお')).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('responde 502 quando o serviço de voz falha', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response('erro', { status: 503, headers: { 'content-type': 'text/html' } })));
    expect((await get('そら')).status).toBe(502);
  });
});
