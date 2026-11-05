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
    const { rerender } = render(<ModuleIntroduction title="Dakuten" stageSlug="hiragana" moduleId="hiragana-dakuten-g" characters={['が']} submodule={{ name: 'Linha G', explanation: 'O dakuten (゛), formado por dois pequenos traços, muda o som de caracteres que você já conhece.', example: 'か → が' }}><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText('O que são essas marcas?')).toBeDefined();
    expect(screen.getByText(/O dakuten \(゛\), com dois traços/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/O dakuten \(゛\), formado/)).toBeDefined();
    rerender(<ModuleIntroduction title="Dakuten" stageSlug="hiragana" moduleId="hiragana-dakuten-p" characters={['ぱ']} submodule={{ name: 'Linha P', explanation: 'O handakuten (゜), um pequeno círculo, muda o som.', example: 'は → ぱ' }}><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText(/O handakuten/)).toBeDefined();
    expect(screen.queryByText("O que são essas marcas?")).toBeNull();
  });
  it('abre as combinações com o conceito só no primeiro submódulo', () => {
    const intro = { name: 'Combinações — KY', explanation: 'Cada combinação junta um kana a ゃ, ゅ ou ょ pequenos.', example: 'き → きゃ きゅ きょ' };
    const { rerender } = render(<ModuleIntroduction title="Combinações — KY" stageSlug="hiragana" moduleId="hiragana-combinacoes-ky" characters={['きゃ']} submodule={intro}><div>Card</div></ModuleIntroduction>);
    expect(screen.getByText('O que são combinações?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/Cada combinação junta um kana/)).toBeDefined();
    expect(screen.getByText('き → きゃ きゅ きょ')).toBeDefined();
    rerender(<ModuleIntroduction title="Combinações — SH" stageSlug="hiragana" moduleId="hiragana-combinacoes-sh" characters={['しゃ']} submodule={{ ...intro, name: 'Combinações — SH' }}><div>Card</div></ModuleIntroduction>);
    expect(screen.queryByText('O que são combinações?')).toBeNull();
  });
  it('shows only the module introduction for a familiar line', () => {
    render(<ModuleIntroduction title="Linha K" stageSlug="hiragana" moduleId="hiragana-k" characters={['か']}><div>Card</div></ModuleIntroduction>);
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar módulo' }));
    expect(screen.getByText('Card')).toBeDefined();
  });
});
