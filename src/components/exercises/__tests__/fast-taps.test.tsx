import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateExerciseQuestions, toClientQuestion, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey } from '@/lib/exercises/connections';
import { MODULES } from '@/lib/content/data';
import { ConnectionsAnswer } from '../ConnectionsAnswer';
import { QuestionAnswer } from '../QuestionAnswer';
import { usePointerTap, TAP_SLOP_PX } from '../use-pointer-tap';
import type { ClientQuestion } from '@/lib/exercises/generator';

const moduleId = 'hiragana-linha-r';
function boardQuestion(): ClientQuestion {
  for (let round = 0; round < 80; round++) {
    const found = generateExerciseQuestions('mixed', 56, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { currentModuleId: moduleId, modules: MODULES, profile: 'progressive' }).find(q => q.kind === 'char-connections');
    if (found) return toClientQuestion(found);
  }
  throw new Error('sem char-connections');
}
const point = (x: number, y: number, extra = {}) => ({ pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: y, ...extra });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('usePointerTap', () => {
  const setup = (enabled = true) => {
    const onTap = vi.fn();
    const { result } = renderHook(() => usePointerTap(onTap, enabled));
    const element = (id: string) => ({ closest: () => ({ dataset: { tap: id } }) });
    const down = (id: string, x = 0, y = 0, extra = {}) => result.current.containerProps.onPointerDown({ target: element(id), pointerType: 'touch', button: 0, clientX: x, clientY: y, ...extra } as never);
    const up = (id: string, x = 0, y = 0) => result.current.containerProps.onPointerUp({ target: element(id), clientX: x, clientY: y } as never);
    return { onTap, result, down, up };
  };
  it('toque no mesmo item vale; o click que vem depois não conta de novo', () => {
    const { onTap, result, down, up } = setup();
    down('a'); up('a');
    expect(onTap).toHaveBeenCalledTimes(1);
    result.current.click('a');
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('soltar num vizinho a poucos pixels continua sendo o toque no item apertado', () => {
    const { onTap, down, up } = setup();
    down('a', 100, 100); up('b', 100 + TAP_SLOP_PX - 2, 100);
    expect(onTap).toHaveBeenCalledWith('a');
  });
  it('arrastar para longe (acima do limite) não é toque', () => {
    const { onTap, down, up } = setup();
    down('a', 0, 0); up('b', TAP_SLOP_PX + 30, 0);
    expect(onTap).not.toHaveBeenCalled();
  });
  it('clique sem ponteiro (teclado, leitor de tela) vale', () => {
    const { onTap, result } = setup();
    result.current.click('c');
    expect(onTap).toHaveBeenCalledWith('c');
  });
  it('desligado ou com botão direito do mouse, ignora', () => {
    const off = setup(false);
    off.down('a'); off.up('a');
    expect(off.onTap).not.toHaveBeenCalled();
    const right = setup();
    right.down('a', 0, 0, { pointerType: 'mouse', button: 2 }); right.up('a');
    expect(right.onTap).not.toHaveBeenCalled();
  });
  it('pointercancel descarta o toque em andamento', () => {
    const { onTap, result, down, up } = setup();
    down('a'); result.current.containerProps.onPointerCancel(); up('a');
    expect(onTap).not.toHaveBeenCalled();
  });
});

describe('conexões em grade: toques rápidos', () => {
  const question = boardQuestion();
  const tiles = question.connections!.tiles;
  const romaji = tiles.filter(t => t.script === 'romaji');
  const isPair = (a: string, b: string) => question.connections!.pairHashes.includes(hashAnswer(connectionPairKey([a, b])));
  // o tabuleiro tem peças extras sem par: usa só as que têm
  const kana = tiles.filter(t => t.script === 'kana' && romaji.some(r => isPair(t.id, r.id)));
  const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-tap="${id}"]`)!;
  const tap = (id: string, jitter = 0, click = true) => {
    const el = tileEl(id);
    fireEvent.pointerDown(el, point(50, 50)); fireEvent.pointerUp(el, point(50 + jitter, 50 + jitter / 2));
    if (click) fireEvent.click(el, { detail: 1 });
  };
  const paired = () => document.querySelectorAll('.connections-tile.is-paired').length;
  const mate = (id: string) => romaji.find(r => isPair(id, r.id))!.id;

  it('dois toques seguidos marcam o par, também com a mão tremendo e sem o click do navegador', () => {
    render(<ConnectionsAnswer question={question} onAnswer={vi.fn()} />);
    tap(kana[0].id, 9); tap(mate(kana[0].id), 9);
    expect(paired()).toBe(2);
    tap(kana[1].id, 0, false); tap(mate(kana[1].id), 0, false);
    expect(paired()).toBe(4);
  });
  it('o click depois do toque não desfaz nem refaz a escolha', () => {
    render(<ConnectionsAnswer question={question} onAnswer={vi.fn()} />);
    tap(kana[0].id);
    expect(tileEl(kana[0].id).className).toContain('is-pending');
  });
  it('toca de novo num par marcado para desfazer, mesmo depressa', () => {
    render(<ConnectionsAnswer question={question} onAnswer={vi.fn()} />);
    tap(kana[0].id); tap(mate(kana[0].id));
    expect(paired()).toBe(2);
    tap(kana[0].id, 6);
    expect(paired()).toBe(0);
  });
  it('vários toques no mesmo ciclo de renderização marcam todos os pares', () => {
    render(<ConnectionsAnswer question={question} onAnswer={vi.fn()} />);
    act(() => { for (const item of kana.slice(0, 2)) { tap(item.id); tap(mate(item.id)); } });
    expect(paired()).toBe(4);
  });
  it('cliques sem ponteiro continuam funcionando', () => {
    render(<ConnectionsAnswer question={question} onAnswer={vi.fn()} />);
    fireEvent.click(tileEl(kana[2].id)); fireEvent.click(tileEl(mate(kana[2].id)));
    expect(paired()).toBe(2);
  });
});

describe('montagem: teclas tocadas depressa', () => {
  const tiles: ClientQuestion = { id: 'q', kind: 'romaji-tiles-chars', format: 'tiles', type: 'romaji_to_char', prompt: 'aiu', options: ['あ', 'い', 'う', 'え'] };
  const key = (text: string) => [...document.querySelectorAll<HTMLElement>('[data-tap]')].find(el => el.textContent === text)!;
  const built = () => document.querySelector('[aria-label="Palavra montada"]')!.textContent!;
  const tapKey = (text: string, jitter = 0) => { const el = key(text); fireEvent.pointerDown(el, point(20, 20)); fireEvent.pointerUp(el, point(20 + jitter, 20)); fireEvent.click(el, { detail: 1 }); };

  it('cada toque rápido (mesmo tremido) coloca UMA letra, sem perder nem duplicar', () => {
    render(<QuestionAnswer question={tiles} onAnswer={vi.fn()} />);
    tapKey('あ', 7); tapKey('い', 11); tapKey('う', 3); tapKey('あ');
    expect(built()).toBe('あいうあ');
  });
  it('muitos toques no mesmo ciclo de renderização mantêm a ordem', () => {
    render(<QuestionAnswer question={tiles} onAnswer={vi.fn()} />);
    act(() => { for (const letter of ['え', 'う', 'い', 'あ']) tapKey(letter); });
    expect(built()).toBe('えういあ');
  });
  it('clique de teclado coloca a letra', () => {
    render(<QuestionAnswer question={tiles} onAnswer={vi.fn()} />);
    fireEvent.click(key('う'));
    expect(built()).toBe('う');
  });
  it('desabilitado, não coloca letra', () => {
    render(<QuestionAnswer question={tiles} onAnswer={vi.fn()} disabled />);
    tapKey('あ');
    expect(document.querySelector('[aria-label="Palavra montada"]')!.textContent).not.toContain('あ');
  });
});
