import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeedrunRunner } from '../SpeedrunRunner';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/' }));
vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));

const question = (id: string) => ({ id, kind: 'char-choice-romaji', format: 'choice', type: 'char_to_romaji', prompt: 'あ', options: ['a', 'i'] });
let starts = 0;
let finishResolvers: ((value: unknown) => void)[] = [];
const failure = { attempt: { duration_ms: 5000, correct_answers: 0, incorrect_answers: 1, completed_at: '2026-01-01' }, feedback: [], personalBest: null, isNewPersonalBest: false, rankPosition: null, passed: false, completion: null };

beforeEach(() => {
  starts = 0; finishResolvers = [];
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/start')) { starts++; return Promise.resolve({ ok: true, json: async () => ({ attemptId: `a${starts}`, questions: [question(`q${starts}`)] }) }); }
    if (url.endsWith('/finish')) return new Promise((resolve) => finishResolvers.push(() => resolve({ ok: true, json: async () => failure })));
    return Promise.reject(new Error(`inesperado: ${url}`));
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const renderRunner = () => render(<SpeedrunRunner exerciseId="ex1" stageSlug="hiragana" exerciseTitle="Quiz" />);
const waitStarts = (n: number) => waitFor(() => { expect(starts).toBe(n); });

it('mostra o tempo decorrido em segundos mesmo depois de um minuto', async () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
  try {
    renderRunner();
    await screen.findByText('a');
    clock.mockReturnValue(93440);
    await waitFor(() => expect(screen.getByLabelText('Tempo decorrido').textContent).toBe('92.44s'));
  } finally {
    clock.mockRestore();
  }
});

describe('tecla R no exercício', () => {
  it('durante a tentativa: volta ao começo com uma nova partida', async () => {
    renderRunner();
    await waitStarts(1);
    await screen.findByText('a');
    fireEvent.keyDown(document.body, { key: 'r' });
    await waitStarts(2);
    await screen.findByText('a');
    expect(screen.getByLabelText('Tempo decorrido')).toBeDefined();
  });

  it('não recomeça quando a letra é digitada dentro de uma caixa de texto', async () => {
    renderRunner();
    await waitStarts(1);
    const field = document.createElement('input');
    document.body.appendChild(field);
    fireEvent.keyDown(field, { key: 'r' });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(starts).toBe(1);
    field.remove();
  });

  it('na tela final: R também recomeça', async () => {
    renderRunner();
    await waitStarts(1);
    fireEvent.click(await screen.findByText('a'));
    const finalClock = screen.getByLabelText('Tempo decorrido').textContent;
    await waitFor(() => expect(finishResolvers.length).toBe(1), { timeout: 3000 });
    expect(screen.getByLabelText('Tempo decorrido').textContent).toBe(finalClock);
    await act(async () => { finishResolvers[0](null); });
    await screen.findByText(/Tentar novamente|Refazer|Continuar tentando/i);
    fireEvent.keyDown(document.body, { key: 'R', shiftKey: true });
    await waitStarts(2);
    await screen.findByText('a');
  });

  it('esquece a tentativa antiga: uma resposta de envio que chega depois do recomeço é ignorada', async () => {
    renderRunner();
    await waitStarts(1);
    fireEvent.click(await screen.findByText('a'));
    await waitFor(() => expect(finishResolvers.length).toBe(1), { timeout: 3000 });
    fireEvent.keyDown(document.body, { key: 'r' }); // recomeça enquanto o envio ainda estava pendente
    await waitStarts(2);
    await screen.findByText('a');
    await act(async () => { finishResolvers[0](null); });
    // continua na nova tentativa, sem pular para o resultado antigo
    expect(screen.getByLabelText('Tempo decorrido')).toBeDefined();
    expect(screen.queryByText(/Tentar novamente|Refazer/i)).toBeNull();
  });
});
