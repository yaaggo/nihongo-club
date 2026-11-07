import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WordsTutorial } from '../WordsTutorial';
import { playSfx } from '@/lib/audio/sfx';
import type { Character, Word } from '@/types';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
const words: Word[] = [{ id: 'word-ai', module_id: 'hiragana-vogais', kana: 'あい', romaji: 'ai', meaning: 'amor', aliases: [] }];
const characters: Character[] = [{ id: 'hiragana-a', module_id: 'hiragana-vogais', japanese_character: 'あ', romaji: 'a', pronunciation: 'a', mnemonic: 'a', order_index: 1 }];
const item = { kind: 'exercise' as const, word: words[0], options: [], answer: 'ai', accepted: ['ai'],
  question: { id: 'q1', kind: 'char-choice-romaji' as const, difficulty: 1 as const, format: 'choice' as const, type: 'char_to_romaji' as const, prompt: 'あい', options: ['ai', 'ao'] } };

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); vi.mocked(playSfx).mockClear(); });

describe('prática de palavras com ajuda tem som', () => {
  it('toca o som de erro na resposta errada e o de acerto na certa', async () => {
    render(<WordsTutorial words={words} characters={characters} items={[item]} exerciseHref="/timed" journeyHref="/module"/>);
    fireEvent.click(screen.getByRole('button', { name: /Praticar/i }));
    expect(playSfx).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('ao'));
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    fireEvent.click(screen.getByText('ai'));
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    expect(vi.mocked(playSfx).mock.calls.map(([name]) => name)).toEqual(['wrong', 'correct']);
    await act(async () => { vi.advanceTimersByTime(800); });
  });
});
