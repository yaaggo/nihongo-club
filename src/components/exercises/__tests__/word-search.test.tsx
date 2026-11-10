import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion } from '@/lib/exercises/generator';
import { wordSearchAnswer } from '@/lib/exercises/word-search';
import { QuestionStage } from '../QuestionStage';

afterEach(() => { cleanup(); vi.useRealTimers(); });

let generated: ReturnType<typeof generateExerciseQuestions>[number];
const make = () => { generated = generateExerciseQuestions('mixed', 1, getCumulativeCharacters('hiragana-linha-k'), getCumulativeWords('hiragana-linha-k'), { onlyKind: 'word-search' })[0]; return toClientQuestion(generated); };
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const locate = (cells: string[], word: string) => {
  const letters = [...word];
  for (const [dr, dc] of DIRS) for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const er = row + dr * (letters.length - 1), ec = col + dc * (letters.length - 1);
    if (er < 0 || er > 4 || ec < 0 || ec > 4) continue;
    if (letters.every((c, k) => cells[(row + dr * k) * 5 + col + dc * k] === c)) return [row * 5 + col, er * 5 + ec] as const;
  }
  throw new Error(word);
};

function setup(onAnswer = vi.fn()) {
  const question = make();
  render(<QuestionStage question={question} onAnswer={onAnswer} fitViewport={false} />);
  const grid = screen.getByRole('group', { name: /Grade do caça-palavras/ });
  vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 500, height: 500, right: 500, bottom: 500, x: 0, y: 0, toJSON: () => ({}) });
  const at = (index: number) => ({ clientX: (index % 5) * 100 + 50, clientY: Math.floor(index / 5) * 100 + 50, pointerId: 1 });
  const drag = (start: number, end: number) => { fireEvent.pointerDown(grid, at(start)); fireEvent.pointerMove(grid, at(end)); fireEvent.pointerUp(grid, at(end)); };
  const tap = (index: number) => { fireEvent.pointerDown(grid, at(index)); fireEvent.pointerUp(grid, at(index)); };
  return { question, grid, drag, tap, onAnswer };
}
const done = () => document.querySelectorAll('.wordsearch-list li[data-done]').length;

describe('caça-palavras: tela', () => {
  it('segue o padrão: instrução em destaque, grade 5x5, lista com leitura e significado, sem selo, cronômetro, embaralhar nem confirmar', () => {
    const { question } = setup();
    const instruction = screen.getByText('Encontre as palavras');
    expect(instruction.className).toMatch(/EF4444|red|text-\[#/i);
    expect(document.querySelectorAll('.wordsearch-cell')).toHaveLength(25);
    for (const word of question.wordSearch!.words) {
      expect(screen.getAllByText(word.kana).length).toBeGreaterThan(0);
      expect(screen.getByText(word.meaning)).toBeTruthy();
    }
    expect(document.querySelector('.direction-chip')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(25);
    expect(document.body.textContent).not.toMatch(/Embaralhar|Confirmar|\d\d:\d\d/);
  });

  it('permite selecionar começo e fim por teclado e cancelar com Escape', () => {
    const {question,grid}=setup();
    const [start,end]=locate(question.wordSearch!.cells,question.wordSearch!.words[0].kana);
    const cell=(index:number)=>grid.querySelector<HTMLButtonElement>(`[data-cell="${index}"]`)!;
    fireEvent.keyDown(cell(start),{key:'Enter'});
    expect(cell(start).getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(cell(start),{key:'Escape'});
    expect(cell(start).getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(cell(start),{key:'Enter'});
    fireEvent.keyDown(cell(end),{key:'Enter'});
    expect(done()).toBe(1);
    act(()=>cell(0).focus());fireEvent.keyDown(cell(0),{key:'ArrowRight'});
    expect(document.activeElement).toBe(cell(1));
  });
  it('um trecho que não é palavra não marca nada', () => {
    const { question, grid, drag } = setup();
    const { cells, words } = question.wordSearch!;
    const isWord = (a: number, b: number) => words.some(word => word.kana === cells[a] + cells[b] || word.kana === cells[b] + cells[a]);
    const start = cells.findIndex((_, index) => index < 24 && index % 5 < 4 && !isWord(index, index + 1));
    expect(start).toBeGreaterThanOrEqual(0);
    drag(start, start + 1);
    expect(done()).toBe(0);
    expect(grid.querySelector('[data-kind=wrong]')).not.toBeNull();
  });

  it('acha palavras arrastando em qualquer sentido e envia a resposta ao achar a última', () => {
    vi.useFakeTimers();
    const onAnswer = vi.fn();
    const { question, drag } = setup(onAnswer);
    const words = question.wordSearch!.words;
    const placements: Array<{ kana: string; start: number; end: number }> = [];
    words.forEach((word, index) => {
      const [start, end] = locate(question.wordSearch!.cells, word.kana);
      placements.push({ kana: word.kana, start, end });
      // Alterna o sentido do arrasto: o caça-palavras aceita de trás para frente.
      if (index % 2) drag(end, start); else drag(start, end);
      expect(done()).toBe(index + 1);
    });
    expect(onAnswer).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(700); });
    expect(onAnswer).toHaveBeenCalledWith(wordSearchAnswer(placements));
    // O gabarito do servidor é o mesmo, qualquer que seja o sentido do arrasto.
    expect(wordSearchAnswer(placements)).toBe(generated.correctAnswer);
  });

  it('também funciona tocando no começo e depois no fim', () => {
    const { question, tap } = setup();
    const [start, end] = locate(question.wordSearch!.cells, question.wordSearch!.words[0].kana);
    tap(start); tap(end);
    expect(done()).toBe(1);
  });
});
