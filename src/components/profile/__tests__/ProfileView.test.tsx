import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ProfileView } from '../ProfileView';
import { RANKS } from '@/lib/ranking/config';
import type { ProfileOverview } from '@/lib/profile/service';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../ProfilePresence', () => ({ ProfilePresence: () => <span>Online</span> }));
beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const data: ProfileOverview = {
  profile: { id: 'student', username: 'sora', display_name: 'Sora', avatar_url: null, bio: 'Estudando japonês.', created_at: '2026-01-01', updated_at: '2026-01-01' },
  rank: RANKS[10], rp: 2500, position: 12, daysMember: 128, completedModules: 2, totalModules: 120,
  tracks: [{ id: 'hiragana', title: 'Hiragana', completed: 2, total: 12, available: true }],
  stats: { exercises: 42, accuracy: 92, streak: { current: 7, longest: 8, today: true } }, online: true,
  study: { total: 3725, today: 600 },
};
describe('Profile ownership and presentation', () => {
  it('keeps the streak in the identity, excludes it from status, and hides editing on public profiles', () => {
    render(<ProfileView data={data}/>);
    expect(screen.queryByRole('button', { name: 'Editar perfil' })).toBeNull();
    expect(screen.getByText('7 dias')).toBeDefined();
    const status = screen.getByRole('heading', { name: 'Status geral' }).closest('section')!;
    expect(within(status).getAllByRole('term')).toHaveLength(5);
    expect(within(status).getByText('1h 02min').getAttribute('title')).toBe('Hoje: 10 min');
    expect(status.textContent).not.toMatch(/sequência|7 dias/i);
    expect(screen.getAllByText('Em breve')).toHaveLength(2);
    expect(screen.getAllByText('Chūnin II')).toHaveLength(2);
    expect(screen.getByText('中忍 II')).toBeDefined();
    expect(screen.queryByText('Platina II')).toBeNull();
    expect(screen.getByRole('link', { name: 'Voltar ao ranking' }).getAttribute('href')).toBe('/leaderboard');
  });
  it('discards edited name and bio on cancel without sending a request', () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    render(<ProfileView data={data} owner/>);
    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar perfil' });
    fireEvent.change(within(dialog).getByLabelText('Nome de exibição'), { target: { value: 'Outro nome' } });
    fireEvent.change(within(dialog).getByPlaceholderText(/Conte um pouco/), { target: { value: 'Outra bio' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Sora' })).toBeDefined();
    expect(screen.getByText('Estudando japonês.')).toBeDefined();
    expect(document.body.style.overflow).not.toBe('hidden');
  });
});
