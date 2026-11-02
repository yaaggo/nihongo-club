import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { WordsTutorial } from '../WordsTutorial';
import * as speech from '@/lib/audio/speech';
import type { Word, Character } from '@/types';
import { buildGuidedItems } from '@/lib/words/tutorial';

const mockWords: Word[] = [
  {
    id: 'word-ai',
    module_id: 'hiragana-vogais',
    kana: 'あい',
    romaji: 'ai',
    meaning: 'amor',
    aliases: ['o amor'],
  },
];

const mockCharacters: Character[] = [
  {
    id: 'hiragana-a',
    module_id: 'hiragana-vogais',
    japanese_character: 'あ',
    romaji: 'a',
    pronunciation: 'a aberto',
    mnemonic: 'letra a',
    order_index: 1,
  },
  {
    id: 'hiragana-i',
    module_id: 'hiragana-vogais',
    japanese_character: 'い',
    romaji: 'i',
    pronunciation: 'i frontal',
    mnemonic: 'duas agulhas',
    order_index: 2,
  },
];

describe('WordsTutorial Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('does NOT autoplay audio on mount', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <WordsTutorial
        words={mockWords}
        characters={mockCharacters}
        items={buildGuidedItems(mockWords, mockCharacters)}
        exerciseHref="/stage/hiragana/exercise/ex-words"
        journeyHref="/stage/hiragana/module/hiragana-vogais"
      />
    );

    expect(playSpy).not.toHaveBeenCalled();
  });

  it('plays full word when clicking the full word audio button', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <WordsTutorial
        words={mockWords}
        characters={mockCharacters}
        items={buildGuidedItems(mockWords, mockCharacters)}
        exerciseHref="/stage/hiragana/exercise/ex-words"
        journeyHref="/stage/hiragana/module/hiragana-vogais"
      />
    );

    const playFullBtn = screen.getByText(/Ouvir palavra completa/i);
    fireEvent.click(playFullBtn);

    expect(playSpy).toHaveBeenCalledWith('あい');
  });

  it('plays individual hiragana character when clicking its part button', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <WordsTutorial
        words={mockWords}
        characters={mockCharacters}
        items={buildGuidedItems(mockWords, mockCharacters)}
        exerciseHref="/stage/hiragana/exercise/ex-words"
        journeyHref="/stage/hiragana/module/hiragana-vogais"
      />
    );

    const charBtnA = screen.getByTitle(/Ouvir caractere "あ"/i);
    fireEvent.click(charBtnA);

    expect(playSpy).toHaveBeenCalledWith('あ');

    const charBtnI = screen.getByTitle(/Ouvir caractere "い"/i);
    fireEvent.click(charBtnI);

    expect(playSpy).toHaveBeenCalledWith('い');
  });
});
