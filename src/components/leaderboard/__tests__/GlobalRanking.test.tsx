import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import { GlobalRanking } from '../GlobalRanking';
import { RankEmblem } from '../RankEmblem';
import { RANKS } from '@/lib/ranking/config';
import type { RankingEntry } from '@/lib/ranking/service';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
afterEach(cleanup);
const user = { id: 'student', username: 'student', display_name: 'Aluno sem avatar', avatar_url: null };
const personal: RankingEntry = { user_id: 'student', username: 'student', display_name: user.display_name, avatar_url: null,
  fixed_earned: 150, fixed_locked: 0, competitive: 0, records: 0, global_bonus: 0,
  base_rp: 150,total_rp: 150,base_reached_at: '2026-01-01',rank_position: 12,education: { hiragana: 1 } };
describe('global ranking presentation', () => {
  it('shows personal position outside Top 10, no avatar, educational progress and pagination without proficiency badges', () => {
    render(<GlobalRanking user={user} snapshot={{ entries: [], personal, page: 1, total: 12 }}/>);
    expect(screen.getByText('#12')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Próxima página' }).getAttribute('href')).toBe('/leaderboard?page=2');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('75');
    expect(document.body.textContent).not.toMatch(/\bN[1-5]\b/);
    expect(screen.getByText('AS')).toBeDefined();
  });
  it('shows gates and keeps excess RP instead of claiming a completed rank', () => {
    render(<GlobalRanking user={user} snapshot={{ entries: [], personal: { ...personal,total_rp:5600 },page:2,total:12 }}/>);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver objetivos (2)' }));
    const dialog = screen.getByRole('dialog', { name: 'Ver objetivos (2)' });
    expect(within(dialog).getByText('Hiragana: 1/16 módulos completos')).toBeDefined();
    expect(within(dialog).getByText(/Seus pontos estão preservados/)).toBeDefined();
    expect(screen.getByRole('link', { name:'Página anterior' }).getAttribute('href')).toBe('/leaderboard?page=1');
    expect(screen.queryByRole('link', { name:'Próxima página' })).toBeNull();
  });
  it('handles an empty ranking and distinguishes a database outage', () => {
    const { rerender } = render(<GlobalRanking user={user} snapshot={{ entries:[],personal:null,total:0,page:1 }}/>);
    expect(screen.getByText('A jornada começa aqui')).toBeDefined();
    rerender(<GlobalRanking user={user} snapshot={{ entries:[],personal:null,total:0,page:1 }} unavailable/>);
    expect(screen.getByRole('alert').textContent).toContain('temporariamente indisponível');
  });
  it('falls back to an accessible shield for a missing rank image', () => {
    render(<RankEmblem rank={RANKS[0]}/>);
    fireEvent.error(screen.getByRole('img',{name:'Hiyoko-han I'}));
    expect(screen.getByRole('img',{name:'Hiyoko-han I'}).tagName.toLowerCase()).toBe('svg');
  });
  it('opens rank explanations above the page, switches divisions and restores page scroll on close', () => {
    document.body.style.overflow = 'auto';
    render(<GlobalRanking user={user} snapshot={{ entries: [], personal, page: 1, total: 12 }}/>);
    fireEvent.click(screen.getByRole('button', { name: 'Como funciona a progressão?' }));
    const dialog = screen.getByRole('dialog');
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Shihandai' }));
    expect(within(dialog).getByRole('tabpanel').textContent).toContain('Shihandai III');
    fireEvent.keyDown(within(dialog).getByRole('tab', { name: 'Shihandai' }), { key: 'ArrowRight' });
    expect(within(dialog).getByRole('tabpanel').textContent).toContain('Nihonjin III');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar explicação' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('auto');
    expect(document.querySelector('.ranking-scale details')).toBeNull();
  });
  it('centers the current rank at the beginning and at the maximum without inventing a previous or next rank', () => {
    const { rerender } = render(<GlobalRanking user={user} snapshot={{ entries: [], personal: { ...personal,total_rp:0 },page:1,total:1 }}/>);
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('ひよこ班 I');
    expect(document.querySelector('[data-state="previous"]')?.textContent).toContain('Sua jornada');
    rerender(<GlobalRanking user={user} snapshot={{ entries: [], personal: { ...personal,total_rp:30000,education:{hiragana:16,katakana:12,vocabulario:30,gramatica:25,kanji:25,leitura:16} },page:1,total:1 }}/>);
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('国語帝 III');
    expect(document.querySelector('[data-state="next"]')?.textContent).toContain('Topo alcançado');
  });
});
