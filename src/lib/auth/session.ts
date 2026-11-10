import crypto from 'crypto';
import { SessionUser } from '@/types';
import { validatePassword as validatePasswordInput, validateUsername as validateUsernameInput } from './validation';

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    throw new Error('AUTH_SECRET deve ter ao menos 32 caracteres em produção.');
  }
  return secret || 'local-development-only-secret-32-characters';
}
const SESSION_COOKIE_NAME = 'nihongo_session';
const configuredAge = Number(process.env.SESSION_MAX_AGE ?? 2592000);
const SESSION_MAX_AGE = Number.isSafeInteger(configuredAge) && configuredAge > 0 && configuredAge <= 2592000 ? configuredAge : 2592000;

export const validateUsername = validateUsernameInput;

export const validatePassword = validatePasswordInput;

export function getInternalEmail(username: string): string {
  const sanitized = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  return `${sanitized}@nihongo.local`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const hashes = storedHash.split('||');
    for (const h of hashes) {
      const [salt, key] = h.split(':');
      if (!salt || !key) continue;
      const keyBuffer = Buffer.from(key, 'hex');
      const derivedKey = crypto.scryptSync(password, salt, 64);
      if (keyBuffer.length === derivedKey.length && crypto.timingSafeEqual(keyBuffer, derivedKey)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export interface SessionPayload {
  user: SessionUser;
  sid: string;
  v: 2;
  iat: number;
  exp: number;
}

export function createSessionToken(user: SessionUser, sid = crypto.randomUUID()): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    user,
    sid,
    v: 2,
    iat: now,
    exp: now + SESSION_MAX_AGE,
  };
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', authSecret())
    .update(payloadBase64)
    .digest('base64url');

  return `${payloadBase64}.${signature}`;
}

export function readSessionToken(token: string | undefined): SessionPayload | null {
  if (!token || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadBase64, signature] = parts;
  const expectedSignature = crypto
    .createHmac('sha256', authSecret())
    .update(payloadBase64)
    .digest('base64url');

  try {
    const isSignatureValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
    if (!isSignatureValid) return null;

    const payloadJson = Buffer.from(payloadBase64, 'base64url').toString('utf8');
    const payload: SessionPayload = JSON.parse(payloadJson);

    const now = Math.floor(Date.now() / 1000);
    if (payload.v !== 2 || typeof payload.sid !== 'string' || !/^[a-f0-9-]{36}$/i.test(payload.sid) || !Number.isSafeInteger(payload.iat) || payload.iat > now + 60 || !Number.isSafeInteger(payload.exp) || payload.exp <= now || payload.exp <= payload.iat || !payload.user?.id || !payload.user?.username) {
      return null; // Expired
    }

    return payload;
  } catch {
    return null;
  }
}

export { SESSION_COOKIE_NAME, SESSION_MAX_AGE };
export const verifySessionToken = (token: string | undefined): SessionUser | null => readSessionToken(token)?.user ?? null;
