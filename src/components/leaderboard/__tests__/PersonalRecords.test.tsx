import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PersonalRecords } from '../PersonalRecords';
import type { Exercise, Module } from '@/types';

const mockModules: Module[] = [
  { id: 'hiragana-vogais', slug: 'vogais', title: 'Vogais', stage_id: 'hiragana', order_index: 1, is_available: true, description: 'Vogais' },
  { id: 'hiragana-linha-k', slug: 'linha-k', title: 'Linha K', stage_id: 'hiragana', order_index: 2, is_available: true, description: 'Linha K' },
];

const mockExercises: Exercise[] = [
  { id: 'ex-vowels-read', module_id: 'hiragana-vogais', slug: 'read', title: 'Leitura de Vogais', exercise_type: 'char_to_romaji', question_count: 5, is_available: true, description: '', order_index: 1 },
  { id: 'ex-vowels-write', module_id: 'hiragana-vogais', slug: 'write', title: 'Reconhecimento', exercise_type: 'romaji_to_char', question_count: 5, is_available: true, description: '', order_index: 2 },
  { id: 'ex-vowels-speed', module_id: 'hiragana-vogais', slug: 'speed', title: 'Palavras', exercise_type: 'word', question_count: 5, is_available: true, description: '', order_index: 3 },
  { id: 'ex-k-read', module_id: 'hiragana-linha-k', slug: 'k-read', title: 'Leitura Linha K', exercise_type: 'char_to_romaji', question_count: 5, is_available: true, description: '', order_index: 4 },
];

describe('PersonalRecords Component', () => {
  it('filters strictly to Top 1 records when top1Only is true', () => {
    const bests = {
      'ex-vowels-read': { duration_ms: 12400, is_top_1: true },
      'ex-vowels-write': { duration_ms: 25000, is_top_1: false },
      'ex-vowels-speed': { duration_ms: 18200, is_top_1: true },
      'ex-k-read': { duration_ms: 30000, is_top_1: false },
    };

    render(
      <PersonalRecords
        modules={mockModules}
        exercises={mockExercises}
        bests={bests}
        stageSlug="hiragana"
        top1Only={true}
      />
    );

    // Only ex-vowels-read and ex-vowels-speed should appear
    expect(screen.getByText('Leitura de Vogais')).toBeDefined();
    expect(screen.getByText('Palavras')).toBeDefined();
    expect(screen.queryByText('Reconhecimento')).toBeNull();
    expect(screen.queryByText('Leitura Linha K')).toBeNull();

    // Check counter and badge
    expect(screen.getByText('2 recordes')).toBeDefined();
    expect(screen.getAllByText(/Top 1/i)).toHaveLength(3); // heading + 2 items
  });

  it('renders all records when top1Only is false', () => {
    const bests = {
      'ex-vowels-read': { duration_ms: 12400, is_top_1: true },
      'ex-vowels-write': { duration_ms: 25000, is_top_1: false },
    };

    render(
      <PersonalRecords
        modules={mockModules}
        exercises={mockExercises}
        bests={bests}
        stageSlug="hiragana"
        top1Only={false}
      />
    );

    expect(screen.getByText('Leitura de Vogais')).toBeDefined();
    expect(screen.getByText('Reconhecimento')).toBeDefined();
    expect(screen.getByText('Seus recordes')).toBeDefined();
  });

  it('shows an encouraging empty state message when user has no top 1 records', () => {
    render(
      <PersonalRecords
        modules={mockModules}
        exercises={mockExercises}
        bests={{}}
        stageSlug="hiragana"
        top1Only={true}
      />
    );

    expect(
      screen.getByText(/Conquiste o 1º lugar nas tabelas para cravar seu recorde aqui/i)
    ).toBeDefined();
  });

  it('applies the scrollable container class and max-height for viewing records', () => {
    const bests = {
      'ex-vowels-read': { duration_ms: 12400, is_top_1: true },
      'ex-vowels-write': { duration_ms: 15000, is_top_1: true },
      'ex-vowels-speed': { duration_ms: 18000, is_top_1: true },
      'ex-k-read': { duration_ms: 21000, is_top_1: true },
    };

    const { container } = render(
      <PersonalRecords
        modules={mockModules}
        exercises={mockExercises}
        bests={bests}
        stageSlug="hiragana"
        top1Only={true}
      />
    );

    const scrollContainer = container.querySelector('.records-scroll');
    expect(scrollContainer).toBeDefined();
    expect(scrollContainer?.classList.contains('max-h-[168px]')).toBe(true);
    expect(scrollContainer?.classList.contains('overflow-y-auto')).toBe(true);
  });
});
