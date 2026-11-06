import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RANKS } from '@/lib/ranking/config';
import { playSfx } from '@/lib/audio/sfx';
import { RankUpCelebration } from '../RankUpCelebration';
import { RankUpWatcher, rankUpPath } from '../RankUpWatcher';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
let pathname = '/stage/hiragana';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

beforeEach(() => { vi.useFakeTimers(); pathname = '/stage/hiragana'; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.mocked(playSfx).mockClear(); });
const phase = () => screen.getByRole('dialog').getAttribute('data-phase');

describe('rankUpPath', () => {
  it('traz todos os elos do trajeto e limita os saltos enormes', () => {
    expect(rankUpPath(3, 4).map((r) => r.id)).toEqual(['prata-1', 'prata-2']);
    expect(rankUpPath(0, 3)).toHaveLength(4);
    const long = rankUpPath(0, 12);
    expect(long).toHaveLength(5);
    expect(long[0].index).toBe(0);
    expect(long.at(-1)!.index).toBe(12);
  });
});

describe('tela de subida de elo', () => {
  it('mostra o elo antigo, carrega, explode no novo e libera o botão Continuar; toca a fanfarra uma vez', () => {
    const onClose = vi.fn();
    render(<RankUpCelebration path={[RANKS[5], RANKS[6]]} onClose={onClose}/>);
    expect(playSfx).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith('rankup', { force: false });
    expect(screen.getByRole('dialog', { name: /Você subiu de elo: Monkasei I/ })).toBeTruthy();
    expect(phase()).toBe('idle');
    act(() => { vi.advanceTimersByTime(900); }); expect(phase()).toBe('charge');
    act(() => { vi.advanceTimersByTime(1000); }); expect(phase()).toBe('burst');
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();                     // não dá para pular a animação por engano
    act(() => { vi.advanceTimersByTime(1500); }); expect(phase()).toBe('settled');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('Esc fecha só depois da animação; o teste do admin toca mesmo com o som desligado', () => {
    const onClose = vi.fn();
    render(<RankUpCelebration path={[RANKS[0], RANKS[1]]} onClose={onClose} forceSound/>);
    expect(playSfx).toHaveBeenCalledWith('rankup', { force: true });
    fireEvent.keyDown(window, { key: 'Escape' }); expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(3400); });
    fireEvent.keyDown(window, { key: 'Escape' }); expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('várias subidas seguidas passam por cada elo e só liberam o botão no último', () => {
    render(<RankUpCelebration path={[RANKS[0], RANKS[1], RANKS[2]]} onClose={() => undefined}/>);
    act(() => { vi.advanceTimersByTime(3300); });
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toContain('Hiyoko-han II');          // primeira evolução
    expect(screen.getByRole('button', { name: 'Continuar', hidden: true }).getAttribute('tabindex')).toBe('-1');
    for (let i = 0; i < 50; i++) act(() => { vi.advanceTimersByTime(100); });                         // em passos: o React precisa renderizar entre as trocas
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toContain('Hiyoko-han III');         // segunda evolução
    expect(phase()).toBe('settled');
    expect(screen.getByRole('button', { name: 'Continuar' }).getAttribute('tabindex')).toBe('0');
  });
});

describe('vigia de subida de elo', () => {
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  it('mostra a tela quando o servidor avisa e confirma o elo visto ao fechar', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer({ rankUp: { from: 1, to: 2 } })).mockResolvedValue(answer({ success: true }));
    vi.stubGlobal('fetch', fetchMock);
    render(<RankUpWatcher/>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
    expect(screen.getByRole('dialog', { name: /Hiyoko-han III/ })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(3400); });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(post[1].body as string)).toEqual({ to: 2 });
  });
  it('não consulta nas páginas sem conta e para depois de um 401', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer({ error: 'x' }, 401));
    vi.stubGlobal('fetch', fetchMock);
    pathname = '/login';
    const view = render(<RankUpWatcher/>);
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(fetchMock).not.toHaveBeenCalled();
    pathname = '/profile'; view.rerender(<RankUpWatcher/>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('nihongo:rank-check'));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('uma conclusão pede checagem imediata mesmo dentro do intervalo mínimo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer({ rankUp: null }));
    vi.stubGlobal('fetch', fetchMock);
    render(<RankUpWatcher/>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('nihongo:rank-check'));
    await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
