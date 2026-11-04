import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cookies } from 'next/headers';
import { getProfileById } from '@/lib/db';
import { verifySessionToken } from '../session';
import { getCurrentUser } from '../get-user';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/db', () => ({ getProfileById: vi.fn() }));
vi.mock('../session', () => ({ verifySessionToken: vi.fn(), SESSION_COOKIE_NAME: 'nihongo_session' }));

describe('request-time authentication', () => {
  beforeEach(() => vi.resetAllMocks());

  it('propagates Next.js rendering signals instead of treating them as logout', async () => {
    const renderingSignal = new Error('Dynamic server usage: cookies');
    vi.mocked(cookies).mockRejectedValue(renderingSignal);
    await expect(getCurrentUser()).rejects.toBe(renderingSignal);
    expect(getProfileById).not.toHaveBeenCalled();
  });

  it('returns null when the request has no session cookie', async () => {
    vi.mocked(cookies).mockResolvedValue({ get: () => undefined } as unknown as Awaited<ReturnType<typeof cookies>>);
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(getProfileById).not.toHaveBeenCalled();
  });

  it('keeps the authentication fallback for failed profile lookups', async () => {
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: 'session' }) } as unknown as Awaited<ReturnType<typeof cookies>>);
    vi.mocked(verifySessionToken).mockReturnValue({ id: 'user-id' } as NonNullable<ReturnType<typeof verifySessionToken>>);
    vi.mocked(getProfileById).mockRejectedValue(new Error('Database unavailable'));
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(getProfileById).toHaveBeenCalledWith('user-id');
  });
});
