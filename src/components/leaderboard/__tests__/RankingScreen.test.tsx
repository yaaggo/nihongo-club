import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import { RankingScreen, pageWindow, rankingHref } from '../RankingScreen';
import { RankEmblem } from '../RankEmblem';
import { RANKS } from '@/lib/ranking/config';
import type { RankingEntry } from '@/lib/ranking/service';
import type { BoardEntry } from '@/lib/ranking/boards';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
afterEach(cleanup);
const user = { id: 'student', username: 'student', display_name: 'Aluno sem avatar', avatar_url: null };
const make = (id: string, position: number, rp: number): RankingEntry => ({ user_id: id, username: id, display_name: id.toUpperCase(), avatar_url: null,
  fixed_earned: rp, fixed_locked: 0, competitive: 0, records: 0, global_bonus: 0, base_rp: rp, total_rp: rp, base_reached_at: '2026-01-01', rank_position: position, education: { hiragana: 1 } });
const personal: RankingEntry = { ...make('student', 12, 150), fixed_earned: 100, competitive: 30, records: 20 };
const duel = { wins: 3, losses: 1 };
const global = (entries: RankingEntry[], total = entries.length, page = 1) => ({ entries, personal, total, page });

describe('tela de ranking', () => {
  it('mostra as três abas, com links por aba, e a medalha só no top 3', () => {
    render(<RankingScreen tab="geral" user={user} global={global([make('a', 1, 900), make('b', 2, 800), make('c', 3, 700), make('d', 4, 600)])} board={null} duel={duel} />);
    const tabs = within(screen.getByRole('navigation', { name: 'Tipo de classificação' })).getAllByRole('link');
    expect(tabs.map((t) => [t.textContent, t.getAttribute('href')])).toEqual([['Geral', '/leaderboard'], ['Duelo', '/leaderboard?tab=duelo'], ['Estudos', '/leaderboard?tab=estudos'], ['Tempo', '/leaderboard?tab=tempo']]);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    expect(screen.getAllByRole('img').filter((img) => /º lugar/.test(img.getAttribute('alt') ?? '')).map((img) => img.getAttribute('src')))
      .toEqual(['/images/ranks/medal-1.webp', '/images/ranks/medal-2.webp', '/images/ranks/medal-3.webp']);
    expect(document.querySelectorAll('tbody tr')[3].querySelector('img[alt$="lugar"]')).toBeNull();
  });
  it('o quadro de duelo mostra vitórias e derrotas; o de estudos, módulos e exercícios', () => {
    const entries: BoardEntry[] = [{ user_id: 'a', username: 'a', display_name: 'Ana', avatar_url: null, value: 7, secondary: 2, position: 1 }];
    const { rerender } = render(<RankingScreen tab="duelo" user={user} global={global([])} board={{ entries, personal: null, total: 1, page: 1 }} duel={duel} />);
    expect(screen.getByRole('columnheader', { name: 'Vitórias' })).toBeDefined();
    expect(screen.getByRole('columnheader', { name: 'Derrotas' })).toBeDefined();
    rerender(<RankingScreen tab="estudos" user={user} global={global([])} board={{ entries, personal: null, total: 1, page: 1 }} duel={duel} />);
    expect(screen.getByRole('columnheader', { name: 'Módulos' })).toBeDefined();
    expect(screen.getByRole('columnheader', { name: 'Exercícios' })).toBeDefined();
    expect(screen.getByText('Ana')).toBeDefined();
    rerender(<RankingScreen tab="tempo" user={user} global={global([])} board={{ entries: [{ ...entries[0], value: 3 * 3600 + 5 * 60, secondary: 4 }], personal: null, total: 1, page: 1 }} duel={duel} />);
    expect(screen.getByRole('columnheader', { name: 'Tempo' })).toBeDefined();
    expect(screen.getByRole('columnheader', { name: 'Sequência' })).toBeDefined();
    expect(screen.getByLabelText('4 dias seguidos').textContent).toBe('4');
    expect(screen.getByText('3h 05min')).toBeDefined();
  });
  it('painel pessoal: elo, barra de progresso, quanto falta, composição do RP e estatísticas, sem divisão/N1-N5', () => {
    render(<RankingScreen tab="geral" user={user} global={global([])} board={null} duel={duel} />);
    expect(screen.getAllByText('#12').length).toBeGreaterThan(0);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('75');
    expect(screen.getByText(/Faltam/).textContent).toContain('50 RP');
    expect(screen.getByRole('img', { name: '150 RP totais' })).toBeDefined();
    expect(screen.getByText('Aprendizado (Fixo)')).toBeDefined();
    expect(screen.getByText('3 (75%)')).toBeDefined();
    expect(document.body.textContent).not.toMatch(/\bN[1-5]\b|Divisão/);
    expect(screen.getByRole('link', { name: /Estudar/ }).getAttribute('href')).toBe('/stage/hiragana');
  });
  it('paginação e vazio', () => {
    const { rerender } = render(<RankingScreen tab="duelo" user={user} global={global([])} board={{ entries: [], personal: null, total: 25, page: 2 }} duel={duel} />);
    expect(screen.getByRole('link', { name: 'Página anterior' }).getAttribute('href')).toBe('/leaderboard?tab=duelo');
    expect(screen.getByRole('link', { name: 'Próxima página' }).getAttribute('href')).toBe('/leaderboard?tab=duelo&page=3');
    rerender(<RankingScreen tab="geral" user={user} global={global([], 0)} board={null} duel={duel} />);
    expect(screen.getByText('A jornada começa aqui')).toBeDefined();
    rerender(<RankingScreen tab="geral" user={user} global={global([], 0)} board={null} duel={duel} unavailable />);
    expect(screen.getByRole('alert').textContent).toContain('temporariamente indisponível');
  });
  it('helpers de página', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(1, 156)).toEqual([1, 2, '…', 155, 156]);
    expect(pageWindow(50, 156)).toEqual([1, 2, '…', 49, 50, 51, '…', 155, 156]);
    expect(rankingHref('estudos', 1)).toBe('/leaderboard?tab=estudos');
    expect(rankingHref('geral', 4)).toBe('/leaderboard?page=4');
  });
  it('mantém a explicação dos elos e o fallback do emblema', () => {
    render(<RankingScreen tab="geral" user={user} global={global([])} board={null} duel={duel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Como funciona a progressão?' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Shihandai' }));
    expect(within(dialog).getByRole('tabpanel').textContent).toContain('Shihandai III');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar explicação' }));
    cleanup();
    render(<RankEmblem rank={RANKS[0]} />);
    fireEvent.error(screen.getByRole('img', { name: 'Hiyoko-han I' }));
    expect(screen.getByRole('img', { name: 'Hiyoko-han I' }).tagName.toLowerCase()).toBe('svg');
  });
});
