import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DuelArena } from '../DuelArena';
import type { DuelCommand, DuelSnapshot, PublicMatch } from '@/lib/duels/types';
import { playSfx } from '@/lib/audio/sfx';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => nav }));
const id = '00000000-0000-4000-8000-000000000001';
let match: PublicMatch | null, queueSince: number | null, commands: DuelCommand[], version: number;
const choice = { id: 'q1', format: 'choice' as const, kind: 'char-choice-romaji' as const, type: 'char_to_romaji' as const, prompt: 'あ', promptSubtext: 'Qual é a leitura?', options: ['a', 'i'] };

function response() {
  const data: DuelSnapshot = { serverNow: Date.now(), version: ++version, local: false, queueSince, controller: true, match };
  return { ok: true, json: async () => structuredClone(data) };
}
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-04T12:00:00Z'));
  version = 0; commands = []; queueSince = null;
  match = { id, createdAt: Date.now() - 10_000, modules: ['hiragana-vogais'], phase: 'playing', me: 0, round: 1, startsAt: Date.now() - 1000, deadlineAt: Date.now() + 59000, answered: 0, myAnswers: [], question: choice, result: null, stats: [], players: [
    { id: 'a', name: 'Sora', avatar: null, hp: 1000, multiplier: 1, connected: true, ready: true },
    { id: 'b', name: 'Kaito', avatar: null, hp: 1000, multiplier: 1, connected: true, ready: true }
  ] };
  vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => { commands.push(JSON.parse(options.body as string)); return response(); }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.mocked(playSfx).mockClear(); });
async function mount() { await act(async () => { render(<DuelArena eligible matchId={id}/>); }); }

describe('duel arena integration', () => {
  it('mostra a vida final e o vencedor depois da última rodada', async () => {
    match!.phase = 'finished'; match!.winner = 'a'; match!.reason = 'hp';
    match!.players[0].hp = 780; match!.players[1].hp = 0; match!.question = null;
    await mount();
    expect(screen.getByText('Você venceu o duelo de perguntas e respostas.')).toBeDefined();
    expect(screen.getByRole('meter', { name: 'Vida de Sora' }).getAttribute('aria-valuenow')).toBe('780');
    expect(screen.getByRole('meter', { name: 'Vida de Kaito' }).getAttribute('aria-valuenow')).toBe('0');
    expect(document.querySelector('.duel-result-side.is-me [aria-label="Vencedor"]')).not.toBeNull();
    expect(document.querySelector('.duel-players')).toBeNull();
  });
  it('mostra a vida preservada na desistência e mantém o jogador atual à esquerda', async () => {
    match!.phase = 'finished'; match!.me = 1; match!.winner = 'a'; match!.reason = 'surrender';
    match!.players[0].hp = 620; match!.players[1].hp = 440; match!.question = null;
    await mount();
    expect(screen.getByText('Kaito desistiu.')).toBeDefined();
    expect(document.querySelector('.duel-result-side.is-me .duel-result-name')?.textContent).toBe('Kaito');
    expect(screen.getByRole('meter', { name: 'Vida de Kaito' }).getAttribute('aria-valuenow')).toBe('440');
    expect(document.querySelector('.duel-result-side.is-rival [aria-label="Vencedor"]')).not.toBeNull();
  });
  it('lets the player leave and come back, or give up and hand the win to the opponent', async () => {
    nav.push.mockClear();
    await mount();
    fireEvent.click(screen.getByRole('button', { name: /Duelo ao vivo/ }));
    expect(screen.getByRole('button', { name: 'Continuar duelo' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Sair e voltar depois' }));
    expect(nav.push).toHaveBeenCalledWith('/dashboard');
    expect(commands.some(c => c.action === 'leave')).toBe(false);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Desistir' })); });
    expect(commands.some(c => c.action === 'leave' && c.matchId === id)).toBe(true);
  });
  it('shows the question in the single exercise standard, with no card around it', async () => {
    await mount();
    expect(document.querySelector('.question-stage')).not.toBeNull();
    expect(document.querySelector('.duel-panel.duel-question')).toBeNull();
  });
  it('fits the visual viewport when the mobile keyboard changes the available height', async () => {
    const visual = Object.assign(new EventTarget(), { height: 510, offsetTop: 0 });
    vi.stubGlobal('visualViewport', visual);
    await mount();
    expect(screen.getByRole('main').style.height).toBe('510px');
    act(() => { visual.height = 410; visual.dispatchEvent(new Event('resize')); });
    expect(screen.getByRole('main').style.height).toBe('410px');
    expect(screen.getByRole('main').className).toContain('is-compact');
  });
  it('renders the existing question component and advances only from a server snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      const cmd = JSON.parse(options.body as string) as DuelCommand; commands.push(cmd);
      if (cmd.action === 'answer') { match!.answered = 1; match!.question = { ...choice, id: 'q2', format: 'typed', options: [] }; }
      return response();
    }));
    await mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^a$/ })); });
    expect(commands.filter(c => c.action === 'answer')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Sua resposta' })).toBeDefined();
    expect(screen.queryByText(/Tudo certo/)).toBeNull();
    expect(screen.getByLabelText('1 de 5 questões respondidas')).toBeDefined();
  });
  it('retries a lost answer using exactly the same request ID and value', async () => {
    let fail = true;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      const cmd = JSON.parse(options.body as string) as DuelCommand; commands.push(cmd);
      if (cmd.action === 'answer' && fail) { fail = false; throw new Error('Sem conexão'); }
      if (cmd.action === 'answer') { match!.answered = 1; match!.question = null; }
      return response();
    }));
    await mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^a$/ })); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reenviar a mesma resposta' })); });
    const sent = commands.filter(c => c.action === 'answer'); expect(sent).toHaveLength(2); expect(sent[0]).toEqual(sent[1]);
  });
  it('recovers matchmaking after the initial synchronization request fails', async () => {
    match = null; let fail = true;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      const cmd = JSON.parse(options.body as string) as DuelCommand; commands.push(cmd);
      if (fail) { fail = false; throw new Error('Sem conexão'); }
      if (cmd.action === 'join') queueSince = Date.now();
      return response();
    }));
    await act(async () => { render(<DuelArena eligible/>); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(commands.some(c => c.action === 'join')).toBe(true);
    expect(screen.getByText('Procurando adversário...')).toBeDefined();
  });
  it('reveals points and updates HP by shared timeline rather than animation callbacks', async () => {
    match!.phase = 'results'; match!.question = null; match!.answered = 5;
    match!.players[1].hp = 790; match!.players[0].multiplier = 1.5;
    match!.result = { at: Date.now(), scores: [1100, 890], winner: 0, base: 210, multiplier: 1, damage: 210, effective: 210, hpBefore: [1000, 1000], hpAfter: [1000, 790] };
    await mount();
    expect(screen.getByRole('meter', { name: 'Vida de Kaito' }).getAttribute('aria-valuenow')).toBe('1000');
    await act(async () => { await vi.advanceTimersByTimeAsync(4300); });
    expect(screen.getByText('1.100')).toBeDefined();
    expect(screen.getByRole('meter', { name: 'Vida de Kaito' }).getAttribute('aria-valuenow')).toBe('790');
  });
});

describe('feedback de cada resposta no duelo', () => {
  const answerWith = (correct: boolean) => vi.fn(async (_url: string, options: RequestInit) => {
    const cmd = JSON.parse(options.body as string) as DuelCommand; commands.push(cmd);
    if (cmd.action === 'answer') { match!.answered += 1; match!.myAnswers = [...match!.myAnswers, correct]; match!.question = { ...choice, id: 'q' + (match!.answered + 1) }; }
    return response();
  });
  it('acende as bordas de verde (sem nada sobre o enunciado), anuncia "acertou", toca o som e pinta o ponto de verde', async () => {
    vi.stubGlobal('fetch', answerWith(true));
    await mount();
    expect(playSfx).not.toHaveBeenCalledWith('correct');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^a$/ })); });
    expect(screen.getByTestId('duel-answer-status').textContent).toBe('Questão 1: acertou!');
    expect(screen.getByTestId('duel-answer-status').getAttribute('aria-live')).toBe('polite');
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    expect(document.querySelector('.duel-progress i.done.right')).not.toBeNull();
    const edge = document.querySelector('.duel-edge.is-correct');
    expect(edge).not.toBeNull();
    expect(edge!.getAttribute('aria-hidden')).toBe('true');
    expect(edge!.textContent).toBe('');                                     // só cor nas bordas, sem texto por cima da questão
    expect(document.querySelector('.duel-feedback')).toBeNull();
  });
  it('acende as bordas de vermelho, anuncia "errou", toca o som de erro, pinta o ponto de vermelho e NÃO revela a alternativa certa', async () => {
    vi.stubGlobal('fetch', answerWith(false));
    await mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^i$/ })); });
    expect(document.querySelector('.duel-edge.is-wrong')).not.toBeNull();
    expect(screen.getByTestId('duel-answer-status').textContent).toBe('Questão 1: errou.');
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    expect(document.querySelector('.duel-progress i.done.wrong')).not.toBeNull();
    expect(document.querySelector('.choice-option[data-state="correct"]')).toBeNull();
  });
  it('o brilho das bordas some sozinho e não trava a próxima questão', async () => {
    vi.stubGlobal('fetch', answerWith(true));
    await mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^a$/ })); });
    expect(screen.getByRole('button', { name: /^a$/ })).toBeDefined();           // a questão seguinte já está na tela, clicável
    await act(async () => { vi.advanceTimersByTime(900); });
    expect(document.querySelector('.duel-edge')).toBeNull();
    expect(screen.getByTestId('duel-answer-status').textContent).toBe('');
  });
  it('ao retomar um duelo já em andamento não toca som nem acende as bordas (só respostas novas)', async () => {
    match!.answered = 2; match!.myAnswers = [true, false];
    await mount();
    expect(playSfx).not.toHaveBeenCalledWith('correct');
    expect(playSfx).not.toHaveBeenCalledWith('wrong');
    expect(document.querySelector('.duel-edge')).toBeNull();
    expect(document.querySelectorAll('.duel-progress i.done')).toHaveLength(2);
  });
});
