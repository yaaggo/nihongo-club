import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { generateExerciseQuestions, toClientQuestion, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { MODULES } from '@/lib/content/data';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QUESTION_DIFFICULTY, type QuestionKind } from '@/lib/exercises/difficulty';
import { QuestionInstruction } from '../QuestionInstruction';
import { QuestionPrompt } from '../QuestionPrompt';
import { DirectionChip } from '../DirectionChip';
import { directionFor, emphasisFor, splitInstruction, wiresSides } from '../question-meta';

const kinds = Object.keys(QUESTION_DIFFICULTY) as QuestionKind[];
const base: ClientQuestion = { id: 'q', format: 'choice', type: 'char_to_romaji', prompt: 'か', options: ['ka'] };

describe('instrução e direção das questões', () => {
  it('todo tipo de questão tem direção definida', () => {
    for (const kind of kinds.filter(kind => kind !== 'word-search')) expect(directionFor(kind), kind).toBeDefined();
    expect(directionFor('word-search')).toBeUndefined(); // o caça-palavras não converte nada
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

  it('realça só a ação, em vermelho e semi-negrito, sem ícone de categoria', () => {
    const question: ClientQuestion = { ...base, kind: 'char-type-romaji', format: 'typed', promptSubtext: 'Digite o romaji deste caractere' };
    const { container } = render(<QuestionInstruction question={question} />);
    const strong = screen.getByText('Digite o romaji');
    expect(strong.tagName).toBe('STRONG');
    expect(strong.className).toContain('text-[#F87171]');
    expect(strong.className).toContain('font-bold');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('mostra a biimplicação com o lado recebido e o lado da resposta', () => {
    const { container } = render(<DirectionChip kind="romaji-choice-char" inline />);
    const chip = container.querySelector('.direction-chip')!;
    expect(chip.getAttribute('data-from')).toBe('romaji');
    expect(chip.getAttribute('data-to')).toBe('hiragana');
    expect(chip.getAttribute('aria-label')).toBe('Romaji ⇄ Hiragana');
    expect(chip.className).not.toContain('absolute'); // não fica mais no canto do cartão
    // Só símbolos visíveis; os nomes ficam apenas para leitores de tela.
    const visible = [...chip.querySelectorAll('span')].filter(el => !el.classList.contains('sr-only') && el.querySelector('span') === null && el.textContent).map(el => el.textContent);
    expect(visible.join(' ')).toBe('Aa あ');
    expect([...chip.querySelectorAll('.sr-only')].map(el => el.textContent)).toEqual(['Romaji', 'Hiragana']);
    expect(chip.querySelector('.hidden')).toBeNull();
    // Sem `inline`, o selo é posicionado no canto do cartão (usado nos fios, que não têm texto a traduzir).
    expect(render(<DirectionChip kind="char-wires" />).container.querySelector('.direction-chip')?.className).toContain('left-3');
  });

  it('as conexões mantêm o selo com texto no cabeçalho', () => {
    const { container } = render(<DirectionChip kind="char-connections" inline labeled />);
    expect(container.querySelector('.direction-chip')?.className).toContain('ml-auto');
    expect(container.textContent).toContain('Romaji');
    expect(container.textContent).toContain('Hiragana');
  });

  it('não usa ícone de tradução: as questões de tradução só mostram os símbolos dos idiomas', () => {
    for (const kind of ['word-choice-meaning', 'word-type-meaning', 'meaning-tiles-word', 'audio-choice-meaning', 'word-meaning-wires', 'meaning-word-wires'] as const) {
      const { container, unmount } = render(<DirectionChip kind={kind} />);
      expect(container.querySelector('[title="Tradução entre línguas"]'), kind).toBeNull();
      expect(container.querySelectorAll('svg').length, kind).toBeLessThanOrEqual(2); // seta ⇄ e, no som, o alto-falante
      unmount();
    }
  });

  it('o selo ⇄ fica logo abaixo do texto a traduzir (antes do botão de som), e abaixo do botão nas de áudio', () => {
    const choice: ClientQuestion = { ...base, kind: 'word-choice-meaning', prompt: 'さくら', audioPrompt: 'さくら' };
    const { container, unmount } = render(<QuestionPrompt question={choice} isPlayingAudio={false} onPlay={() => {}} />);
    const text = screen.getByText('さくら'), chip = container.querySelector('.direction-chip')!, sound = screen.getByRole('button', { name: /Ouvir som/ });
    expect(text.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(chip.compareDocumentPosition(sound) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(chip.className).not.toContain('absolute');
    unmount();
    const audio: ClientQuestion = { ...base, kind: 'audio-choice-char', prompt: 'あ', audioPrompt: 'あ' };
    const view = render(<QuestionPrompt question={audio} isPlayingAudio={false} onPlay={() => {}} />);
    const audioChip = view.container.querySelector('.direction-chip')!;
    expect(view.container.querySelector('button')!.compareDocumentPosition(audioChip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('os fios de significado ligam japonês e português nos dois sentidos', () => {
    expect(wiresSides('word-meaning-wires')).toEqual({ left: 'kana', right: 'meaning' });
    expect(wiresSides('meaning-word-wires')).toEqual({ left: 'meaning', right: 'kana' });
    expect(wiresSides('char-wires')).toEqual({ left: 'kana', right: 'romaji' });
    expect(directionFor('word-meaning-wires')).toEqual({ from: 'japanese', to: 'portuguese' });
    expect(directionFor('meaning-word-wires')).toEqual({ from: 'portuguese', to: 'japanese' });
  });
});
