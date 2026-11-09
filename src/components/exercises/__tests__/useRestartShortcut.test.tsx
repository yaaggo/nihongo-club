import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRestartShortcut } from '../useRestartShortcut';

afterEach(cleanup);

function Harness({ onRestart, enabled = true }: { onRestart: () => void; enabled?: boolean }) {
  useRestartShortcut(onRestart, enabled);
  return <div><button>botão</button><input aria-label="resposta" /><textarea aria-label="nota" /><div contentEditable suppressContentEditableWarning aria-label="editável" /></div>;
}

describe('atalho R de recomeço', () => {
  it('recomeça com R ou Shift+R fora de campos de digitação', () => {
    const onRestart = vi.fn();
    render(<Harness onRestart={onRestart} />);
    fireEvent.keyDown(document.body, { key: 'r' });
    fireEvent.keyDown(screen.getByText('botão'), { key: 'R', shiftKey: true });
    expect(onRestart).toHaveBeenCalledTimes(2);
  });

  it('não age dentro da caixa de digitar (input, textarea, área editável)', () => {
    const onRestart = vi.fn();
    render(<Harness onRestart={onRestart} />);
    fireEvent.keyDown(screen.getByLabelText('resposta'), { key: 'r' });
    fireEvent.keyDown(screen.getByLabelText('nota'), { key: 'r' });
    const editable = screen.getByLabelText('editável');
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    fireEvent.keyDown(editable, { key: 'r' });
    expect(onRestart).not.toHaveBeenCalled();
  });

  it('ignora Ctrl/Cmd/Alt+R (recarregar a página), tecla segurada e outras teclas', () => {
    const onRestart = vi.fn();
    render(<Harness onRestart={onRestart} />);
    fireEvent.keyDown(document.body, { key: 'r', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'r', metaKey: true });
    fireEvent.keyDown(document.body, { key: 'r', altKey: true });
    fireEvent.keyDown(document.body, { key: 'r', repeat: true });
    fireEvent.keyDown(document.body, { key: 'e' });
    expect(onRestart).not.toHaveBeenCalled();
  });

  it('fica desligado enquanto desativado (carregando)', () => {
    const onRestart = vi.fn();
    const { rerender } = render(<Harness onRestart={onRestart} enabled={false} />);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRestart).not.toHaveBeenCalled();
    rerender(<Harness onRestart={onRestart} enabled />);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(onRestart).toHaveBeenCalledTimes(1);
  });
});
