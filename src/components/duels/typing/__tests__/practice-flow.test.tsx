import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KanaClimbPractice } from '../KanaClimbPractice';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
// o jsdom não mede caminhos SVG: a trilha animada não importa aqui
vi.mock('../KanaClimbTrack', () => ({ KanaClimbTrack: () => null }));

// duas fases curtas (a UI mostra "de 5", mas a subida termina quando acabam as fases recebidas)
const stages = [{ kind: 'words', words: ['あ', 'い'] }, { kind: 'sentence', words: ['う'] }];
const field = () => screen.getByLabelText('Digite a palavra em romaji') as HTMLInputElement;
const send = (romaji: string) => { fireEvent.change(field(), { target: { value: romaji } }); fireEvent.keyDown(field(), { key: 'Enter' }); };
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ stages }) })));
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('treino do KanaClimb', () => {
  it('só a largada tem contagem: ao terminar uma fase a próxima começa na hora, sem pausa nem tela de checkpoint', async () => {
    render(<KanaClimbPractice />);
    await advance(100);
    expect(screen.getByText(/FASE 1 · PREPARE-SE/)).toBeDefined();
    await advance(3600);
    send('a'); send('i');
    await advance(60);
    // fase 2 já em andamento: campo ativo, sem "PREPARE-SE" e sem "CHECKPOINT"
    expect(screen.getByText(/Fase 2 de 5/)).toBeDefined();
    expect(screen.queryByText(/PREPARE-SE/)).toBeNull();
    expect(screen.queryByText(/CHECKPOINT/)).toBeNull();
    expect(field().disabled).toBe(false);
    send('u');
    await advance(60);
    expect(screen.getByText(/Subida concluída|Novo recorde/)).toBeDefined();
  });

  it('palavra errada soma 3 s ao tempo e não conta para o kana por minuto', async () => {
    render(<KanaClimbPractice />);
    await advance(100);
    await advance(3600);
    send('a'); send('o');   // い errado
    await advance(60);
    send('u');
    await advance(60);
    // 3 s de penalidade (+ um instante de digitação): o relógio total mostra 0:03
    expect(screen.getByText('0:03')).toBeDefined();
    const kpm = Number(screen.getByText('Kana/min').previousElementSibling?.textContent);
    // 2 de 3 kana certos (あ e う) em ~3 s → no máximo ~40 kana/min; com a palavra errada contada seria ~60
    expect(kpm).toBeLessThan(45);
    expect(screen.getByText('2/3')).toBeDefined();
  });
});
