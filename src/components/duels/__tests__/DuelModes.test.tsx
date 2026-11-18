import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DuelArena } from '../DuelArena';
import { DuelHub } from '../DuelHub';
import { TugArena } from '../TugArena';
import type { DuelCommand, DuelSnapshot, PublicTug } from '@/lib/duels/types';
import { playSfx } from '@/lib/audio/sfx';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn(), preloadTugPull: vi.fn() }));
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => nav }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.mocked(playSfx).mockClear(); });

describe('modos de duelo', () => {
  it('abre duelo ou treino pelo primeiro cartão conforme o modo selecionado', () => {
    render(<DuelHub eligible />);
    const links = screen.getAllByRole('link', { name: /buscar partida/ }).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/duels/buscar?modo=typing', '/duels/buscar?modo=quiz', '/duels/buscar?modo=karuta', '/duels/buscar?modo=tug']);
    expect(screen.queryByText('Treino de Duelo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'KanaClimb: alternar para KanaType' }));
    expect(screen.getByRole('link', { name: 'KanaType: abrir treino' }).getAttribute('href')).toBe('/duels/treino?modo=typing');
    fireEvent.click(screen.getByRole('button', { name: 'KanaType: alternar para KanaClimb' }));
    expect(screen.getByRole('link', { name: 'KanaClimb: buscar partida' }).getAttribute('href')).toBe('/duels/buscar?modo=typing');
  });

  it('mantém o duelo e o treino bloqueados quando o jogador não tem acesso', () => {
    render(<DuelHub eligible={false} />);
    expect(screen.queryByRole('link', { name: /buscar partida|abrir treino/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /alternar para/i })).toBeNull();
    const modes = screen.getByRole('region', { name: 'Modos de duelo' });
    expect(within(modes).getByText('KanaType')).toBeTruthy();
  });

  it('a busca do KanaClimb já sai do servidor com o texto do modo (sem divergir na hidratação)', () => {
    const html = renderToString(<DuelArena eligible mode="typing" />);
    expect(html).toContain('KANACLIMB · CORRIDA DE DIGITAÇÃO');
    expect(html).not.toContain('ENCONTRE SEU ADVERSÁRIO');
  });

  it('entra na fila pedindo o modo escolhido', async () => {
    vi.useFakeTimers();
    const commands: DuelCommand[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      commands.push(JSON.parse(String(init?.body)));
      return { ok: true, json: async () => ({ serverNow: Date.now(), version: commands.length, local: true, queueSince: null, match: null, typing: null, controller: true }) };
    }));
    render(<DuelArena eligible mode="typing" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(commands.find((c) => c.action === 'join')).toMatchObject({ action: 'join', mode: 'typing' });
    vi.useRealTimers();
  });

  it('mantém a pergunta jogável quando uma tentativa de desistência falha', async () => {
    const now = Date.now();
    const game: PublicTug = {
      id: 'tug-match', mode: 'tug', createdAt: now - 5000, phase: 'playing', me: 0,
      players: [
        { id: 'a', name: 'Sora', avatar: null, ready: true, connected: true },
        { id: 'b', name: 'Kaito', avatar: null, ready: true, connected: true },
      ],
      startsAt: now - 1000, deadlineAt: now + 89000, position: 0, answered: 0, myAnswers: [],
      question: { id: 'q1', format: 'choice', kind: 'char-choice-romaji', type: 'char_to_romaji', prompt: 'あ', promptSubtext: 'Qual é a leitura?', options: ['a', 'i'] },
    };
    const data: DuelSnapshot = { serverNow: now, version: 1, local: true, queueSince: null, controller: true, match: null, tug: game };
    const send = vi.fn<(command: DuelCommand) => Promise<DuelSnapshot>>().mockRejectedValueOnce(new Error('Sem conexão')).mockResolvedValue(data);
    render(<TugArena data={data} game={game} now={now} tab="tab-test" send={send} error="" viewport={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sair do duelo' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Desistir' })); });
    expect(screen.getByRole('alert').textContent).toContain('Sem conexão');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar duelo' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^a$/ })); });
    expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'answer', questionId: 'q1', value: 'a' }));
  });

  it('toca a corda quando o nó se move e dá feedback só das novas respostas do jogador', async () => {
    vi.useFakeTimers();
    const now = Date.now();
    const game: PublicTug = {
      id: 'tug-match', mode: 'tug', createdAt: now - 5000, phase: 'playing', me: 0,
      players: [
        { id: 'a', name: 'Sora', avatar: null, ready: true, connected: true },
        { id: 'b', name: 'Kaito', avatar: null, ready: true, connected: true },
      ],
      startsAt: now - 1000, deadlineAt: now + 89000, position: 1, answered: 1, myAnswers: [true], question: null,
    };
    const data: DuelSnapshot = { serverNow: now, version: 1, local: true, queueSince: null, controller: true, match: null };
    const send = vi.fn();
    const arena = (tug: PublicTug) => <TugArena data={data} game={tug} now={now} tab="tab-test" send={send} error="" viewport={null} />;
    const { rerender } = render(arena(game));
    expect(playSfx).not.toHaveBeenCalled();

    rerender(arena({ ...game, position: 0 }));
    expect(playSfx).toHaveBeenCalledExactlyOnceWith('tugPull');

    const wrong = { ...game, position: -1, answered: 2, myAnswers: [true, false] };
    rerender(arena(wrong));
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByText('Errou! −1 passo')).toBeTruthy();
    expect(document.querySelector('.duel-edge.is-wrong')).toBeTruthy();
    expect(playSfx).toHaveBeenLastCalledWith('wrong');

    rerender(arena({ ...wrong }));
    expect(playSfx).toHaveBeenCalledTimes(3);

    rerender(arena({ ...wrong, position: 8, answered: 3, myAnswers: [true, false, true], phase: 'finished', winner: 'a' }));
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(document.querySelector('.duel-edge.is-correct')).toBeTruthy();
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    await act(async () => vi.advanceTimersByTimeAsync(450));
    expect(playSfx).toHaveBeenLastCalledWith('win');
  });
});
