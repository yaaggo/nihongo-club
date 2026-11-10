// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser, getUserById, updateUserPassword } from '@/lib/db';
import { hashPassword, readSessionToken } from '../session';
import { openSession, sessionIsActive } from '../store';
import { getCurrentUser } from '../get-user';
import { POST as logout } from '@/app/api/auth/logout/route';

const state = vi.hoisted(() => ({ token: '' }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: state.token }) }) }));

beforeEach(() => { state.token = ''; });
describe('revocable authentication', () => {
  it('revokes both old sessions on password change and rejects an old password racing session creation', async () => {
    const oldHash = hashPassword('old-password');
    const profile = await createUser(`life_${Math.random().toString(36).slice(2, 8)}`, oldHash, 'Lifecycle');
    const a = await openSession(profile, oldHash), b = await openSession(profile, oldHash);
    state.token = a;
    expect((await getCurrentUser())?.id).toBe(profile.id);
    const nextHash = hashPassword('new-password');
    expect(await updateUserPassword(profile.id, nextHash, oldHash)).toBe(true);
    expect(await sessionIsActive(readSessionToken(a)!.sid, profile.id)).toBe(false);
    state.token = b;
    expect(await getCurrentUser()).toBeNull();
    await expect(openSession(profile, oldHash)).rejects.toThrow('senha foi alterada');
    state.token = await openSession(profile, nextHash);
    expect((await getCurrentUser())?.id).toBe(profile.id);
  });
  it('logout invalidates a copied cookie while leaving the other device signed in', async () => {
    const hash = hashPassword('test-password');
    const profile = await createUser(`out_${Math.random().toString(36).slice(2, 8)}`, hash, 'Logout');
    const a = await openSession(profile, hash), b = await openSession(profile, hash);
    state.token = a;
    expect((await logout(new Request('http://localhost/api/auth/logout', { method: 'POST' }))).status).toBe(200);
    expect(await getCurrentUser()).toBeNull();
    state.token = b;
    expect((await getCurrentUser())?.id).toBe(profile.id);
    expect((await getUserById(profile.id))?.password_hash).toBe(hash);
  });
});
