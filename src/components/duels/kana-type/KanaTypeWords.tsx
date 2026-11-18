'use client';

import { memo, useCallback, useLayoutEffect, useRef } from 'react';
import { kanaTypeInput, type KanaTypeScript, type KanaTypeWord } from '@/lib/duels/kana-type';

interface Props {
  words: KanaTypeWord[];
  parts: string[];
  script: KanaTypeScript;
}

export const KanaTypeWords = memo(function KanaTypeWords({ words, parts, script }: Props) {
  const flow = useRef<HTMLDivElement>(null);
  const activeWord = useRef<HTMLSpanElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const activeIndex = parts.length - 1;

  const measure = useCallback(() => {
    const row = flow.current;
    if (!row || !anchor.current || !activeWord.current) return;
    const origin = row.getBoundingClientRect();
    const point = anchor.current.getBoundingClientRect();
    row.style.setProperty('--typing-scroll', `${activeWord.current.offsetTop}px`);
    row.style.setProperty('--caret-x', `${point.left - origin.left}px`);
    row.style.setProperty('--caret-y', `${point.top - origin.top}px`);
  }, []);

  useLayoutEffect(measure);
  useLayoutEffect(() => {
    let mounted = true;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (flow.current) observer?.observe(flow.current);
    void document.fonts?.ready.then(() => { if (mounted) measure(); });
    return () => { mounted = false; observer?.disconnect(); };
  }, [measure]);

  return (
    <div className="kanatype-lines" aria-hidden="true">
      <div className="kanatype-word-flow" ref={flow}>
        {words.map((word, index) => {
          const target = word[script];
          const raw = parts[index];
          const active = index === activeIndex;
          const submitted = index < activeIndex;
          const final = raw ? kanaTypeInput(raw, word, script, true) : '';
          const live = submitted || final === target ? final : raw ? kanaTypeInput(raw, word, script, false) : '';
          const pending = active && script === 'hiragana' ? (live.match(/[a-z]+$/)?.[0] ?? '') : '';
          const typed = pending ? live.slice(0, -pending.length) : live;
          const extra = typed.slice(target.length);
          return (
            <span key={index} className="kanatype-word" ref={active ? activeWord : undefined}
              data-active={active || undefined} data-missed={submitted && final !== target || undefined}>
              {[...target].map((letter, position) => {
                const state = position < typed.length ? (letter === typed[position] ? 'correct' : 'wrong')
                  : submitted ? 'missing' : undefined;
                return (
                  <span className="kanatype-letter" key={position} ref={active && position === typed.length ? anchor : undefined}
                    data-state={state}>
                    {letter}
                    {active && position === typed.length && pending && <span className="kanatype-pending">{pending.slice(-7)}</span>}
                  </span>
                );
              })}
              {extra && <span className="kanatype-extra">{extra.length > 5 ? `${extra.slice(0, 5)}…` : extra}</span>}
              {active && typed.length >= target.length &&
                <span className="kanatype-letter kanatype-tail" ref={anchor}>
                  {pending && <span className="kanatype-pending">{pending.slice(-7)}</span>}
                </span>}
            </span>
          );
        })}
        <span className="kanatype-caret" />
      </div>
    </div>
  );
});
