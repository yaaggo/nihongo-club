import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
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

const mock4KanaWord: Word = {
  id: 'word-ookii',
  module_id: 'hiragana-linha-k',
  kana: 'おおきい',
  romaji: 'ookii',
  meaning: 'grande',
  aliases: ['grande'],
};

const mockCumulativeCharacters: Character[] = [
  {
    id: 'hiragana-o',
    module_id: 'hiragana-vogais',
    japanese_character: 'お',
    romaji: 'o',
    pronunciation: 'o fechado',
    mnemonic: 'letra o',
    order_index: 5,
  },
  {
    id: 'hiragana-ki',
    module_id: 'hiragana-linha-k',
    japanese_character: 'き',
    romaji: 'ki',
    pronunciation: 'ki',
    mnemonic: 'chave ki',
    order_index: 7,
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

  it('hides the written answer during listening and waits for progress to save before opening timed words', async () => {
    vi.useFakeTimers();
    let save!: (response: Response) => void;
    const request = vi.fn(() => new Promise<Response>((resolve) => { save = resolve; }));
    vi.stubGlobal('fetch', request);
    const play = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);
    try {
      render(<WordsTutorial moduleId="hiragana-vogais" words={mockWords} characters={mockCharacters}
        items={[{ kind: 'exercise', word: mockWords[0], options: [], answer: 'ai', accepted: ['ai'],
          question: { id: 'audio-test', kind: 'audio-type-word', difficulty: 4, format: 'typed', type: 'char_to_romaji',
            prompt: 'あい', audioPrompt: 'あい', promptSubtext: 'Ouça e escreva a leitura', options: [] } }]}
        exerciseHref="/timed" journeyHref="/module"/>);
      fireEvent.click(screen.getByRole('button', { name: /Praticar/i }));
      expect(screen.queryByText('あい')).toBeNull();
      expect(screen.queryByText('amor')).toBeNull();
      expect(play).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: /Ouvir pronúncia/ }));
      expect(play).toHaveBeenCalledWith('あい');
      fireEvent.change(screen.getByRole('textbox', { name: 'Sua resposta' }), { target: { value: 'ai' } });
      fireEvent.click(screen.getByRole('button', { name: 'Responder' }));
      await act(() => vi.advanceTimersByTimeAsync(700));
      expect(request).toHaveBeenCalledWith('/api/modules/hiragana-vogais/steps/words/complete', expect.objectContaining({ method: 'POST' }));
      expect(screen.queryByRole('link', { name: /Palavras contra o tempo/i })).toBeNull();
      await act(async () => { save({ ok: true } as Response); });
      expect(screen.getByRole('link', { name: /Palavras contra o tempo/i }).getAttribute('href')).toBe('/timed');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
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

  it('shows the example and plays its Japanese sentence on demand', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);
    const word: Word = { ...mockWords[0], kanji: '愛', example: {
      japanese: 'あいは たいせつです。', romaji: 'Ai wa taisetsu desu.', translation: 'O amor é importante.',
      vocabulary: [{ text: 'あい', meaning: 'amor' }, { text: 'は', meaning: 'tópico' }], tip: 'は se pronuncia wa.',
    } };
    render(<WordsTutorial words={[word]} characters={mockCharacters} items={[]} exerciseHref="/timed" journeyHref="/module"/>);
    expect(screen.getByText(/愛 · Escrita em kanji/)).toBeDefined();
    expect(screen.getByText('O amor é importante.')).toBeDefined();
    expect(playSpy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir frase de exemplo' }));
    expect(playSpy).toHaveBeenCalledWith('あいは たいせつです。');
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

  it('handles 4-kana words breakdown and individual audio buttons correctly', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <WordsTutorial
        words={[mock4KanaWord]}
        characters={mockCumulativeCharacters}
        items={buildGuidedItems([mock4KanaWord], mockCumulativeCharacters)}
        exerciseHref="/stage/hiragana/exercise/ex-hiragana-k-words-speedrun"
        journeyHref="/stage/hiragana/module/hiragana-linha-k"
      />
    );

    // Displays 4-kana subtitle indicating character count
    expect(screen.getByText(/4 caracteres/i)).toBeDefined();
    expect(screen.getByText('おおきい')).toBeDefined();

    // 4 part buttons (two 'お', one 'き', one 'い')
    const oButtons = screen.getAllByTitle(/Ouvir caractere "お"/i);
    expect(oButtons).toHaveLength(2);

    const kiButton = screen.getByTitle(/Ouvir caractere "き"/i);
    expect(kiButton).toBeDefined();

    const iButton = screen.getByTitle(/Ouvir caractere "い"/i);
    expect(iButton).toBeDefined();

    // Clicking individual buttons triggers audio for that kana
    fireEvent.click(oButtons[0]);
    expect(playSpy).toHaveBeenCalledWith('お');

    fireEvent.click(kiButton);
    expect(playSpy).toHaveBeenCalledWith('き');

    fireEvent.click(iButton);
    expect(playSpy).toHaveBeenCalledWith('い');
  });

  it('ao chegar à prática com ajuda grava words_tutorial uma vez (as palavras já entram nos flashcards)', () => {
    const request = vi.fn(() => Promise.resolve({ ok: true } as Response));
    vi.stubGlobal('fetch', request);
    try {
      render(<WordsTutorial moduleId="hiragana-vogais" words={mockWords} characters={mockCharacters}
        items={buildGuidedItems(mockWords, mockCharacters)} exerciseHref="/timed" journeyHref="/module"/>);
      expect(request).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: /Praticar/i }));
      expect(request).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledWith('/api/modules/hiragana-vogais/steps/words_tutorial/complete', expect.objectContaining({ method: 'POST' }));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
