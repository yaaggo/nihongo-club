import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { generateExerciseQuestions, toClientQuestion, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { MODULES } from '@/lib/content/data';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QUESTION_DIFFICULTY, type QuestionKind } from '@/lib/exercises/difficulty';
import { QuestionInstruction, TaskIconBadge } from '../QuestionInstruction';
import { DirectionChip } from '../DirectionChip';
import { directionFor, emphasisFor, splitInstruction, taskIconFor } from '../question-meta';

const kinds = Object.keys(QUESTION_DIFFICULTY) as QuestionKind[];
const base: ClientQuestion = { id: 'q', format: 'choice', type: 'char_to_romaji', prompt: 'か', options: ['ka'] };

describe('instrução e direção das questões', () => {
  it('todo tipo de questão tem direção definida', () => {
    for (const kind of kinds) expect(directionFor(kind), kind).toBeDefined();
  });

  it('o trecho em destaque existe no enunciado gerado de cada tipo', () => {
    const moduleId = 'hiragana-linha-r';
    const found = new Map<QuestionKind, string>();
    for (let round = 0; round < 60 && found.size < kinds.length; round++) {
      for (const q of generateExerciseQuestions('mixed', 56, getCumulativeCharacters(moduleId), getCumulativeWords(moduleId), { currentModuleId: moduleId, modules: MODULES, profile: 'progressive' })) {
        const client = toClientQuestion(q);
        if (client.kind && client.promptSubtext) found.set(client.kind, client.promptSubtext);
      }
    }
    for (const [kind, text] of found) {
      const emphasis = emphasisFor(kind);
      if (emphasis) expect(text, kind).toContain(emphasis);
      const [before, strong, after] = splitInstruction(text, kind);
      expect(before + strong + after).toBe(text);
    }
  });

  it('realça só a ação, em vermelho e negrito, e o ícone do tipo de tarefa vai no canto direito do cartão', () => {
    const question: ClientQuestion = { ...base, kind: 'char-type-romaji', format: 'typed', promptSubtext: 'Digite o romaji deste caractere' };
    render(<><QuestionInstruction question={question} /><TaskIconBadge question={question} /></>);
    const strong = screen.getByText('Digite o romaji');
    expect(strong.tagName).toBe('STRONG');
    expect(strong.className).toContain('text-[#EF4444]');
    expect(strong.className).toContain('font-bold');
    const icon = screen.getByRole('img', { name: 'Digite a resposta' });
    expect(icon.className).toContain('right-3');
    expect(icon.parentElement?.querySelector('h2')?.contains(icon)).toBe(false);
  });

  it('usa um ícone por tipo de tarefa', () => {
    expect(taskIconFor('char-choice-romaji', 'choice')).toBe('choice');
    expect(taskIconFor('char-type-romaji', 'typed')).toBe('type');
    expect(taskIconFor('romaji-tiles-word', 'tiles')).toBe('tiles');
    expect(taskIconFor('audio-tiles-word', 'tiles')).toBe('audio');
    expect(taskIconFor('char-connections', 'connections')).toBe('connections');
  });

  it('mostra a biimplicação com o lado recebido e o lado da resposta', () => {
    const { container } = render(<DirectionChip kind="romaji-choice-char" />);
    const chip = container.querySelector('.direction-chip')!;
    expect(chip.getAttribute('data-from')).toBe('romaji');
    expect(chip.getAttribute('data-to')).toBe('hiragana');
    expect(chip.getAttribute('aria-label')).toBe('Romaji ⇄ Hiragana');
    expect(chip.className).toContain('left-3');
    // Só símbolos visíveis; os nomes ficam apenas para leitores de tela.
    const visible = [...chip.querySelectorAll('span')].filter(el => !el.classList.contains('sr-only') && el.querySelector('span') === null && el.textContent).map(el => el.textContent);
    expect(visible.join(' ')).toBe('Aa あ');
    expect([...chip.querySelectorAll('.sr-only')].map(el => el.textContent)).toEqual(['Romaji', 'Hiragana']);
    expect(chip.querySelector('.hidden')).toBeNull();
    expect(screen.queryByTitle('Tradução entre línguas')).toBeNull();
  });

  it('as conexões mantêm o selo com texto no cabeçalho', () => {
    const { container } = render(<DirectionChip kind="char-connections" inline labeled />);
    expect(container.querySelector('.direction-chip')?.className).toContain('ml-auto');
    expect(container.textContent).toContain('Romaji');
    expect(container.textContent).toContain('Hiragana');
  });

  it('marca as questões de tradução com o ícone de tradução entre línguas', () => {
    for (const kind of ['word-choice-meaning', 'word-type-meaning', 'meaning-tiles-word', 'audio-choice-meaning'] as const) {
      const { unmount } = render(<DirectionChip kind={kind} />);
      expect(screen.getByTitle('Tradução entre línguas'), kind).toBeDefined();
      unmount();
    }
    const { unmount } = render(<DirectionChip kind="word-choice-romaji" />);
    expect(screen.queryByTitle('Tradução entre línguas')).toBeNull();
    unmount();
  });
});
