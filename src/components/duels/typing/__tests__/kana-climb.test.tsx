import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { compareWord, finalWord, kanaPart, toKana, typedCount } from '../kana-typing';
import { KanaClimbText } from '../KanaClimbText';

afterEach(cleanup);

describe('digitação do KanaClimb', () => {
  it('romaji vira hiragana como nos flashcards; sílaba incompleta fica em letras', () => {
    expect(toKana('sakura')).toBe('さくら');
    expect(toKana('tabe')).toBe('たべ');
    expect(toKana('taber')).toBe('たべr');
    expect(kanaPart('たべr')).toBe('たべ');
    expect(typedCount('たべr')).toBe(2);
    expect(finalWord('hon')).toBe('ほん');
  });
  it('marca em vermelho o kana que não bate com a palavra de cima e o que passou do tamanho', () => {
    expect(compareWord('さくら', 'さか').chars.map((c) => c.state)).toEqual(['ok', 'wrong', 'todo']);
    expect(compareWord('いえ', 'いえお').extra).toBe('お');
  });
});

function Harness({ onCommit }: { onCommit: (word: string) => void }) {
  const [value, setValue] = useState('');
  const [commits, setCommits] = useState<boolean[]>([]);
  const words = ['さくら', 'いぬ'];
  return <KanaClimbText words={words} commits={commits} value={value} onChange={setValue} stageKey="t" meColor="#ef4444" disabled={false}
    rival={{ name: 'Aiko', color: '#5aa9ff', word: 0, chars: 1 }}
    onCommit={(word) => { onCommit(word); setCommits((c) => [...c, word === words[c.length]]); setValue(''); }} />;
}

describe('campo do KanaClimb', () => {
  it('espaço manda a palavra e o campo volta ao começo; palavra errada fica marcada', () => {
    const onCommit = vi.fn();
    const { container } = render(<Harness onCommit={onCommit} />);
    const input = screen.getByLabelText('Digite a palavra em romaji') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'saku' } });
    expect(input.value).toBe('さく');
    fireEvent.change(input, { target: { value: 'さくra ' } });
    expect(onCommit).toHaveBeenLastCalledWith('さくら');
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: 'ika' } });
    expect(container.querySelector('.kc-input')?.className).toContain('is-wrong');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith('いか');
    expect(container.querySelectorAll('.kc-word.is-missed')).toHaveLength(1);
  });
  it('mostra o cursor do adversário com o nome dele', () => {
    render(<Harness onCommit={() => undefined} />);
    expect(screen.getByText('Aiko').closest('.kc-caret')?.className).toContain('is-rival');
  });
});
