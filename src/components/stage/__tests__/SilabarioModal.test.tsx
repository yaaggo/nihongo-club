import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SilabarioModalTrigger } from '../SilabarioModalTrigger';
import { playJapaneseText } from '@/lib/audio/speech';
import type { Word } from '@/types';

vi.mock('@/lib/audio/speech', () => ({ playJapaneseText: vi.fn(() => true), preloadJapaneseText: vi.fn() }));
const words: Word[] = [
  { id: 'w1', module_id: 'vowels', kana: 'あい', romaji: 'ai', meaning: 'amor' },
  { id: 'w2', module_id: 'future', kana: 'いえ', romaji: 'ie', meaning: 'casa' },
];
function open() {
  render(<SilabarioModalTrigger seenCharacters={['あ', 'い', 'え']} allWords={words} completedModuleIds={['vowels']} />);
  const trigger = screen.getByRole('button', { name: 'Abrir silabário' });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom does not implement the native dialog top layer.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);

describe('Quick reference', () => {
  it('opens above the sidebar and restores focus and page scrolling on close', () => {
    const originalOverflow = document.body.style.overflow;
    const trigger = open();
    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar janela' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe(originalOverflow);
    expect(document.activeElement).toBe(trigger);
  });

  it('marks only learned kana, plays pronunciation and filters future kana', () => {
    open();
    const learned = screen.getByRole('button', { name: 'Ouvir あ (a), aprendido' });
    expect(learned.className).toContain('is-learned');
    expect(screen.getByRole('button', { name: 'Ouvir か (ka), a aprender' })).toBeDefined();
    fireEvent.click(learned);
    expect(playJapaneseText).toHaveBeenCalledWith('あ');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Só aprendidos' }));
    expect(screen.queryByRole('button', { name: 'Ouvir か (ka), a aprender' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Katakana/ }));
    expect(screen.getByText('Suas descobertas aparecerão aqui')).toBeDefined();
  });

  it('keeps readable but unstudied words unmarked and supports translation search', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /Palavras/ }));
    expect(screen.getByRole('button', { name: 'Ouvir あい, amor, aprendido' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Ouvir いえ, casa, a aprender' })).toBeDefined();
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar na consulta' }), { target: { value: 'casa' } });
    expect(screen.queryByText('amor')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir いえ, casa, a aprender' }));
    expect(playJapaneseText).toHaveBeenCalledWith('いえ');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Só aprendidos' }));
    expect(screen.queryByText('casa')).toBeNull();
  });

  it('shows a word kept in two modules only once, learned if either copy is, and selects only that card', () => {
    const duplicated: Word[] = [
      { id: 'word-combo-chuui', module_id: 'legacy', kana: 'ちゅうい', romaji: 'chuui', meaning: 'atenção' },
      { id: 'word-combo-chuui-sub', module_id: 'vowels', kana: 'ちゅうい', romaji: 'chuui', meaning: 'atenção' },
      ...words,
    ];
    render(<SilabarioModalTrigger seenCharacters={['あ']} allWords={duplicated} completedModuleIds={['vowels']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir silabário' }));
    fireEvent.click(screen.getByRole('button', { name: /Palavras/ }));
    const cards = screen.getAllByRole('button', { name: /^Ouvir ちゅうい/ });
    expect(cards).toHaveLength(1);
    expect(cards[0].getAttribute('aria-label')).toBe('Ouvir ちゅうい, atenção, aprendido');
    expect(screen.getByText('2 de 3 palavras aprendidas')).toBeDefined();
    fireEvent.click(cards[0]);
    expect(document.querySelectorAll('.syllabary-word.is-selected')).toHaveLength(1);
  });

  it('closes on native Escape cancel and reports unavailable audio', () => {
    open();
    vi.mocked(playJapaneseText).mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir あ (a), aprendido' }));
    expect(screen.getByRole('status').textContent).toContain('não está disponível');
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: false, cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
