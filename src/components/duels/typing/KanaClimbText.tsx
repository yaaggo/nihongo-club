import { Fragment, useEffect, useRef, type CSSProperties } from 'react';
import { compareWord, finalWord, toKana, typedCount } from './kana-typing';

export interface RivalCaret { name: string; color: string; word: number; chars: number }

interface Props {
  words: string[];
  /** Acerto/erro das palavras que você já mandou (a palavra atual é `commits.length`). */
  commits: boolean[];
  value: string;
  onChange: (value: string) => void;
  onCommit: (word: string) => void;
  disabled: boolean;
  rival?: RivalCaret | null;
  meColor: string;
  /** Muda a cada fase: limpa e foca o campo. */
  stageKey: string;
}

/**
 * Texto da fase com o seu cursor (e o do adversário) + o campo onde se digita em romaji e aparece hiragana,
 * como nos flashcards. Espaço (ou Enter) manda a palavra: ela não pode mais ser corrigida e o campo volta ao começo.
 * Enquanto digita, o que não bate com a palavra de cima fica vermelho nas duas partes.
 */
export function KanaClimbText({ words, commits, value, onChange, onCommit, disabled, rival, meColor, stageKey }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const current = commits.length;
  const target = words[current] ?? '';
  const compared = compareWord(target, value);
  const typed = typedCount(value);
  const wrongNow = compared.chars.some((c) => c.state === 'wrong') || compared.extra.length > 0;

  useEffect(() => { if (!disabled) input.current?.focus({ preventScroll: true }); }, [disabled, stageKey, current]);

  function send(raw: string) {
    const word = finalWord(raw);
    if (!word || disabled || current >= words.length) return;
    onCommit(word);
  }

  return <div className="kc-typing" style={{ '--me': meColor, ...(rival ? { '--rival': rival.color } : {}) } as CSSProperties}>
    <p className="kc-text" lang="ja" aria-label={`Digite: ${words.join(' ')}`} onClick={() => input.current?.focus()}>
      {words.map((word, w) => {
        const done = w < current, active = w === current;
        const rivalHere = rival && rival.word === w;
        const chars = active ? compared.chars : [...word].map((char) => ({ char, state: done ? (commits[w] ? 'ok' : 'wrong') : 'todo' }));
        return <Fragment key={`${stageKey}-${w}`}>
          <span className={`kc-word ${done ? (commits[w] ? 'is-done' : 'is-missed') : ''} ${active ? 'is-active' : ''}`}>
            {chars.map((c, i) => <span key={i} className={`kc-char is-${c.state}`}>
              {active && i === typed && <span className="kc-caret is-me" />}
              {rivalHere && i === rival.chars && <span className="kc-caret is-rival"><i>{rival.name}</i></span>}
              {c.char}
            </span>)}
            {active && compared.extra && <span className="kc-char is-extra">{compared.extra}</span>}
            {active && typed >= chars.length && !compared.extra && <span className="kc-caret is-me is-end" />}
            {rivalHere && rival.chars >= chars.length && <span className="kc-caret is-rival is-end"><i>{rival.name}</i></span>}
          </span>
          {w < words.length - 1 && <span className="kc-space"> </span>}
        </Fragment>;
      })}
    </p>
    <label className={`kc-input ${wrongNow ? 'is-wrong' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input ref={input} aria-label="Digite a palavra em romaji" value={value} disabled={disabled} lang="ja" data-kana="true" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="next"
        aria-invalid={wrongNow}
        onChange={(event) => {
          const raw = event.target.value;
          // espaço manda a palavra (no celular o espaço chega aqui, não no teclado físico)
          if (/\s/.test(raw)) { const [first] = raw.split(/\s/); if (first.trim()) send(first); else onChange(''); return; }
          onChange(toKana(raw));
        }}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); send(value); } }} />
      <span className="kc-input-preview" aria-hidden="true">{target ? <>{current + 1}/{words.length}</> : null}</span>
    </label>
  </div>;
}
