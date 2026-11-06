// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth/session';
import { createUser, getUserById } from '@/lib/db';

const current = vi.hoisted(() => ({ user: null as null | { id: string; username: string; display_name: string; avatar_url: null } }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => current.user }));
import { POST } from '../route';

let id: string;
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/profile/password', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
}
const valid = { currentPassword: 'senha-antiga', newPassword: 'senha-nova-1', confirmPassword: 'senha-nova-1' };

beforeEach(async () => {
  const profile = await createUser(`troca_${Math.random().toString(36).slice(2, 8)}`, hashPassword('senha-antiga'), 'Troca');
  id = profile.id;
  current.user = { id, username: profile.username, display_name: 'Troca', avatar_url: null };
});

describe('POST /api/profile/password', () => {
  it('exige login', async () => {
    current.user = null;
    expect((await POST(request(valid))).status).toBe(401);
  });
  it('troca a senha quando a atual confere, e a nova passa a valer', async () => {
    const response = await POST(request(valid));
    expect(response.status).toBe(200);
    const account = (await getUserById(id))!;
    expect(verifyPassword('senha-nova-1', account.password_hash)).toBe(true);
    expect(verifyPassword('senha-antiga', account.password_hash)).toBe(false);
  });
  it('recusa a senha atual errada sem alterar nada', async () => {
    const response = await POST(request({ ...valid, currentPassword: 'errada' }));
    expect(response.status).toBe(403);
    expect(verifyPassword('senha-antiga', (await getUserById(id))!.password_hash)).toBe(true);
  });
  it('valida tamanho mínimo, confirmação e senha repetida', async () => {
    expect((await POST(request({ ...valid, newPassword: '123', confirmPassword: '123' }))).status).toBe(400);
    expect((await POST(request({ ...valid, confirmPassword: 'outra-coisa' }))).status).toBe(400);
    expect((await POST(request({ currentPassword: 'senha-antiga', newPassword: 'senha-antiga', confirmPassword: 'senha-antiga' }))).status).toBe(400);
    expect((await POST(request({ currentPassword: 'x' }))).status).toBe(400);
  });
  it('bloqueia depois de 5 senhas atuais erradas seguidas', async () => {
    for (let i = 0; i < 5; i++) expect((await POST(request({ ...valid, currentPassword: 'errada' + i }))).status).toBe(403);
    expect((await POST(request(valid))).status).toBe(429);
  });
  it('recusa pedidos de outra origem', async () => {
    expect((await POST(request(valid, { origin: 'http://evil.example' }))).status).toBe(403);
  });
});
