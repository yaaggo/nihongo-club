import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FocusCounter, FocusScreen } from '../FocusScreen';

afterEach(cleanup);

describe('tela de foco dos exercícios', () => {
  it('mostra só a logo (sem texto), o botão de voltar só com seta, o tempo ao centro e a contagem à direita', () => {
    render(<FocusScreen backHref="/modulo" backLabel="Voltar para o módulo" value={3} max={8} progressLabel="Progresso" center={<span>12.30s</span>} right={<FocusCounter current={3} total={8} />}><p>pergunta</p></FocusScreen>);
    expect(screen.getByAltText('日')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Nihongo|Club|Início|Aprender|Rankings/);
    const back = screen.getByRole('link', { name: 'Voltar para o módulo' });
    expect(back.getAttribute('href')).toBe('/modulo');
    expect(back.textContent).toBe('');
    expect(document.querySelector('.focus-center')?.textContent).toBe('12.30s');
    expect(document.querySelector('.focus-right')?.textContent).toContain('3 / 8');
    expect(screen.getByRole('progressbar', { name: 'Progresso' }).getAttribute('aria-valuenow')).toBe('3');
    expect(screen.getByText('pergunta')).toBeTruthy();
  });
  it('sem barra de progresso quando não se aplica', () => {
    render(<FocusScreen backHref="/x" backLabel="Voltar" value={0} max={0} progress={false} progressLabel="p"><i /></FocusScreen>);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
