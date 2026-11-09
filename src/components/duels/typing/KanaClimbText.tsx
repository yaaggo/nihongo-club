'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Keyboard } from 'lucide-react';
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
  meName?: string;
  /** Muda a cada fase: limpa e foca o campo. */
  stageKey: string;
}

/** Posiciona um cursor sobre o kana `char` da palavra `word` (ou logo depois do último). */
function placeCaret(caret: HTMLElement | null, box: HTMLElement | null, word: number, char: number) {
  if (!caret || !box) return;
  const exact = box.querySelector<HTMLElement>(`[data-k="${word}:${char}"]`);
  const end = exact ? null : box.querySelector<HTMLElement>(`[data-k="${word}:end"]`);
  const target = exact ?? end;
  if (!target) { caret.style.opacity = '0'; return; }
  // medido em relação ao próprio texto: o cursor acompanha a quebra de linha e o tamanho da fonte
  const origin = box.getBoundingClientRect(), rect = target.getBoundingClientRect();
  const x = rect.left - origin.left + (exact ? 0 : rect.width), y = rect.top - origin.top;
  caret.style.opacity = '1';
  caret.style.height = `${rect.height}px`;
  caret.style.transform = `translate(${x}px, ${y}px)`;
}

/**
 * Texto da fase com o seu cursor (e o do adversário) deslizando de kana em kana, e o campo onde se digita em romaji e
 * aparece hiragana, como nos flashcards. Espaço (ou Enter) manda a palavra: ela não pode mais ser corrigida e o campo
 * volta ao começo. Enquanto digita, o que não bate com a palavra de cima fica vermelho nas duas partes.
 */
export function KanaClimbText({ words, commits, value, onChange, onCommit, disabled, rival, meColor, meName = 'Você', stageKey }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLParagraphElement>(null);
  const meCaret = useRef<HTMLSpanElement>(null), rivalCaret = useRef<HTMLSpanElement>(null);
  const current = commits.length;
  const target = words[current] ?? '';
  const compared = compareWord(target, value);
  const typed = typedCount(value);
  const wrongNow = compared.chars.some((c) => c.state === 'wrong') || compared.extra.length > 0;

  useEffect(() => { if (!disabled) input.current?.focus({ preventScroll: true }); }, [disabled, stageKey, current]);
  // os cursores andam depois de cada mudança (a transição CSS faz o deslize)
  useLayoutEffect(() => {
    placeCaret(meCaret.current, box.current, current, Math.min(typed, [...target].length + compared.extra.length));
    if (rival) placeCaret(rivalCaret.current, box.current, rival.word, rival.chars);
  });
  useEffect(() => {
    const again = () => { placeCaret(meCaret.current, box.current, current, typed); if (rival) placeCaret(rivalCaret.current, box.current, rival.word, rival.chars); };
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  });

  function send(raw: string) {
    const word = finalWord(raw);
    if (!word || disabled || current >= words.length) return;
    onCommit(word);
  }

  return <div className="kc-typing" style={{ '--me': meColor, ...(rival ? { '--rival': rival.color } : {}) } as CSSProperties}>
    <div className="kc-panel">
      <p ref={box} className="kc-text" lang="ja" aria-label={`Digite: ${words.join(' ')}`} onClick={() => input.current?.focus()}>
        {words.map((word, w) => {
          const done = w < current, active = w === current;
          const chars = active ? compared.chars : [...word].map((char) => ({ char, state: done ? (commits[w] ? 'ok' : 'wrong') : 'todo' }));
          return <Fragment key={`${stageKey}-${w}`}>
            <span className={`kc-word ${done ? (commits[w] ? 'is-done' : 'is-missed') : ''} ${active ? 'is-active' : ''}`}>
              {chars.map((c, i) => <span key={i} data-k={`${w}:${i}`} className={`kc-char is-${c.state}`}>{c.char}</span>)}
              {active && compared.extra && [...compared.extra].map((c, i) => <span key={`x${i}`} data-k={`${w}:${chars.length + i}`} className="kc-char is-extra">{c}</span>)}
              <span data-k={`${w}:end`} className="kc-end" />
            </span>
            {w < words.length - 1 && <span className="kc-space"> </span>}
          </Fragment>;
        })}
        <span ref={meCaret} className="kc-caret is-me" aria-hidden="true"><i>{meName}</i></span>
        {rival && <span ref={rivalCaret} className="kc-caret is-rival" aria-hidden="true"><i>{rival.name}</i></span>}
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
    </div>
    <p className="kc-hint"><Keyboard size={15} aria-hidden="true" />Digite em romaji · <kbd>Espaço</kbd> manda a palavra · não dá para voltar</p>
  </div>;
}
