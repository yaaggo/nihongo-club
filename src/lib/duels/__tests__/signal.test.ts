// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { openDuelSignal } from '../signal';

describe('cutucão entre as telas do duelo', () => {
  it('quem age avisa o adversário (que consulta na hora); outra partida não recebe', async () => {
    const mine = vi.fn(), theirs = vi.fn(), other = vi.fn();
    const a = openDuelSignal('match-1', mine), b = openDuelSignal('match-1', theirs), c = openDuelSignal('match-2', other);
    a.send();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(theirs).toHaveBeenCalledTimes(1);
    expect(mine).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
    a.close(); b.close(); c.close();
  });
});
