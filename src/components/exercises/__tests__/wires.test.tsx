import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateExerciseQuestions, toClientQuestion, getCumulativeCharacters, getCumulativeWords, type ClientQuestion, type GeneratedQuestion } from '@/lib/exercises/generator';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { isWiresKind } from '@/lib/exercises/difficulty';
import { MODULES } from '@/lib/content/data';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey } from '@/lib/exercises/connections';
import { QuestionStage } from '../QuestionStage';
import { wiresSides } from '../question-meta';
import { WiresAnswer } from '../WiresAnswer';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const moduleId = 'hiragana-linha-r';
type WiresKind = 'char-wires' | 'word-wires' | 'word-meaning-wires' | 'meaning-word-wires';
function wiresQuestion(kind: WiresKind): GeneratedQuestion {
  for (let round = 0; round < 80; round++) {
    const found = generateExerciseQuestions('mixed', 56, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { currentModuleId: moduleId, modules: MODULES, profile: 'progressive' }).find(q => q.kind === kind);
    if (found) return found;
  }
  throw new Error(`sem ${kind}`);
}
const isPair = (question: ClientQuestion, a: string, b: string) => question.connections!.pairHashes.includes(hashAnswer(connectionPairKey([a, b])));
const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-tile="${id}"]`)!;
const connect = (a: string, b: string) => { fireEvent.click(tileEl(a)); fireEvent.click(tileEl(b)); };

describe('exercício de fios: geração', () => {
  it.each(['char-wires', 'word-wires', 'word-meaning-wires', 'meaning-word-wires'] as const)('%s tem 4 pares em 8 peças, dificuldade média e chaves privadas', kind => {
    const q = wiresQuestion(kind);
    expect(isWiresKind(q.kind)).toBe(true);
    expect(q.difficulty).toBe(kind === 'meaning-word-wires' ? 3 : 2);
    expect(q.format).toBe('connections');
    expect(q.connections!.tiles).toHaveLength(8);
    expect(q.connections!.requiredPairs).toBe(4);
    const sides = wiresSides(kind);
    expect(q.connections!.tiles.filter(t => t.script === sides.left)).toHaveLength(4);
    expect(q.connections!.tiles.filter(t => t.script === sides.right)).toHaveLength(4);
    expect(isAnswerCorrect('connections', q.correctAnswer, q.accepted)).toBe(true);
    const client = toClientQuestion(q);
    expect(client).not.toHaveProperty('accepted');
    expect(client).not.toHaveProperty('correctAnswer');
  });

  it('aparece com moderação e usa fios de palavras no máximo uma vez por rodada', () => {
    for (let run = 0; run < 15; run++) {
      const questions = generateExerciseQuestions('mixed', 40, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { currentModuleId: moduleId, modules: MODULES, profile: 'progressive' });
      expect(questions.filter(q => q.kind === 'word-wires').length).toBeLessThanOrEqual(1);
      expect(questions.filter(q => q.kind === 'char-wires').length).toBeLessThanOrEqual(4);
    }
  });
});

describe('exercício de fios: interação', () => {
  const setup = (kind: WiresKind = 'char-wires', extra: Partial<React.ComponentProps<typeof WiresAnswer>> = {}) => {
    const question = toClientQuestion(wiresQuestion(kind));
    const onAnswer = vi.fn(), onIncorrectAttempt = vi.fn();
    render(<WiresAnswer question={question} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt} {...extra} />);
    const sides = wiresSides(kind);
    const left = question.connections!.tiles.filter(t => t.script === sides.left), right = question.connections!.tiles.filter(t => t.script === sides.right);
    const match = (l: string) => right.find(r => isPair(question, l, r.id))!.id;
    return { question, onAnswer, onIncorrectAttempt, left, right, match };
  };
  beforeEach(() => { vi.useFakeTimers(); });

  it('não tem botão de confirmar nem cronômetro próprio; confere sozinho ao ligar o quarto fio', () => {
    const { left, match, onAnswer } = setup();
    expect(screen.queryByRole('button', { name: /confirmar/i })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\d{2}:\d{2}/);
    for (const l of left) connect(l.id, match(l.id));
    expect(onAnswer).not.toHaveBeenCalled(); // espera a animação dos fios verdes
    act(() => { vi.advanceTimersByTime(700); });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('.wires-path[data-done]')).toHaveLength(4);
  });

  it('com fios errados, mantém só os certos e registra o erro uma única vez', () => {
    const { left, right, match, onAnswer, onIncorrectAttempt } = setup();
    // Cruza os dois primeiros pares e acerta os outros dois.
    connect(left[0].id, match(left[1].id)); connect(left[1].id, match(left[0].id));
    connect(left[2].id, match(left[2].id)); connect(left[3].id, match(left[3].id));
    expect(onIncorrectAttempt).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('.wires-path[data-wrong]')).toHaveLength(2);
    act(() => { vi.advanceTimersByTime(1200); });
    expect(document.querySelectorAll('.wires-path')).toHaveLength(2);
    expect(tileEl(left[2].id).dataset.connected).toBe('true');
    expect(tileEl(left[0].id).dataset.connected).toBeUndefined();
    expect(onAnswer).not.toHaveBeenCalled();
    // Refaz os dois fios restantes: a resposta oficial continua sendo a do primeiro erro.
    connect(left[0].id, match(left[0].id)); connect(left[1].id, match(left[1].id));
    act(() => { vi.advanceTimersByTime(700); });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer.mock.calls[0][0]).toBe(onIncorrectAttempt.mock.calls[0][0]);
    expect(onIncorrectAttempt).toHaveBeenCalledTimes(1);
    void right;
  });

  it('clicar num item já ligado desfaz o fio e Limpar remove todos', () => {
    const { left, match } = setup();
    connect(left[0].id, match(left[0].id)); connect(left[1].id, match(left[1].id));
    expect(document.querySelectorAll('.wires-path')).toHaveLength(2);
    fireEvent.click(tileEl(left[0].id));
    expect(document.querySelectorAll('.wires-path')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Limpar/ }));
    expect(document.querySelectorAll('.wires-path')).toHaveLength(0);
    expect(screen.getByText('0', { selector: 'strong' })).toBeDefined();
  });

  it('ligar a um item já ligado troca o fio, e itens do mesmo lado só trocam a seleção', () => {
    const { left, right } = setup();
    connect(left[0].id, right[0].id);
    connect(left[1].id, right[0].id); // a direita já tinha fio: ele passa para o novo item
    expect(document.querySelectorAll('.wires-path')).toHaveLength(1);
    expect(tileEl(left[1].id).dataset.connected).toBe('true');
    expect(tileEl(left[0].id).dataset.connected).toBeUndefined();
    fireEvent.click(tileEl(left[2].id)); fireEvent.click(tileEl(left[3].id)); // dois da esquerda: nenhum fio novo
    expect(document.querySelectorAll('.wires-path')).toHaveLength(1);
    expect(tileEl(left[3].id).dataset.pending).toBe('true');
  });

  it('em modo competitivo envia a resposta de uma vez, sem conferir no cliente', () => {
    const { left, right, onAnswer, onIncorrectAttempt } = setup('char-wires', { serverOnly: true });
    left.forEach((l, index) => connect(l.id, right[index].id));
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onIncorrectAttempt).not.toHaveBeenCalled();
  });

  it('ignora cliques quando desabilitado', () => {
    const { left, right } = setup('char-wires', { disabled: true });
    fireEvent.click(tileEl(left[0].id)); fireEvent.click(tileEl(right[0].id));
    expect(document.querySelectorAll('.wires-path')).toHaveLength(0);
  });
});

describe('fios de significado (português ↔ japonês)', () => {
  it.each([['word-meaning-wires', 'kana', 'meaning'], ['meaning-word-wires', 'meaning', 'kana']] as const)('%s coloca %s à esquerda e %s à direita, com significados únicos e curtos', (kind, leftScript, rightScript) => {
    const question = toClientQuestion(wiresQuestion(kind));
    render(<WiresAnswer question={question} onAnswer={() => {}} />);
    const columns = document.querySelectorAll('.wires-column');
    expect([...columns[0].querySelectorAll('.wires-tile')].every(el => (el as HTMLElement).dataset.script === leftScript)).toBe(true);
    expect([...columns[1].querySelectorAll('.wires-tile')].every(el => (el as HTMLElement).dataset.script === rightScript)).toBe(true);
    const meanings = question.connections!.tiles.filter(t => t.script === 'meaning').map(t => t.text);
    expect(new Set(meanings).size).toBe(4);
    expect(meanings.every(text => text.length <= 13)).toBe(true);
  });

  it.each(['word-meaning-wires', 'meaning-word-wires'] as const)('%s confere os fios e aceita a resposta certa', kind => {
    vi.useFakeTimers();
    const question = toClientQuestion(wiresQuestion(kind));
    const onAnswer = vi.fn();
    render(<WiresAnswer question={question} onAnswer={onAnswer} />);
    const sides = wiresSides(kind);
    const left = question.connections!.tiles.filter(t => t.script === sides.left), right = question.connections!.tiles.filter(t => t.script === sides.right);
    for (const l of left) connect(l.id, right.find(r => isPair(question, l.id, r.id))!.id);
    act(() => { vi.advanceTimersByTime(700); });
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it('o enunciado diz o que ligar em cada sentido', () => {
    const toJapanese = toClientQuestion(wiresQuestion('meaning-word-wires'));
    render(<QuestionStage question={toJapanese} onAnswer={() => {}} />);
    expect(screen.getByText('Conecte cada significado').tagName).toBe('STRONG');
    expect(document.querySelector('.direction-chip')?.getAttribute('aria-label')).toBe('Português ⇄ Japonês');
  });
});

describe('exercício de fios no padrão das telas de pergunta', () => {
  it('mostra instrução em destaque, selo ⇄, ícone dos fios e nenhum botão Confirmar', () => {
    const question = toClientQuestion(wiresQuestion('char-wires'));
    render(<QuestionStage question={question} srTitle="Linha R — Desafio final" onAnswer={() => {}} />);
    const strong = screen.getByText('Conecte cada hiragana');
    expect(strong.tagName).toBe('STRONG');
    expect(strong.className).toContain('text-[#EF4444]');
    expect(document.querySelector('.direction-chip')?.getAttribute('aria-label')).toBe('Hiragana ⇄ Romaji');
    expect(screen.queryByRole('img', { name: 'Ligue com fios' })).toBeNull(); // sem ícone de categoria
    expect(screen.queryByRole('button', { name: /confirmar/i })).toBeNull();
    expect(document.querySelectorAll('.wires-tile')).toHaveLength(8);
    // O título visual da atividade não aparece: só para leitores de tela.
    expect(screen.getByText('Linha R — Desafio final').className).toContain('sr-only');
  });
});
