import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PUT } from '../route';
import * as auth from '@/lib/auth/get-user';
import * as db from '@/lib/db';

vi.mock('@/lib/auth/get-user');
vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    saveUserCharacterMnemonic: vi.fn(),
  };
});

describe('PUT /api/characters/[characterId]/mnemonic', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 401 when user is not authenticated', async () => {
    vi.spyOn(auth, 'getCurrentUser').mockResolvedValue(null);

    const req = new Request('http://localhost/api/characters/hiragana-a/mnemonic', {
      method: 'PUT',
      body: JSON.stringify({ mnemonic: 'teste' }),
    });

    const res = await PUT(req, { params: Promise.resolve({ characterId: 'hiragana-a' }) });
    expect(res.status).toBe(401);
  });

  it('returns 404 when character does not exist', async () => {
    vi.spyOn(auth, 'getCurrentUser').mockResolvedValue({
      id: 'u1',
      username: 'yago',
      display_name: 'Yago',
      avatar_url: null,
    });

    const req = new Request('http://localhost/api/characters/inexistente/mnemonic', {
      method: 'PUT',
      body: JSON.stringify({ mnemonic: 'teste' }),
    });

    const res = await PUT(req, { params: Promise.resolve({ characterId: 'inexistente' }) });
    expect(res.status).toBe(404);
  });

  it('saves mnemonic and returns success', async () => {
    vi.spyOn(auth, 'getCurrentUser').mockResolvedValue({
      id: 'u1',
      username: 'yago',
      display_name: 'Yago',
      avatar_url: null,
    });

    const saveSpy = vi.spyOn(db, 'saveUserCharacterMnemonic').mockResolvedValue();

    const req = new Request('http://localhost/api/characters/hiragana-a/mnemonic', {
      method: 'PUT',
      body: JSON.stringify({ mnemonic: 'Parece um anzol' }),
    });

    const res = await PUT(req, { params: Promise.resolve({ characterId: 'hiragana-a' }) });
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.mnemonic).toBe('Parece um anzol');
    expect(saveSpy).toHaveBeenCalledWith('u1', 'hiragana-a', 'Parece um anzol');
  });
});
