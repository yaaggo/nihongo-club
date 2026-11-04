import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { SilabarioGuideView } from '../SilabarioGuideView';
import * as speech from '@/lib/audio/speech';
import { Word, Module } from '@/types';

const mockModules: Module[] = [
  {
    id: 'hiragana-vogais',
    stage_id: 'stage-hiragana',
    slug: 'vogais',
    title: 'Vogais',
    description: 'Aprenda as 5 vogais',
    order_index: 1,
    is_available: true,
  },
  {
    id: 'hiragana-linha-k',
    stage_id: 'stage-hiragana',
    slug: 'linha-k',
    title: 'Linha K',
    description: 'Aprenda ka, ki, ku, ke, ko',
    order_index: 2,
    is_available: true,
  },
];

const mockWords: Word[] = [
  {
    id: 'word-ai',
    module_id: 'hiragana-vogais',
    kana: 'あい',
    romaji: 'ai',
    meaning: 'amor',
  },
  {
    id: 'word-ie',
    module_id: 'hiragana-vogais',
    kana: 'いえ',
    romaji: 'ie',
    meaning: 'casa',
  },
  {
    id: 'word-kaki',
    module_id: 'hiragana-linha-k',
    kana: 'かき',
    romaji: 'kaki',
    meaning: 'caqui',
  },
];

describe('SilabarioGuideView Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders default Hiragana view, shows seen syllables highlighted and triggers audio', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <SilabarioGuideView
        seenKanas={['あ', 'い', 'う']}
        learnedWords={mockWords}
        stageModules={mockModules}
        completedModulesCount={1}
      />
    );

    // Hero Header
    expect(screen.getByRole('heading', { level: 1, name: 'Silabário' })).toBeDefined();
    expect(screen.getByText('Guia de Estudo')).toBeDefined();
    expect(screen.getByText(/1 \/ 2 módulos concluídos/)).toBeDefined();

    // Syllables rendered
    const charA = screen.getAllByText('あ');
    expect(charA.length).toBeGreaterThanOrEqual(1);

    // Click on syllable to play audio
    const aButton = screen.getByTitle(/Clique para ouvir "あ"/);
    fireEvent.click(aButton);
    expect(playSpy).toHaveBeenCalledWith('あ');

    // Right sidebar contains progress and CTA
    expect(screen.getByText('Seu Progresso')).toBeDefined();
    expect(screen.getByText('Como funciona?')).toBeDefined();
    expect(screen.getByText('Recompensas')).toBeDefined();
    expect(screen.getByRole('link', { name: /Continuar/i })).toBeDefined();
  });

  it('navigates to Palavras tab and allows searching and module filtering', () => {
    const playSpy = vi.spyOn(speech, 'playJapaneseText').mockReturnValue(true);

    render(
      <SilabarioGuideView
        seenKanas={['あ', 'い']}
        learnedWords={mockWords}
        stageModules={mockModules}
        completedModulesCount={1}
      />
    );

    // Click Palavras tab
    const palavrasTab = screen.getByRole('button', { name: /Palavras/i });
    fireEvent.click(palavrasTab);

    // Palavras section rendered
    expect(screen.getByText('Palavras Aprendidas')).toBeDefined();
    expect(screen.getByText('あい')).toBeDefined();
    expect(screen.getByText('amor')).toBeDefined();
    expect(screen.getByText('いえ')).toBeDefined();
    expect(screen.getByText('caqui')).toBeDefined();

    // Click on a word card plays audio
    fireEvent.click(screen.getByText('あい'));
    expect(playSpy).toHaveBeenCalledWith('あい');

    // Filter by search term
    const searchInput = screen.getByPlaceholderText('Buscar palavra ou tradução...');
    fireEvent.change(searchInput, { target: { value: 'casa' } });

    expect(screen.queryByText('amor')).toBeNull();
    expect(screen.getByText('casa')).toBeDefined();

    // Filter by module button
    fireEvent.change(searchInput, { target: { value: '' } });
    const linhaKFilter = screen.getByRole('button', { name: /Linha K \(1\)/i });
    fireEvent.click(linhaKFilter);

    expect(screen.queryByText('amor')).toBeNull();
    expect(screen.getByText('caqui')).toBeDefined();
  });

  it('switches between Katakana and Visão Geral tabs', () => {
    render(
      <SilabarioGuideView
        seenKanas={['あ']}
        learnedWords={[]}
        stageModules={mockModules}
        completedModulesCount={0}
      />
    );

    // Click Katakana tab
    fireEvent.click(screen.getByRole('button', { name: /Katakana/i }));
    expect(screen.getByText('Silabário Katakana em Breve')).toBeDefined();

    // Click Visão Geral tab
    fireEvent.click(screen.getByRole('button', { name: /Visão geral/i }));
    expect(screen.getByText('Modificações Sonoras (Dakuten & Handakuten)')).toBeDefined();
    expect(screen.getByText('Combinações Contraídas (Yōon)')).toBeDefined();
  });
});
