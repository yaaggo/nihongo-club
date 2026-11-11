import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TugArena } from '../TugArena';
import type { DuelSnapshot, PublicTug } from '@/lib/duels/types';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/' }));
afterEach(cleanup);

function finished(me: number, winner: string | undefined, reason: PublicTug['reason'] = 'time'): PublicTug {
  const now = Date.now();
  return {
    id: 'tug', mode: 'tug', createdAt: now - 100000, phase: 'finished', me,
    players: [{ id: 'y', name: 'Yago', avatar: null, ready: true, connected: true }, { id: 'k', name: 'Aiko', avatar: null, ready: true, connected: true }],
    startsAt: now - 95000, deadlineAt: now - 5000, finishedAt: now - 5000, position: 5, answered: 13, myAnswers: [], question: null,
    winner, reason, tally: [{ correct: 12, wrong: 1 }, { correct: 9, wrong: 3 }],
  };
}
const show = (game: PublicTug) => render(<TugArena game={game} now={Date.now()} tab="tab-test" send={vi.fn()} error="" viewport={null}
  data={{ serverNow: Date.now(), version: 1, local: true, queueSince: null, match: null, tug: game, controller: true } as DuelSnapshot} />);

describe('tela de resultado do cabo de guerra', () => {
  it('vitória: faixa 勝利, quem venceu, placar dos dois (você à esquerda) e coroa no vencedor', () => {
    show(finished(0, 'y'));
    expect(screen.getByAltText(/Vitória/)).toBeDefined();
    expect(document.querySelector('.duel-result-title')?.textContent).toBe('Você venceu!');
    expect(screen.getByText('Yago venceu o duelo de cabo de guerra.')).toBeDefined();
    const sides = [...document.querySelectorAll('.duel-result-side-content')].map(side => side.textContent);
    expect(sides).toEqual(['Yago12 acertos1 erro', 'Aiko9 acertos3 erros']);
    expect(document.querySelector('.duel-result-side.is-me [aria-label="Vencedor"]')).not.toBeNull();
    expect(document.querySelector('.tug-rope-field')).not.toBeNull();
    expect(screen.getByText('Jogar novamente').closest('a')?.getAttribute('href')).toBe('/duels/buscar?modo=tug');
    expect(screen.getByText('Voltar aos duelos').closest('a')?.getAttribute('href')).toBe('/duels');
  });

  it('derrota vista pelo segundo jogador: o próprio placar continua à esquerda', () => {
    show(finished(1, 'y', 'surrender'));
    expect(screen.getByAltText(/Derrota/)).toBeDefined();
    expect(document.querySelector('.duel-result-title')?.textContent).toBe('Você perdeu!');
    expect(screen.getByText('Aiko desistiu. Yago venceu o duelo de cabo de guerra.')).toBeDefined();
    const sides = [...document.querySelectorAll('.duel-result-side-content')].map(side => side.textContent);
    expect(sides).toEqual(['Aiko9 acertos3 erros', 'Yago12 acertos1 erro']);
    expect(document.querySelector('.duel-result-side.is-rival [aria-label="Vencedor"]')).not.toBeNull();
  });

  it('empate na corda: mostra o jo-ken-pô e, no fim, a vitória com a corda no centro', () => {
    const now = Date.now();
    const tie: PublicTug = { ...finished(0, undefined), phase: 'janken', reason: undefined, position: 0,
      janken: { round: 1, startsAt: now + 2000, deadlineAt: now + 8000, myPick: null, rivalPicked: false, history: [] } };
    show(tie);
    expect(screen.getByText('EMPATE')).toBeDefined();
    expect(screen.getByText(/A corda terminou no centro\. Desempate no jo-ken-pô/)).toBeDefined();
    expect(document.querySelector('.duel-result')).toBeNull();
    cleanup();
    show({ ...finished(0, 'y', 'janken'), position: 0 });
    expect(document.querySelector('.duel-result-title')?.textContent).toBe('Você venceu!');
    expect(screen.getByText('A corda terminou no centro. Yago venceu no jo-ken-pô.')).toBeDefined();
    expect(document.querySelector('.tug-rope-field')).not.toBeNull();
  });

  it('empate e partida cancelada usam a faixa em texto', () => {
    show(finished(0, undefined, 'draw'));
    expect(screen.getByRole('img', { name: /Empate/ }).textContent).toBe('引き分け');
    cleanup();
    show({ ...finished(0, undefined, 'preparation'), phase: 'cancelled', tally: undefined });
    expect(document.querySelector('.duel-result-title')?.textContent).toBe('Partida cancelada');
    expect(document.querySelector('.duel-result-card')).toBeNull();
  });
});
