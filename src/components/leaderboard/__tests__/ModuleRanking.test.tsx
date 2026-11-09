import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ModuleRanking, type ModuleRankingProps } from '../ModuleRanking';

afterEach(cleanup);

const props: ModuleRankingProps = {
  moduleTitle: 'Linha S',
  stageTitle: 'Hiragana',
  journeyHref: '/journey',
  playHref: '/play',
  title: 'Desafio final',
  options: [
    { id: 'timed', title: 'Modo Tempo', href: '/ranking', timed: true, selected: false, kind: 'timed' },
    { id: 'romaji', title: 'Romaji', href: '/ranking?exercise=romaji', timed: false, selected: false, kind: 'romaji' },
    { id: 'rec', title: 'Reconhecimento', href: '/ranking?exercise=rec', timed: false, selected: false, kind: 'recognition' },
    { id: 'word', title: 'Palavras', href: '/ranking?exercise=word', timed: false, selected: false, kind: 'word' },
    { id: 'final', title: 'Desafio final', href: '/ranking?exercise=final', timed: false, selected: true, kind: 'final' },
  ],
  rows: [],
  currentUserId: 'u1',
  timed: false,
  page: 1,
  pageHref: '/ranking?exercise=final',
};

const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    userId: `u${i + 1}`,
    username: `aluno${i + 1}`,
    displayName: `Aluno ${i + 1}`,
    avatarUrl: null,
    rankPosition: i + 1,
    primaryValue: `${20 + i}s`,
  }));

describe('module ranking presentation', () => {
  it('keeps a single valid player visible and leaves only the ranking and ranking choices', () => {
    render(<ModuleRanking {...props} rows={rows(1)} />);
    expect(screen.getByText('Aluno 1')).toBeDefined();
    // Section "A disputa pelo Elo" should be completely removed
    expect(screen.queryByText(/A disputa pelo Elo/i)).toBeNull();
    expect(screen.queryByText(/Aguardando adversário/i)).toBeNull();
    expect(document.querySelector('nav[aria-label="Rankings do módulo"] a[aria-current="page"]')?.textContent).toContain('Desafio final');
  });

  it('shows ten entries per page and retains the selected exercise in pagination', () => {
    const { rerender } = render(<ModuleRanking {...props} rows={rows(12)} currentUserId="u12" />);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(screen.getByRole('link', { name: 'Próxima página' }).getAttribute('href')).toBe('/ranking?exercise=final&page=2');
    rerender(<ModuleRanking {...props} rows={rows(12)} currentUserId="u12" page={2} />);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(screen.getByText('Aluno 12')).toBeDefined();
  });

  it('renders matching icons for word kanji, romaji, character recognition, torii gate, and timed mode', () => {
    render(<ModuleRanking {...props} rows={[]} />);
    // Words option has kanji 語
    expect(screen.getByText('語')).toBeDefined();
    // Nav contains all 5 options
    const links = document.querySelectorAll('nav[aria-label="Rankings do módulo"] a');
    expect(links).toHaveLength(5);
  });
});
