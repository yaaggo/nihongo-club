import { renderToString } from 'react-dom/server';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DuelArena } from '../DuelArena';
import { DuelHub } from '../DuelHub';
import type { DuelCommand } from '@/lib/duels/types';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => nav }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('modos de duelo', () => {
  it('o seletor mostra os três modos (mais o "Em breve") e o treino só do KanaClimb', () => {
    render(<DuelHub eligible />);
    const links = screen.getAllByRole('link', { name: /buscar partida/ }).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/duels/buscar?modo=quiz', '/duels/buscar?modo=karuta', '/duels/buscar?modo=typing']);
    expect(screen.getAllByRole('link', { name: /Treinar/ }).map((a) => a.getAttribute('href'))).toEqual(['/duels/treino?modo=typing']);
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
});
