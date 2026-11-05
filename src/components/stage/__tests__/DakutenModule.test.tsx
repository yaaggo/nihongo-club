import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DakutenModule, type DakutenSubmodule } from '../DakutenModule';

const names = ['G', 'Z', 'D', 'B', 'P'];
const make = (unlocked: boolean[], done: boolean[] = []): DakutenSubmodule[] => names.map((name, index) => ({
  id: `hiragana-dakuten-${name.toLowerCase()}`, title: `Dakuten — Linha ${name}`, kana: 'が', description: 'が ぎ ぐ げ ご', unlocked: unlocked[index] ?? false, done: done[index] ?? false,
}));

describe('Dakuten e Handakuten como módulo único', () => {
  it('abre os submódulos pelo botão vermelho e leva cada um à própria jornada', () => {
    render(<DakutenModule stageSlug="hiragana" submodules={make([true, false, false, false, false], [false])} />);
    const toggle = screen.getByRole('button', { name: /Dakuten e Handakuten/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: /Linha G/ })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const link = screen.getByRole('link', { name: /Linha G/ });
    expect(link.getAttribute('href')).toBe('/stage/hiragana/module/hiragana-dakuten-g');
    expect(within(link).getByText('Continuar')).toBeDefined();
    expect(screen.getByLabelText('Dakuten — Linha Z, bloqueado')).toBeDefined();
    expect(screen.getByText('0 / 5 concluídos')).toBeDefined();
  });

  it('marca submódulos concluídos e fica bloqueado quando nenhum está liberado', () => {
    const { rerender } = render(<DakutenModule stageSlug="hiragana" submodules={make([true, true, false, false, false], [true])} initialOpen />);
    expect(screen.getByText('1 / 5 concluídos')).toBeDefined();
    expect(within(screen.getByRole('link', { name: /Linha G/ })).getByText('Revisar')).toBeDefined();
    rerender(<DakutenModule stageSlug="hiragana" submodules={make([false, false, false, false, false])} />);
    expect((screen.getByRole('button', { name: /Dakuten e Handakuten/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Bloqueado')).toBeDefined();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
