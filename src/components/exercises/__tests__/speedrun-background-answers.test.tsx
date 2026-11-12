import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashAnswer } from '@/lib/exercises/answers';
import { SpeedrunRunner } from '../SpeedrunRunner';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/' }));
vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));

const question = (id: string) => ({ id, kind: 'char-choice-romaji', format: 'choice', type: 'char_to_romaji', prompt: 'あ', options: ['a', 'i'], acceptedHashes: [hashAnswer('a', 'choice')] });
const done = { attempt: { duration_ms: 120500, correct_answers: 1, incorrect_answers: 0, completed_at: '2026-01-01' }, feedback: [], personalBest: { duration_ms: 120500, correct_answers: 1 }, isNewPersonalBest: true, rankPosition: 7, leaderboardBestMs: 92440, passed: true, completion: null };
let answerResolvers: (() => void)[] = [];
let calls: string[] = [];

beforeEach(() => {
  answerResolvers = []; calls = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    calls.push(url.split('/').pop()!);
    if (url.endsWith('/start')) return Promise.resolve({ ok: true, json: async () => ({ attemptId: 'a1', competitive: true, questions: [question('q1')] }) });
    if (url.endsWith('/answer')) return new Promise((resolve) => answerResolvers.push(() => resolve({ ok: true, status: 200, json: async () => ({ isCorrect: true }) })));
    if (url.endsWith('/finish')) return Promise.resolve({ ok: true, json: async () => done });
    return Promise.reject(new Error(`inesperado: ${url}`));
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('exercício ranqueado', () => {
  it('mostra o acerto na hora, sem esperar o servidor, e só finaliza depois que a resposta foi registrada', async () => {
    render(<SpeedrunRunner exerciseId="ex1" stageSlug="hiragana" exerciseTitle="Quiz" />);
    const option = await screen.findByText('a');
    fireEvent.click(option);
    // O servidor ainda não respondeu, mas o feedback de acerto já aparece.
    await waitFor(() => expect(document.querySelector('[data-state="correct"], .choice-correct, [aria-label="Resposta certa"]')).not.toBeNull());
    expect(answerResolvers.length).toBe(1);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 300)); });
    expect(calls).not.toContain('finish');
    await act(async () => { answerResolvers[0](); });
    await waitFor(() => expect(calls).toContain('finish'));
    expect(await screen.findByText('Recorde pessoal')).toBeDefined();
    expect(screen.getByText('120.50s').hasAttribute('data-long')).toBe(true);
    const ranking = screen.getByRole('link', { name: /Ranking da etapa.*#7/ });
    expect(ranking.getAttribute('href')).toBe('/leaderboard?exercise=ex1');
    expect(within(ranking).getByText('92.44s')).toBeDefined();
    expect(ranking.querySelector('img')?.getAttribute('src')).toBe('/images/exercise-trophy-silver.webp');
  });
});
