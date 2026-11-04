import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { LearnFlashcards } from '../LearnFlashcards';
import * as speech from '@/lib/audio/speech';

const mockCharacters = [
  {
    id: 'hiragana-a',
    module_id: 'hiragana-vogais',
    japanese_character: 'あ',
    romaji: 'a',
    pronunciation: 'Pronúncia clara e aberta',
    mnemonic: 'Letra a estilizada',
    order_index: 1,
  },
  {
    id: 'hiragana-i',
    module_id: 'hiragana-vogais',
    japanese_character: 'い',
    romaji: 'i',
    pronunciation: 'Pronúncia frontal curta',
    mnemonic: 'Duas agulhas',
    order_index: 2,
  },
];

describe('LearnFlashcards Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders character and audio button, triggering speech', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <LearnFlashcards
        characters={mockCharacters}
        moduleTitle="Vogais"
        stageSlug="hiragana"
        moduleId="hiragana-vogais"
      />
    );

    // Initial character rendered without autoplay
    expect(screen.getAllByText('あ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Ouvir pronúncia')).toBeDefined();
    expect(playSpy).not.toHaveBeenCalled();

    // Click audio button
    fireEvent.click(screen.getByText('Ouvir pronúncia'));
    expect(playSpy).toHaveBeenCalledWith('あ');
  });

  it('displays user initial mnemonics and allows editing', () => {
    render(
      <LearnFlashcards
        characters={mockCharacters}
        moduleTitle="Vogais"
        stageSlug="hiragana"
        moduleId="hiragana-vogais"
        initialMnemonics={{ 'hiragana-a': 'Minha mnemônica do A' }}
      />
    );

    const textarea = screen.getByLabelText(/Com o que se parece para você\?/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe('Minha mnemônica do A');

    fireEvent.change(textarea, { target: { value: 'Minha nova mnemônica' } });
    expect(textarea.value).toBe('Minha nova mnemônica');
  });

  it('navigates with independent arrows while preserving each character’s mnemonic', () => {
    render(<LearnFlashcards characters={mockCharacters} moduleTitle="Vogais" stageSlug="hiragana" moduleId="hiragana-vogais" initialMnemonics={{'hiragana-a': 'Minha associação'}}/>);
    fireEvent.click(screen.getByRole('button', { name: 'Próximo caractere' }));
    expect(screen.getByRole('heading', { name: /い\s*-\s*i/ })).toBeDefined();
    expect((screen.getByLabelText('Com o que se parece para você?') as HTMLInputElement).value).toBe('');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: /あ\s*-\s*a/ })).toBeDefined();
    expect((screen.getByLabelText('Com o que se parece para você?') as HTMLInputElement).value).toBe('Minha associação');
  });

  it('allows viewing and adopting classic suggestion', () => {
    render(
      <LearnFlashcards
        characters={mockCharacters}
        moduleTitle="Vogais"
        stageSlug="hiragana"
        moduleId="hiragana-vogais"
      />
    );

    const toggleBtn = screen.getByText(/Precisa de ideia\? Ver sugestão/i);
    fireEvent.click(toggleBtn);

    expect(screen.getByText('“Letra a estilizada”')).toBeDefined();
    expect(screen.getByText('Usar sugestão')).toBeDefined();

    fireEvent.click(screen.getByText('Usar sugestão'));
    const textarea = screen.getByLabelText(/Com o que se parece para você\?/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe('Letra a estilizada');
  });
});
