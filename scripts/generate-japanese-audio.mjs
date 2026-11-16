#!/usr/bin/env node
/**
 * Gera um MP3 (Azure, voz ja-JP-NanamiNeural) para cada texto japonês que o app fala e envia ao bucket público
 * `japanese-audio` do Supabase Storage. Só gera o que ainda não existe no bucket, então pode rodar de novo sempre
 * que entrar conteúdo novo. Detalhes e passo a passo em docs/AUDIO.md.
 *
 *   npm run audio:generate -- --dry-run   # só conta textos e caracteres (não chama o Azure nem envia nada)
 *   npm run audio:generate                # gera e envia o que falta
 *
 * Lê do .env.local: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createJiti } from 'jiti';
import { createClient } from '@supabase/supabase-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUCKET = 'japanese-audio';
const VOICE = 'ja-JP-NanamiNeural';
const FORMAT = 'audio-24khz-48kbitrate-mono-mp3';
const CONCURRENCY = 4;
const dryRun = process.argv.includes('--dry-run');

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
const { audioFileName } = await jiti.import(path.join(root, 'src/lib/audio/audio-file.ts'));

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
const files = new Map(texts.map((text) => [audioFileName(text), text]));
const totalChars = texts.reduce((sum, text) => sum + [...text].length, 0);
console.log(`${texts.length} textos, ${totalChars} caracteres no total.`);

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
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list('', { limit: 1000, offset });
    if (error) { if (dryRun) return names; throw new Error(`Não foi possível listar o bucket: ${error.message}`); }
    for (const item of data) names.add(item.name);
    if (data.length < 1000) return names;
  }
}

const escapeXml = (text) => text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

async function synthesize(text, attempt = 1) {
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
    return synthesize(text, attempt + 1);
  }
  if (!response.ok) throw new Error(`Azure respondeu ${response.status} para "${text}": ${(await response.text()).slice(0, 200)}`);
  const body = new Uint8Array(await response.arrayBuffer());
  if (!body.byteLength) throw new Error(`Azure devolveu áudio vazio para "${text}".`);
  return body;
}

await ensureBucket();
const existing = await existingFiles();
const missing = [...files].filter(([name]) => !existing.has(name));
const missingChars = missing.reduce((sum, [, text]) => sum + [...text].length, 0);
console.log(`${existing.size} já no bucket; faltam ${missing.length} (${missingChars} caracteres a gerar).`);
console.log(`URL do acervo: ${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}`);
if (dryRun || !missing.length) process.exit(0);

if (!process.env.AZURE_SPEECH_KEY || !process.env.AZURE_SPEECH_REGION) {
  throw new Error('Defina AZURE_SPEECH_KEY e AZURE_SPEECH_REGION no .env.local.');
}

let done = 0, failed = 0;
const queue = [...missing];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, text] = next;
    try {
      const audio = await synthesize(text);
      const { error } = await supabase.storage.from(BUCKET).upload(name, audio, { contentType: 'audio/mpeg', cacheControl: '31536000', upsert: false });
      if (error && !/exists/i.test(error.message)) throw new Error(`envio de "${text}": ${error.message}`);
      done++;
      if (done % 50 === 0) console.log(`${done}/${missing.length} gerados...`);
    } catch (err) {
      failed++;
      console.error(`Falhou: ${err instanceof Error ? err.message : err}`);
    }
  }
}));
console.log(`Pronto: ${done} gerados e enviados, ${failed} falharam.`);
if (failed) process.exit(1);
