import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { pressToPlay } from '../press-to-play';

describe('pressToPlay', () => {
  it('plays on pointerdown and does not play again on the click of the same press', () => {
    const play = vi.fn();
    const { getByRole } = render(<button type="button" {...pressToPlay(play)}>Ouvir</button>);
    const button = getByRole('button');
    fireEvent.pointerDown(button, { button: 0 });
    expect(play).toHaveBeenCalledOnce();
    fireEvent.click(button);
    expect(play).toHaveBeenCalledOnce();
  });

  it('plays on click from the keyboard (no pointer) and ignores the right button', () => {
    const play = vi.fn();
    const { getByRole } = render(<button type="button" {...pressToPlay(play)}>Ouvir</button>);
    const button = getByRole('button');
    fireEvent.pointerDown(button, { button: 2 });
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(play).toHaveBeenCalledOnce();
  });
});
