import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cookies } from 'next/headers';
import { getProfileById } from '@/lib/db';
import { readSessionToken } from '../session';
import { sessionIsActive } from '../store';
import { getCurrentUser } from '../get-user';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/db', () => ({ getProfileById: vi.fn() }));
vi.mock('../session', () => ({ readSessionToken: vi.fn(), SESSION_COOKIE_NAME: 'nihongo_session' }));
vi.mock('../store', () => ({ sessionIsActive: vi.fn() }));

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

  it('reports a temporary failure instead of treating a database outage as logout', async () => {
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: 'session' }) } as unknown as Awaited<ReturnType<typeof cookies>>);
    vi.mocked(readSessionToken).mockReturnValue({ user: { id: 'user-id' }, sid: 'session-id' } as NonNullable<ReturnType<typeof readSessionToken>>);
    vi.mocked(sessionIsActive).mockResolvedValue(true);
    vi.mocked(getProfileById).mockRejectedValue(new Error('Database unavailable'));
    await expect(getCurrentUser()).rejects.toMatchObject({status:503});
    expect(getProfileById).toHaveBeenCalledWith('user-id');
  });
});
