// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ user: null as null | { id: string; username: string }, accounts: [] as { id: string; username: string; role: string }[], set: vi.fn() }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => state.user }));
vi.mock('@/lib/db', () => ({ listAccountRoles: async () => state.accounts, setAccountRole: state.set }));
import { GET, POST } from '../route';

const post = (body: unknown) => POST(new Request('http://localhost/api/admin/roles', { method: 'POST', body: JSON.stringify(body) }));
beforeEach(() => {
  state.set.mockReset().mockResolvedValue(true);
  state.user = { id: 'adm', username: 'admin' };
  state.accounts = [{ id: 'u1', username: 'ana', role: 'student' }, { id: 'adm', username: 'admin', role: 'student' }];
});

describe('API de cargos (só administrador)', () => {
  it('nega a quem não é administrador, inclusive professores', async () => {
    state.user = { id: 'u1', username: 'ana' };
    expect((await GET()).status).toBe(403);
    expect((await post({ userId: 'u1', role: 'teacher' })).status).toBe(403);
    state.user = null;
    expect((await GET()).status).toBe(403);
    expect(state.set).not.toHaveBeenCalled();
  });
  it('lista as contas', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).accounts).toHaveLength(2);
  });
  it('promove um aluno a professor e volta', async () => {
    expect((await post({ userId: 'u1', role: 'teacher' })).status).toBe(200);
    expect(state.set).toHaveBeenLastCalledWith('u1', 'teacher');
    expect((await post({ userId: 'u1', role: 'student' })).status).toBe(200);
    expect(state.set).toHaveBeenLastCalledWith('u1', 'student');
  });
  it('recusa cargo inválido, conta inexistente e a conta administrativa', async () => {
    expect((await post({ userId: 'u1', role: 'dono' })).status).toBe(400);
    expect((await post({ role: 'teacher' })).status).toBe(400);
    expect((await post({ userId: 'nao-existe', role: 'teacher' })).status).toBe(404);
    expect((await post({ userId: 'adm', role: 'teacher' })).status).toBe(400);
    expect(state.set).not.toHaveBeenCalled();
  });
});
