#!/usr/bin/env node
/**
 * Gera um MP3 para cada texto japonês que o app fala e envia ao bucket público `japanese-audio` do Supabase Storage.
 * Só gera o que ainda não existe no bucket, então pode rodar de novo sempre que entrar conteúdo novo.
 * Detalhes e passo a passo em docs/AUDIO.md.
 *
 * Voz: VOICEVOX no computador (grátis; http://127.0.0.1:50021), convertida para MP3 pelo ffmpeg. Se o VOICEVOX não estiver
 * aberto, o script liga o motor dele sem janela (vv-engine/run.exe) só quando falta áudio, e desliga no fim.
 * Roda sozinho antes de cada `git push` (.githooks/pre-push).
 *   npm run audio:generate -- --list-speakers   # lista as vozes do VOICEVOX e o número (id) de cada estilo
 *   npm run audio:generate -- --dry-run         # só conta textos e caracteres (não gera nem envia nada)
 *   npm run audio:generate -- --sample=こんにちは # gera só uma amostra em scripts/.audio-sample.mp3 para ouvir
 *   npm run audio:generate                      # gera e envia o que falta
 *
 * As vozes (personagem, id do estilo e pasta) ficam em ARCHIVE_VOICES (src/lib/audio/audio-file.ts); `--voice=feminina`
 * gera só uma delas. Lê do .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 * Opcionais: VOICEVOX_URL (padrão http://127.0.0.1:50021), FFMPEG_PATH (padrão `ffmpeg`), VOICEVOX_SPEAKER (só para
 * `--sample`, testar outra voz).
 * Para usar o Azure no lugar do VOICEVOX: `--engine=azure` com AZURE_SPEECH_KEY e AZURE_SPEECH_REGION.
 */
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { createJiti } from 'jiti';
import { createClient } from '@supabase/supabase-js';

// Erros esperados (VOICEVOX fechado, variável faltando) aparecem só com a mensagem, sem o rastro da pilha.
process.on('uncaughtException', (error) => { console.error(`Erro: ${error instanceof Error ? error.message : error}`); process.exit(1); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUCKET = 'japanese-audio';
const VOICE = 'ja-JP-NanamiNeural'; // só com --engine=azure
const FORMAT = 'audio-24khz-48kbitrate-mono-mp3';
const CONCURRENCY = 4;
const dryRun = process.argv.includes('--dry-run');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const engine = arg('engine') ?? 'voicevox';

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnvFile(path.join(root, '.env.local'));

const jiti = createJiti(import.meta.url, { alias: { '@': path.join(root, 'src') } });
const { staticSpokenTexts, collectSpokenTexts } = await jiti.import(path.join(root, 'src/lib/audio/spoken-texts.ts'));
const { audioFilePath, ARCHIVE_VOICES } = await jiti.import(path.join(root, 'src/lib/audio/audio-file.ts'));

const VOICEVOX_URL = (process.env.VOICEVOX_URL || 'http://127.0.0.1:50021').replace(/\/$/, '');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';

// Motor do VOICEVOX (o programa sem janela que fala). Se ninguém o abriu, o script liga sozinho e desliga no fim.
let engineProcess = null;
const ENGINE_CANDIDATES = [
  process.env.VOICEVOX_ENGINE_PATH,
  path.join(os.homedir(), 'Desktop', 'VOICEVOX', 'vv-engine', 'run.exe'),
  path.join(os.homedir(), 'OneDrive', 'Desktop', 'VOICEVOX', 'vv-engine', 'run.exe'),
  path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'VOICEVOX', 'vv-engine', 'run.exe'),
].filter(Boolean);

async function engineIsUp() {
  return fetch(`${VOICEVOX_URL}/version`, { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false);
}

async function ensureEngine() {
  if (await engineIsUp()) return;
  const exe = ENGINE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!exe) throw new Error(`VOICEVOX não está aberto e o motor não foi encontrado. Abra o VOICEVOX ou defina VOICEVOX_ENGINE_PATH (caminho do vv-engine/run.exe). Procurado em: ${ENGINE_CANDIDATES.join(', ')}`);
  const port = new URL(VOICEVOX_URL).port || '50021';
  console.log('Ligando o motor do VOICEVOX em segundo plano...');
  engineProcess = spawn(exe, ['--host', '127.0.0.1', '--port', port], { cwd: path.dirname(exe), stdio: 'ignore', windowsHide: true });
  engineProcess.on('error', () => undefined);
  for (let waited = 0; waited < 120; waited++) {
    if (await engineIsUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  stopEngine();
  throw new Error('O motor do VOICEVOX não respondeu em 2 minutos.');
}

function stopEngine() {
  if (!engineProcess) return;
  try { engineProcess.kill(); } catch {}
  engineProcess = null;
}
process.on('exit', stopEngine);

async function voicevox(pathAndQuery, init, attempt = 1) {
  let response;
  try {
    // Na primeira vez de cada voz o VOICEVOX carrega o modelo e pode demorar ou recusar a conexão por um instante.
    response = await fetch(`${VOICEVOX_URL}${pathAndQuery}`, { ...init, signal: AbortSignal.timeout(120000) });
  } catch (error) {
    if (attempt < 4) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      return voicevox(pathAndQuery, init, attempt + 1);
    }
    const cause = error instanceof Error ? (error.cause?.code ?? error.name) : String(error);
    throw new Error(`VOICEVOX não respondeu em ${VOICEVOX_URL} (${cause}). Abra o VOICEVOX e deixe ele aberto enquanto o script roda.`);
  }
  if (!response.ok) throw new Error(`VOICEVOX respondeu ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response;
}

if (process.argv.includes('--list-speakers')) {
  await ensureEngine();
  const speakers = await (await voicevox('/speakers')).json();
  for (const speaker of speakers) console.log(`${speaker.name}: ${speaker.styles.map((style) => `${style.name}=${style.id}`).join(', ')}`);
  console.log('\nPara testar uma voz: VOICEVOX_SPEAKER=<id> npm run audio:generate -- --sample=こんにちは. Para usar no acervo, mude ARCHIVE_VOICES e confira os termos da personagem.');
  process.exit(0);
}


/** WAV → MP3 mono 48 kbps pelo ffmpeg (stdin → stdout). */
function wavToMp3(wav) {
  return new Promise((resolve, reject) => {
    const ff = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '24000', '-codec:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', 'pipe:1']);
    const chunks = [];
    let stderr = '';
    ff.stdout.on('data', (chunk) => chunks.push(chunk));
    ff.stderr.on('data', (chunk) => { stderr += chunk; });
    ff.on('error', () => reject(new Error(`ffmpeg não encontrado (${FFMPEG}). Instale o ffmpeg ou defina FFMPEG_PATH.`)));
    ff.on('close', (code) => code === 0 ? resolve(new Uint8Array(Buffer.concat(chunks))) : reject(new Error(`ffmpeg falhou: ${stderr.slice(0, 200)}`)));
    ff.stdin.end(Buffer.from(wav));
  });
}

async function synthesizeVoicevox(text, speaker = process.env.VOICEVOX_SPEAKER || ARCHIVE_VOICES[0].speaker) {
  const query = await (await voicevox(`/audio_query?speaker=${speaker}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
  // Uma pausa curta no começo e no fim evita cortar a primeira e a última sílaba em alguns aparelhos.
  query.prePhonemeLength = 0.1;
  query.postPhonemeLength = 0.15;
  const wav = await (await voicevox(`/synthesis?speaker=${speaker}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) })).arrayBuffer();
  const mp3 = await wavToMp3(wav);
  if (!mp3.byteLength) throw new Error(`MP3 vazio para "${text}".`);
  return mp3;
}

const sample = arg('sample');
if (sample) {
  await ensureEngine();
  writeFileSync(path.join(root, 'scripts/.audio-sample.mp3'), await synthesizeVoicevox(sample));
  console.log('Amostra salva em scripts/.audio-sample.mp3');
  process.exit(0);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }) : null;

// Conteúdo do repositório + o que está no banco (personagens e palavras criados ou editados pelo admin).
let texts = staticSpokenTexts();
if (supabase) {
  const { data, error } = await supabase.rpc('get_learning_content');
  if (error) console.warn(`Aviso: não deu para ler o conteúdo do banco (${error.message}); seguindo só com o do repositório.`);
  else texts = [...new Set([...texts, ...collectSpokenTexts([data])])].sort();
}
// Um arquivo por texto em cada voz do acervo (pasta da personagem + SHA-256 do texto). --voice=feminina gera só uma.
const onlyVoice = arg('voice');
const voices = ARCHIVE_VOICES.filter((voice) => !onlyVoice || voice.id === onlyVoice);
const files = new Map(voices.flatMap((voice) => texts.map((text) => [audioFilePath(text, voice.id), { text, voice }])));
const totalChars = texts.reduce((sum, text) => sum + [...text].length, 0);
console.log(`${texts.length} textos, ${totalChars} caracteres, em ${voices.length} voz(es): ${voices.map((voice) => `${voice.label} (${voice.credit})`).join(', ')}.`);

if (!supabase) {
  if (dryRun) process.exit(0);
  throw new Error('Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.');
}

async function ensureBucket() {
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (data) return;
  if (dryRun) return;
  const { error } = await supabase.storage.createBucket(BUCKET, { public: true, allowedMimeTypes: ['audio/mpeg'], fileSizeLimit: '1MB' });
  if (error) throw new Error(`Não foi possível criar o bucket ${BUCKET}: ${error.message}`);
  console.log(`Bucket público ${BUCKET} criado.`);
}

async function existingFiles() {
  const names = new Set();
  for (const voice of voices) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.storage.from(BUCKET).list(voice.folder, { limit: 1000, offset });
      if (error) { if (dryRun) return names; throw new Error(`Não foi possível listar o bucket: ${error.message}`); }
      for (const item of data) names.add(`${voice.folder}/${item.name}`);
      if (data.length < 1000) break;
    }
  }
  return names;
}

const escapeXml = (text) => text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

async function synthesizeAzure(text, attempt = 1) {
  const response = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': FORMAT,
      'User-Agent': 'japanese-audio-generator',
    },
    body: `<speak version="1.0" xml:lang="ja-JP"><voice name="${VOICE}">${escapeXml(text)}</voice></speak>`,
    signal: AbortSignal.timeout(20000),
  });
  if ((response.status === 429 || response.status >= 500) && attempt < 6) {
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    return synthesizeAzure(text, attempt + 1);
  }
  if (!response.ok) throw new Error(`Azure respondeu ${response.status} para "${text}": ${(await response.text()).slice(0, 200)}`);
  const body = new Uint8Array(await response.arrayBuffer());
  if (!body.byteLength) throw new Error(`Azure devolveu áudio vazio para "${text}".`);
  return body;
}

await ensureBucket();
const existing = await existingFiles();
const missing = [...files].filter(([name]) => !existing.has(name));
const missingChars = missing.reduce((sum, [, { text }]) => sum + [...text].length, 0);
console.log(`${existing.size} já no bucket; faltam ${missing.length} (${missingChars} caracteres a gerar).`);
console.log(`URL do acervo: ${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}`);
if (dryRun || !missing.length) process.exit(0);

if (engine === 'azure' && (!process.env.AZURE_SPEECH_KEY || !process.env.AZURE_SPEECH_REGION)) {
  throw new Error('Defina AZURE_SPEECH_KEY e AZURE_SPEECH_REGION no .env.local.');
}
const synthesize = (text, voice) => engine === 'azure' ? synthesizeAzure(text) : synthesizeVoicevox(text, voice.speaker);
// O VOICEVOX usa o processador do próprio computador: dois pedidos por vez já o deixam ocupado.
const workers = engine === 'azure' ? CONCURRENCY : 2;
if (engine !== 'azure') {
  await ensureEngine();
  for (const voice of voices) await synthesizeVoicevox('あ', voice.speaker); // falha logo se a voz ou o ffmpeg não estiverem prontos
}

let done = 0, failed = 0;
const queue = [...missing];
await Promise.all(Array.from({ length: workers }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, { text, voice }] = next;
    try {
      const audio = await synthesize(text, voice);
      const { error } = await supabase.storage.from(BUCKET).upload(name, audio, { contentType: 'audio/mpeg', cacheControl: '31536000', upsert: false });
      if (error && !/exists/i.test(error.message)) throw new Error(`envio de "${text}" (${voice.label}): ${error.message}`);
      done++;
      if (done % 50 === 0) console.log(`${done}/${missing.length} gerados...`);
    } catch (err) {
      failed++;
      console.error(`Falhou: ${err instanceof Error ? err.message : err}`);
    }
  }
}));
console.log(`Pronto: ${done} gerados e enviados, ${failed} falharam.`);
stopEngine();
if (failed) process.exit(1);
