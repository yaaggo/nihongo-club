import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DakutenModule } from '../DakutenModule';
afterEach(cleanup);
describe('DakutenModule', () => {
  it('opens the first study block without changing the module list', () => {
    render(<DakutenModule stageSlug="hiragana" stored={[]}/>);
    const toggle = screen.getByRole('button', {name:/Dakuten e Handakuten/});
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByText('O que são essas marcas?')).toBeNull();
    expect(screen.getByRole('link', {name:/Linha G/}).getAttribute('href')).toContain('grupo=g');
    expect(screen.getByLabelText('Linha Z, bloqueada')).toBeDefined();
    expect(screen.getByRole('link', {name:/Abrir jornada/}).getAttribute('href')).toContain('/module/hiragana-dakuten');
  });
  it('opens the next group and preserves access for earlier completions', () => {
    const { rerender } = render(<DakutenModule stageSlug="hiragana" stored={['daku_learn_g']} initialOpen/>);
    expect(screen.getByRole('link', {name:/Linha Z/})).toBeDefined();
    expect(screen.getByLabelText('Linha D, bloqueada')).toBeDefined();
    rerender(<DakutenModule stageSlug="hiragana" stored={['learn']} initialOpen/>);
    expect(screen.getByRole('link', {name:/Linha P/})).toBeDefined();
    expect(screen.getByText('5 / 5 estudadas')).toBeDefined();
    rerender(<DakutenModule stageSlug="hiragana" stored={['learn']} initialOpen writingUnlocked writtenGroups={['g']}/>);
    expect(screen.getByRole('link', {name:'Caligrafia Linha G, concluída'}).getAttribute('href')).toContain('write?grupo=g');
    expect(screen.getByRole('link', {name:'Caligrafia Linha P'})).toBeDefined();
  });
});
