import { createHmac } from 'node:crypto';
import { supabase } from '@/lib/db/client';
import { authSecret } from './session';
import { RequestError } from '@/lib/http/request';

type Bucket = { hits: number; expires: number };
const memory = globalThis as typeof globalThis & { __nihongoAuthLimits?: Map<string, Bucket> };
const local = () => memory.__nihongoAuthLimits ??= new Map();

export async function takeRateLimit(scope: string, identity: string, limit: number, windowSeconds: number): Promise<void> {
  const key = createHmac('sha256', authSecret()).update(`${scope}:${identity}`).digest('hex');
  let allowed: boolean, retryAfter: number;
  if (supabase) {
    const { data, error } = await supabase.rpc('take_auth_rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
    if (error || !data) throw new RequestError('Autenticação temporariamente indisponível.', 503);
    ({ allowed, retryAfter } = data as { allowed: boolean; retryAfter: number });
  } else {
    const now = Date.now();
    for (const [id, value] of local()) if (value.expires <= now) local().delete(id);
    const bucket = local().get(key) ?? { hits: 0, expires: now + windowSeconds * 1000 };
    bucket.hits++;
    local().set(key, bucket);
    allowed = bucket.hits <= limit;
    retryAfter = Math.max(1, Math.ceil((bucket.expires - now) / 1000));
  }
  if (!allowed) throw new RequestError('Muitas tentativas. Aguarde alguns minutos e tente de novo.', 429, { 'Retry-After': String(retryAfter) });
}

export async function limitAuthRequest(request: Request, action: 'login' | 'register', username: string): Promise<void> {
  // Vercel overwrites this header. Do not trust arbitrary forwarded headers on other hosts.
  const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : undefined;
  if (ip) await takeRateLimit(`${action}:ip`, ip, action === 'login' ? 60 : 10, 60);
  await takeRateLimit(`${action}:account`, username.trim().toLowerCase(), action === 'login' ? 10 : 5, 600);
  if (!ip && process.env.NODE_ENV === 'production') await takeRateLimit(`${action}:server`, 'unverified-origin', action === 'login' ? 300 : 30, 60);
}
