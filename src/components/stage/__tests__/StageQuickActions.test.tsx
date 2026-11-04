import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { StageQuickActions } from '../StageQuickActions';
import { Module, Word } from '@/types';

// Mock do utilitário de áudio
vi.mock('@/lib/audio/speech', () => ({
  playJapaneseText: vi.fn(),
  isSpeechSupported: () => true,
}));

afterEach(cleanup);

const mockModules: Module[] = [
  {
    id: 'hiragana-vogais',
    stage_id: 'hiragana',
    slug: 'vogais',
    title: 'Vogais',
    description: 'Vogais',
    order_index: 1,
    is_available: true,
  },
  {
    id: 'hiragana-linha-k',
    stage_id: 'hiragana',
    slug: 'linha-k',
    title: 'Linha K',
    description: 'Linha K',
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
    id: 'word-kiku',
    module_id: 'hiragana-linha-k',
    kana: 'きく',
    romaji: 'kiku',
    meaning: 'ouvir',
  },
];

describe('StageQuickActions Component', () => {
  it('renders both action buttons with Japanese and Portuguese text', () => {
    render(
      <StageQuickActions
        seenKanas={['あ', 'い', 'う']}
        learnedWords={mockWords}
        modules={mockModules}
      />
    );

    const syllabaryBtn = screen.getByRole('button', { name: /abrir silabário/i });
    const wordsBtn = screen.getByRole('button', { name: /abrir palavras aprendidas/i });

    expect(syllabaryBtn).toBeDefined();
    expect(wordsBtn).toBeDefined();

    expect(syllabaryBtn.textContent).toContain('五十音');
    expect(syllabaryBtn.textContent).toContain('Silabário');

    expect(wordsBtn.textContent).toContain('単語');
    expect(wordsBtn.textContent).toContain('Palavras');
  });

  it('opens and closes Syllabary modal with tabs and continuous modes', () => {
    render(
      <StageQuickActions
        seenKanas={['あ', 'い']}
        learnedWords={mockWords}
        modules={mockModules}
      />
    );

    // Abre o modal do silabário
    const syllabaryBtn = screen.getByRole('button', { name: /abrir silabário/i });
    fireEvent.click(syllabaryBtn);

    expect(screen.getByText(/五十音図・Silabário Hiragana/i)).toBeDefined();
    expect(screen.getByText(/2 \/ 46 básicas vistas/i)).toBeDefined();

    // Testa o seletor entre "Por Abas" e "Visão Completa"
    const continuousModeBtn = screen.getByRole('button', { name: /visão completa/i });
    fireEvent.click(continuousModeBtn);
    expect(screen.getByText(/1\. Sons Básicos \(Gojūon\)/i)).toBeDefined();
    expect(screen.getByText(/2\. Sons Modificados/i)).toBeDefined();

    const tabsModeBtn = screen.getByRole('button', { name: /por abas/i });
    fireEvent.click(tabsModeBtn);
    expect(screen.getByRole('button', { name: /básicas \(46\)/i })).toBeDefined();

    // Fecha o modal
    const closeBtn = screen.getByTitle(/fechar/i);
    fireEvent.click(closeBtn);
    expect(screen.queryByText(/五十音図・Silabário Hiragana/i)).toBeNull();
  });

  it('reveals Romaji on syllable click and toggles global romaji', () => {
    render(
      <StageQuickActions
        seenKanas={['あ']}
        learnedWords={mockWords}
        modules={mockModules}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /abrir silabário/i }));

    // Clica no card da sílaba 'あ'
    const charA = screen.getByTitle(/clique para ouvir "あ"/i);
    fireEvent.click(charA);

    // O romaji 'a' deve estar revelado
    expect(charA.textContent).toContain('a');

    // Botão global de alternar todos os romajis
    const toggleAllBtn = screen.getByTitle(/mostrar todos os romajis/i);
    fireEvent.click(toggleAllBtn);

    // Deve alternar o título do botão
    expect(screen.getByTitle(/ocultar todos os romajis/i)).toBeDefined();
  });

  it('opens Words modal, filters words by search and module', () => {
    render(
      <StageQuickActions
        seenKanas={['あ', 'い']}
        learnedWords={mockWords}
        modules={mockModules}
      />
    );

    // Abre modal de palavras
    fireEvent.click(screen.getByRole('button', { name: /abrir palavras aprendidas/i }));

    expect(screen.getByText(/習得単語・Palavras Aprendidas/i)).toBeDefined();
    expect(screen.getByText('3 palavras')).toBeDefined();

    // Todas as palavras mockadas devem aparecer
    expect(screen.getByText('amor')).toBeDefined();
    expect(screen.getByText('casa')).toBeDefined();
    expect(screen.getByText('ouvir')).toBeDefined();

    // Pesquisa por "ouvir"
    const searchInput = screen.getByPlaceholderText(/buscar por kana/i);
    fireEvent.change(searchInput, { target: { value: 'ouvir' } });

    expect(screen.getByText('ouvir')).toBeDefined();
    expect(screen.queryByText('amor')).toBeNull();

    // Limpa busca
    fireEvent.change(searchInput, { target: { value: '' } });

    // Filtra pelo módulo "Vogais"
    const vogaisFilter = screen.getByRole('button', { name: /vogais \(2\)/i });
    fireEvent.click(vogaisFilter);

    expect(screen.getByText('amor')).toBeDefined();
    expect(screen.getByText('casa')).toBeDefined();
    expect(screen.queryByText('ouvir')).toBeNull();
  });
});
