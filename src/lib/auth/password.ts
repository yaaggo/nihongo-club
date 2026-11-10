import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { RequestError } from '@/lib/http/request';

const MAX_ACTIVE = 4, MAX_WAITING = 16;
let active = 0;
const waiting: (() => void)[] = [];

async function derive(password: string, salt: string): Promise<Buffer> {
  if (active >= MAX_ACTIVE) {
    if (waiting.length >= MAX_WAITING) throw new RequestError('Autenticação ocupada. Tente novamente em instantes.', 503, { 'Retry-After': '2' });
    await new Promise<void>(resolve => waiting.push(resolve));
  } else active++;
  try {
    return await new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key)));
  } finally {
    const next = waiting.shift();
    if (next) next(); else active--;
  }
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt)).toString('hex')}`;
}

const DUMMY = '00000000000000000000000000000000:' + '0'.repeat(128);
export async function verifyPasswordAsync(password: string, storedHash = DUMMY): Promise<boolean> {
  for (const hash of storedHash.split('||').slice(0, 5)) {
    const [salt, key] = hash.split(':');
    if (!salt || !/^[a-f0-9]{128}$/i.test(key ?? '')) continue;
    const derived = await derive(password, salt);
    if (timingSafeEqual(Buffer.from(key, 'hex'), derived)) return true;
  }
  return false;
}
