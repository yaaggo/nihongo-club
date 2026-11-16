'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronsRight, Layers, Lightbulb, MessageSquare, Volume2 } from 'lucide-react';
import type { Character, Word } from '@/types';
import { breakdownWord } from '@/lib/words/tutorial';
import { playJapaneseText } from '@/lib/audio/speech';
import { usePreloadJapanese } from '@/lib/audio/use-preload-japanese';
import { pressToPlay } from '@/lib/audio/press-to-play';
import { ViewportFit } from '@/components/exercises/ViewportFit';

type SentencePart = { text: string; isWord: boolean; playable: boolean };

function splitSentence(sentence: string, word: string, vocabulary: string[]): SentencePart[] {
  // A longer entry takes precedence over particles or other entries at the same position.
  const terms = vocabulary.map(text => text.trim()).filter(Boolean).sort((a, b) => b.length - a.length);
  const wordAt = word ? sentence.indexOf(word) : -1;
  const parts: SentencePart[] = [];
  for (let start = 0; start < sentence.length;) {
    const term = terms.find(text => sentence.startsWith(text, start));
    const text = term ?? sentence[start];
    const end = start + text.length;
    const isWord = wordAt >= 0 && start < wordAt + word.length && end > wordAt;
    const previous = parts.at(-1);
    if (!term && previous && !previous.playable && previous.isWord === isWord) {
      previous.text += text;
    } else {
      parts.push({ text, isWord, playable: term !== undefined });
    }
    start = end;
  }
  return parts;
}

const PARTICLE_READINGS: Record<string, string> = {
  は: 'わ',
  へ: 'え',
  を: 'お',
};

export function VocabularyCard({ word, characters, index, count, onPrev, onNext, onSkip }: {
  word: Word; characters: Character[]; index: number; count: number; onPrev: () => void; onNext: () => void;
  /** Pula a apresentação e vai direto para a prática com ajuda. */
  onSkip?: () => void;
}) {
  const parts = breakdownWord(word, characters);
  const example = word.example;
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const active = hovered ?? focused ?? pinned;
  const sentenceParts = example ? splitSentence(example.japanese, word.kana, example.vocabulary.map(entry => entry.text)) : [];
  usePreloadJapanese([word.kana, ...parts.map((part) => part.kana), example?.japanese, ...(example?.vocabulary ?? []).map((entry) => PARTICLE_READINGS[entry.text] ?? entry.text)]);

  useEffect(() => {
    function handleArrow(event: KeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;

      const previous = event.key === 'ArrowLeft';
      if (previous ? index === 0 : index >= count - 1) return;
      event.preventDefault();
      if (previous) onPrev();
      else onNext();
    }

    window.addEventListener('keydown', handleArrow);
    return () => window.removeEventListener('keydown', handleArrow);
  }, [index, count, onPrev, onNext]);

  function fragmentHandlers(text: string) {
    return {
      onMouseEnter: () => setHovered(text),
      onMouseLeave: () => setHovered(null),
      onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
        if (event.currentTarget.matches(':focus-visible')) setFocused(text);
      },
      onBlur: () => setFocused(null),
      onClick: () => {
        playJapaneseText(PARTICLE_READINGS[text] ?? text);
        setPinned(value => value === text ? null : text);
      },
    };
  }
  return <div className="w-full">
    <div className="flex items-center justify-between gap-3 pb-2">
      <span className="inline-flex items-center gap-2 text-sm text-[#d1d5db]"><BookOpen size={18} className="text-[#e5484d]"/>Palavra {index + 1} de {count}</span>
      {onSkip && <button type="button" onClick={onSkip} aria-label="Pular a apresentação e ir para a prática com ajuda" title="Pular a apresentação e ir para a prática com ajuda"
        className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white/[0.08] backdrop-blur-md ring-1 ring-white/[0.16] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)] text-[13px] font-medium text-[#e5e7eb] hover:bg-white/[0.14] active:scale-95 transition-all cursor-pointer">
        <span className="hidden sm:inline">Pular para a prática</span><span className="sm:hidden">Pular</span><ChevronsRight size={17}/>
      </button>}
    </div>

    <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-10 py-2 sm:py-4 text-center sm:text-left">
      <span lang="ja" className="font-sans-jp font-bold text-[56px] sm:text-[76px] leading-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.6)]">{word.kana}</span>
      <div className="sm:border-l border-white/10 sm:pl-10">
        <div className="flex items-center justify-center sm:justify-start gap-2 text-[#e5484d] font-semibold text-xl">{word.romaji}
          <button type="button" {...pressToPlay(() => playJapaneseText(word.kana))} aria-label={`Ouvir palavra completa: ${word.kana}`} title={`Ouvir palavra completa: ${word.kana} (${word.romaji})`} className="rounded-full bg-[#e5484d]/15 p-2 hover:bg-[#e5484d]/30 transition-colors"><Volume2 size={16}/><span className="sr-only">Ouvir palavra completa</span></button>
        </div>
        <p className="text-2xl sm:text-[28px] font-semibold text-white">{word.meaning}</p>
        {word.kanji && <p className="mt-1 text-sm text-[#9ca3af]">{word.kanji} · Escrita em kanji</p>}
      </div>
    </div>

    <section className="py-2 sm:py-3">
      <div className="flex justify-between items-center gap-2 text-sm"><h2 className="flex items-center gap-2 font-semibold text-[#e5e7eb]"><Layers size={18} className="text-[#e5484d]"/>Composição da palavra</h2><span className="text-[#9ca3af] text-xs">{word.kana.length} caracteres</span></div>
      <div className="flex flex-wrap justify-center items-center gap-2 mt-2">
        {parts.map((part, i) => <React.Fragment key={`${part.kana}-${i}`}>
          {i > 0 && <span className="text-[#e5484d]">+</span>}
          <button type="button" title={`Ouvir caractere "${part.kana}" (${part.romaji})`} {...pressToPlay(() => playJapaneseText(part.kana))} className="flex items-center gap-2 rounded-full bg-white/[0.05] ring-1 ring-white/[0.1] px-4 py-1.5 hover:bg-white/[0.1] transition-colors">
            <span lang="ja" className="font-sans-jp font-bold text-2xl">{part.kana}</span><span className="border-l border-white/15 pl-2 text-xs text-[#e5484d]">{part.romaji}</span><Volume2 size={14} className="text-[#e5484d]"/>
          </button>
        </React.Fragment>)}
      </div>
    </section>

    {example && <>
      <section className="py-2 sm:py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#e5e7eb]"><MessageSquare size={18} className="text-[#e5484d]"/>Exemplo de uso</h2>
        <div className="mt-2 rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] p-3 sm:p-4"><div className="border-l-2 border-[#e5484d] pl-3 sm:pl-4">
          <div className="flex items-center gap-2">
            <p lang="ja" data-testid="example-sentence" className="font-sans-jp font-medium text-[22px] sm:text-[28px] leading-snug whitespace-pre-wrap">
              {sentenceParts.map(({ text, isWord, playable }, i) => {
                const isActive = playable && active === text;
                const wordColor = isWord ? 'text-[#e5484d]' : '';
                if (!playable) return <span key={i} className={wordColor}>{text}</span>;
                return <button type="button" key={i} aria-label={`Ouvir trecho: ${text}`} aria-pressed={pinned === text}
                  {...fragmentHandlers(text)}
                  className={`cursor-pointer rounded-md transition-colors ${isActive ? 'bg-[#ff8a8e]/[0.12]' : ''} ${wordColor}`}>
                  {text}
                </button>;
              })}
            </p>
            <button type="button" aria-label="Ouvir frase de exemplo" {...pressToPlay(() => playJapaneseText(example.japanese))} className="shrink-0 rounded-full bg-[#e5484d]/15 p-2 text-[#e5484d] hover:bg-[#e5484d]/30 transition-colors"><Volume2 size={16}/></button>
          </div>
          <p className="mt-1 text-sm text-[#9ca3af]">{example.romaji}</p><p className="mt-1 text-base font-medium text-white">{example.translation}</p>
        </div></div>
      </section>
      {example.vocabulary.length > 0 && <div className="flex flex-wrap items-center gap-2 py-2 text-sm" role="group" aria-label="Vocabulário da frase">
        <span className="inline-flex items-center gap-2 mr-1 text-[#e5e7eb]"><BookOpen size={18} className="text-[#e5484d]"/>Vocabulário da frase:</span>
        {example.vocabulary.map((entry, i) => {
          const text = entry.text.trim();
          const on = active === text;
          return <button type="button" key={i} aria-pressed={pinned === text}
            {...fragmentHandlers(text)}
            className={`rounded-full px-3 py-1.5 ring-1 ring-white/[0.08] text-[#d1d5db] transition-colors cursor-pointer ${on ? 'bg-[#ff8a8e]/[0.12]' : 'bg-white/[0.05] hover:bg-white/[0.1]'}`}>
            <Volume2 size={14} aria-hidden="true" className="inline-block mr-1.5 text-[#ff9fa2]"/>
            <span lang="ja" className="text-[#ff9fa2] font-medium">{entry.text}</span> = {entry.meaning}
          </button>;
        })}
      </div>}
      <div className="flex items-start gap-3 rounded-2xl bg-white/[0.03] ring-1 ring-white/[0.08] px-4 py-2.5 text-sm leading-relaxed"><Lightbulb size={18} className="mt-0.5 shrink-0 text-[#e5484d]"/><span className="text-[#e5484d] font-semibold">Dica</span><span className="border-l border-white/15 pl-3 text-[#d1d5db]">{example.tip}</span></div>
    </>}

    <div className="mt-4 flex justify-between gap-3">
      <button onClick={onPrev} disabled={index === 0} className="h-11 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] ring-1 ring-white/[0.1] text-sm disabled:opacity-35 inline-flex items-center gap-2 transition-colors"><ArrowLeft className="w-4 h-4"/>Anterior</button>
      <button onClick={onNext} className="h-11 px-6 rounded-xl bg-[#EF4444] hover:brightness-110 active:scale-95 text-sm font-semibold text-white inline-flex items-center gap-2 transition-all">{index + 1 >= count ? 'Praticar com ajuda' : 'Próxima palavra'}<ArrowRight className="w-4 h-4"/></button>
    </div>
  </div>;
}

/** A apresentação cabe sempre na tela: encolhe só se faltar altura (mínimo 60%). */
export function VocabularyScreen(props: React.ComponentProps<typeof VocabularyCard>) {
  return <ViewportFit enabled fill={false}><VocabularyCard key={props.word.id} {...props} /></ViewportFit>;
}
