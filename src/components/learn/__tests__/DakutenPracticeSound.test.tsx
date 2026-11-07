import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DakutenPractice } from '../DakutenPractice';
import { dakutenGroup } from '@/lib/journey/dakuten';
import { playSfx } from '@/lib/audio/sfx';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
afterEach(() => { cleanup(); vi.mocked(playSfx).mockClear(); });

describe('prática de dakuten tem som', () => {
  it('toca erro na opção errada e acerto na certa', () => {
    const group = dakutenGroup('g')!, answers = group.kana.split(' ');
    render(<DakutenPractice groupId="g" backHref="/back" onComplete={async () => undefined}/>);
    fireEvent.click(screen.getByRole('button', { name: answers[1] }));
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    fireEvent.click(screen.getByRole('button', { name: answers[0] }));
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    expect(vi.mocked(playSfx).mock.calls.map(([name]) => name)).toEqual(['wrong', 'correct']);
  });
});
