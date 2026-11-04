import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('Informe a pasta original dos ranks.');
const destination = path.resolve('public/images/ranks');
await mkdir(destination, { recursive: true });
const manifest = [];
for (const name of await readdir(source)) {
  const match = name.match(/^(bronze|prata|ouro|platina|diamante|mestre|nippon)_n\d_divisao_0([123])\.png$/);
  if (!match) continue;
  const input = path.join(source, name);
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = 0, bottom = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] < 24) continue;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const output = `${match[1]}-${match[2]}.webp`;
  await sharp(input).extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(280, 280, { fit: 'contain', background: '#00000000' })
    .extend({ top: 20, bottom: 20, left: 20, right: 20, background: '#00000000' })
    .webp({ quality: 88, alphaQuality: 100 }).toFile(path.join(destination, output));
  manifest.push({ original: name, output, crop: { left, top, right, bottom } });
}
if (manifest.length !== 21) throw new Error(`Esperados 21 ranks; encontrados ${manifest.length}.`);
await writeFile(path.join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`21 ranks normalizados em ${destination}; originais preservados.`);
