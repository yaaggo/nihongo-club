import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ModuleRankingPage from '@/app/stage/[stageSlug]/module/[moduleId]/ranking/page';
import { getExerciseLeaderboard, getStageChallengeLeaderboard } from '@/lib/db';

vi.mock('next/navigation', () => ({
  redirect: () => { throw new Error('REDIRECT'); },
  notFound: () => { throw new Error('NOT_FOUND'); },
}));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => ({ id: 'student' }) }));
vi.mock('@/lib/content/repository', async () => ({ getContent: async () => import('@/lib/content/data') }));
vi.mock('@/lib/db/client', () => ({ supabase: null }));
vi.mock('@/lib/db', () => ({ getExerciseLeaderboard: vi.fn(), getStageChallengeLeaderboard: vi.fn() }));
vi.mock('@/components/ui/Navbar', () => ({ Navbar: () => null }));

const params = Promise.resolve({ stageSlug: 'hiragana', moduleId: 'hiragana-linha-k' });

describe('module ranking boundaries', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.mocked(getExerciseLeaderboard).mockResolvedValue([]); vi.mocked(getStageChallengeLeaderboard).mockResolvedValue([]); });
  afterEach(cleanup);

  it('defaults to this module’s timed challenge and excludes other modules from navigation', async () => {
    render(await ModuleRankingPage({ params, searchParams: Promise.resolve({}) }));
    expect(getStageChallengeLeaderboard).toHaveBeenCalledWith('challenge-linha-k-tempo');
    expect(getExerciseLeaderboard).not.toHaveBeenCalled();
    const links = [...document.querySelectorAll('nav[aria-label="Rankings do módulo"] a')];
    expect(links).toHaveLength(5);
    expect(links.every((link) => link.getAttribute('href')?.includes('/hiragana-linha-k/ranking'))).toBe(true);
    expect(screen.getByText(/Mais acertos em 60 segundos/)).toBeDefined();
  });

  it('loads only the requested activity and retains its play link', async () => {
    render(await ModuleRankingPage({ params, searchParams: Promise.resolve({ exercise: 'ex-hiragana-k-char-romaji' }) }));
    expect(getExerciseLeaderboard).toHaveBeenCalledWith('ex-hiragana-k-char-romaji');
    expect(getStageChallengeLeaderboard).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Registrar resultado/i }).getAttribute('href')).toBe('/stage/hiragana/exercise/ex-hiragana-k-char-romaji');
  });

  it('rejects an activity belonging to a different module before querying rankings', async () => {
    await expect(ModuleRankingPage({ params, searchParams: Promise.resolve({ exercise: 'ex-hiragana-vowels-final' }) })).rejects.toThrow('NOT_FOUND');
    expect(getExerciseLeaderboard).not.toHaveBeenCalled();
    expect(getStageChallengeLeaderboard).not.toHaveBeenCalled();
  });
});
