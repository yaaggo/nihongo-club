import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ModuleIntroduction } from '../ModuleIntroduction';

afterEach(cleanup);
describe('ModuleIntroduction', () => {
  it('presents the module before the individual characters', () => {
    render(<ModuleIntroduction title="Vogais" description="Conheça as vogais." stageSlug="hiragana" moduleId="hiragana-vogais" characters={['あ', 'い']}><div>Card individual</div></ModuleIntroduction>);
    expect(screen.getByText('O que é o hiragana?')).toBeDefined();
    expect(screen.queryByText('Card individual')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Conheça as vogais.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Voltar à explicação/ }));
    expect(screen.getByText('O que é o hiragana?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: /Iniciar módulo/ }));
    expect(screen.getByText('Card individual')).toBeDefined();
  });
  it('explains the correct mark for a dakuten or handakuten group', () => {
    const { rerender } = render(<ModuleIntroduction title="Dakuten" stageSlug="hiragana" moduleId="hiragana-dakuten-g" characters={['が']} groupId="g"><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText('O que são essas marcas?')).toBeDefined();
    expect(screen.getByText(/O dakuten \(゛\), com dois traços/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/O dakuten \(゛\), formado/)).toBeDefined();
    rerender(<ModuleIntroduction title="Dakuten" stageSlug="hiragana" moduleId="hiragana-dakuten-p" characters={['ぱ']} groupId="p"><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText(/O handakuten/)).toBeDefined();
    expect(screen.queryByText("O que são essas marcas?")).toBeNull();
  });
  it('shows only the module introduction for a familiar line', () => {
    render(<ModuleIntroduction title="Linha K" stageSlug="hiragana" moduleId="hiragana-k" characters={['か']}><div>Card</div></ModuleIntroduction>);
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar módulo' }));
    expect(screen.getByText('Card')).toBeDefined();
  });
  it('introduces combinations before their module', () => {
    render(<ModuleIntroduction title="Combinações" stageSlug="hiragana" moduleId="hiragana-combinacoes" characters={['きゃ']}><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText('O que são combinações?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('O que vamos aprender?')).toBeDefined();
  });
});
