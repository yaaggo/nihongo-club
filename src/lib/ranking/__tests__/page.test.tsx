import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaderboardPage from '@/app/leaderboard/page';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getGlobalRanking } from '../service';
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: vi.fn() }));
vi.mock('../service', () => ({ getGlobalRanking: vi.fn(), rankingPage: () => 1 }));
vi.mock('@/lib/content/repository', () => ({ getContent: async () => ({ EXERCISES:[],MODULES:[],STAGES:[] }) }));
vi.mock('next/navigation', () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock('@/components/ui/Navbar', () => ({ Navbar: () => null }));
describe('global ranking authentication', () => {
  beforeEach(() => vi.clearAllMocks());
  it('redirects unauthenticated users before querying private data', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    await expect(LeaderboardPage({ searchParams:Promise.resolve({}) })).rejects.toThrow('redirect:/login');
    expect(getGlobalRanking).not.toHaveBeenCalled();
  });
});
