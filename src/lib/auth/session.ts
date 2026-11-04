import crypto from 'crypto';
import { SessionUser } from '@/types';

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    throw new Error('AUTH_SECRET deve ter ao menos 32 caracteres em produção.');
  }
  return secret || 'local-development-only-secret-32-characters';
}
const SESSION_COOKIE_NAME = 'nihongo_session';
const SESSION_MAX_AGE = parseInt(process.env.SESSION_MAX_AGE || '2592000', 10); // 30 days default

export function validateUsername(username: string): { valid: boolean; error?: string } {
  if (!username || typeof username !== 'string') {
    return { valid: false, error: 'O nome de usuário é obrigatório.' };
  }
  const trimmed = username.trim();
  if (trimmed.length < 3) {
    return { valid: false, error: 'O nome de usuário deve ter no mínimo 3 caracteres.' };
  }
  if (trimmed.length > 20) {
    return { valid: false, error: 'O nome de usuário deve ter no máximo 20 caracteres.' };
  }
  // Alphanumeric and underscores only
  const usernameRegex = /^[a-zA-Z0-9_]+$/;
  if (!usernameRegex.test(trimmed)) {
    return { valid: false, error: 'O nome de usuário pode conter apenas letras, números e underline (_).' };
  }
  return { valid: true };
}

export function validatePassword(password: string, confirmPassword?: string): { valid: boolean; error?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'A senha é obrigatória.' };
  }
  if (password.length < 6) {
    return { valid: false, error: 'A senha deve conter pelo menos 6 caracteres.' };
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return { valid: false, error: 'As senhas não coincidem.' };
  }
  return { valid: true };
}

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

interface SessionPayload {
  user: SessionUser;
  iat: number;
  exp: number;
}

export function createSessionToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    user,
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

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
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
    if (!Number.isFinite(payload.exp) || payload.exp <= now || !payload.user?.id || !payload.user?.username) {
      return null; // Expired
    }

    return payload.user;
  } catch {
    return null;
  }
}

export { SESSION_COOKIE_NAME, SESSION_MAX_AGE };
