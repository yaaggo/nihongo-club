import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateExerciseQuestions, toClientQuestion, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey } from '@/lib/exercises/connections';
import { MODULES } from '@/lib/content/data';
import { wiresSides } from '../question-meta';
import { WiresAnswer } from '../WiresAnswer';

const moduleId = 'hiragana-linha-r';
const question = (() => {
  for (let round = 0; round < 80; round++) {
    const found = generateExerciseQuestions('mixed', 56, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { currentModuleId: moduleId, modules: MODULES, profile: 'progressive' }).find(q => q.kind === 'char-wires');
    if (found) return toClientQuestion(found);
  }
  throw new Error('sem char-wires');
})();
const sides = wiresSides('char-wires');
const left = question.connections!.tiles.filter(t => t.script === sides.left), right = question.connections!.tiles.filter(t => t.script === sides.right);
const isPair = (a: string, b: string) => question.connections!.pairHashes.includes(hashAnswer(connectionPairKey([a, b])));
const match = (l: string) => right.find(r => isPair(l, r.id))!.id;
const tile = (id: string) => document.querySelector<HTMLElement>(`[data-tile="${id}"]`)!;
const wires = () => document.querySelectorAll('.wires-path').length;

/** Um toque como o navegador faz: apertar e soltar (opcionalmente com a mão tremendo) e, por fim, o "click". */
function tap(id: string, { jitter = 0, click = true, type = 'touch' }: { jitter?: number; click?: boolean; type?: string } = {}) {
  const el = tile(id), base = { pointerId: 1, pointerType: type, button: 0, clientX: 100, clientY: 100 };
  fireEvent.pointerDown(el, base);
  if (jitter) fireEvent.pointerMove(el, { ...base, clientX: 100 + jitter, clientY: 100 + jitter / 2 });
  fireEvent.pointerUp(el, { ...base, clientX: 100 + jitter, clientY: 100 + jitter / 2 });
  if (click) fireEvent.click(el, { detail: 1 });
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const mount = () => { const onAnswer = vi.fn(); render(<WiresAnswer question={question} onAnswer={onAnswer} onIncorrectAttempt={vi.fn()} />); return onAnswer; };

describe('fios: toques rápidos nunca se perdem', () => {
  it('dois toques seguidos ligam o par (mouse ou dedo)', () => {
    mount();
    for (const type of ['mouse', 'touch']) {
      tap(left[0].id, { type }); tap(match(left[0].id), { type });
      expect(wires()).toBe(1);
      tap(left[0].id, { type });                                   // desfaz para repetir com o outro tipo de ponteiro
      expect(wires()).toBe(0);
    }
  });
  it('um toque "tremido" (a mão anda 8 px entre apertar e soltar) continua sendo um toque, e não um arrasto engolido', () => {
    mount();
    tap(left[0].id, { jitter: 8 });
    expect(tile(left[0].id).dataset.pending).toBe('true');
    tap(match(left[0].id), { jitter: 8 });
    expect(wires()).toBe(1);
  });
  it('o segundo toque do par, com a mão tremendo bastante (20 px), não apaga a escolha do primeiro', () => {
    mount();
    tap(left[0].id);
    tap(match(left[0].id), { jitter: 20 });
    expect(wires()).toBe(1);
  });
  it('mesmo quando o navegador não gera o "click" depois de soltar, o toque vale', () => {
    mount();
    tap(left[1].id, { click: false });
    tap(match(left[1].id), { click: false });
    expect(wires()).toBe(1);
  });
  it('o "click" que vem depois do toque não conta uma segunda vez (não desfaz nem refaz a seleção)', () => {
    mount();
    tap(left[0].id);
    expect(tile(left[0].id).dataset.pending).toBe('true');          // com a contagem em dobro, o segundo evento desmarcaria
    tap(match(left[0].id));
    expect(wires()).toBe(1);
    expect(tile(left[0].id).dataset.connected).toBe('true');
  });
  it('vários toques dentro do MESMO ciclo de renderização (rapidíssimo) ligam os quatro pares', () => {
    mount();
    act(() => { for (const item of left.slice(0, 3)) { tap(item.id); tap(match(item.id)); } });
    expect(wires()).toBe(3);
  });
  it('cliques de teclado/leitor de tela (sem ponteiro) continuam funcionando', () => {
    mount();
    fireEvent.click(tile(left[2].id)); fireEvent.click(tile(match(left[2].id)));
    expect(wires()).toBe(1);
  });
  it('arrastar de um item até o par do outro lado liga os dois; soltar fora ou do mesmo lado não liga nada', () => {
    mount();
    const dragTo = (from: string, to: string | null) => {
      const base = { pointerId: 2, pointerType: 'mouse', button: 0 };
      fireEvent.pointerDown(tile(from), { ...base, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(tile(from), { ...base, clientX: 60, clientY: 40 });
      // com a captura do ponteiro, soltar fora do item chega ao quadro (não a um item)
      fireEvent.pointerUp(to ? tile(to) : document.querySelector('.wires')!, { ...base, clientX: 120, clientY: 60 });
    };
    dragTo(left[0].id, match(left[0].id));
    expect(wires()).toBe(1);
    dragTo(left[1].id, left[2].id);
    dragTo(left[1].id, null);
    expect(wires()).toBe(1);
  });
  it('uma soltura fora do quadro não deixa o estado preso: o toque seguinte é registrado normalmente', () => {
    mount();
    const base = { pointerId: 3, pointerType: 'mouse', button: 0 };
    fireEvent.pointerDown(tile(left[0].id), { ...base, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(tile(left[0].id), { ...base, clientX: 90, clientY: 90 });
    fireEvent.pointerCancel(tile(left[0].id), base);                 // saiu da janela ou o sistema interrompeu
    tap(left[0].id);
    expect(tile(left[0].id).dataset.pending).toBe('true');           // o primeiro toque depois do arrasto interrompido NÃO é engolido
    tap(match(left[0].id));
    expect(wires()).toBe(1);
  });
  it('botão direito do mouse não escolhe item', () => {
    mount();
    const el = tile(left[0].id), base = { pointerId: 4, pointerType: 'mouse', button: 2, clientX: 5, clientY: 5 };
    fireEvent.pointerDown(el, base); fireEvent.pointerUp(el, base);
    expect(tile(left[0].id).dataset.pending).toBeUndefined();
  });
  it('fecha o quadro certo: quatro pares por toques rápidos confere sozinho', () => {
    const onAnswer = mount();
    for (const item of left) { tap(item.id, { jitter: 5 }); tap(match(item.id), { jitter: 5 }); }
    act(() => { vi.advanceTimersByTime(800); });
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });
});
