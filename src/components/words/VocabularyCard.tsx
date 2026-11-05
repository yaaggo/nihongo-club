'use client';

import React from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Flower2, Lightbulb, MessageSquare, Volume2 } from 'lucide-react';
import type { Character, Word } from '@/types';
import { breakdownWord } from '@/lib/words/tutorial';
import { playJapaneseText } from '@/lib/audio/speech';

export function VocabularyCard({ word, characters, index, count, onPrev, onNext }: {
  word: Word; characters: Character[]; index: number; count: number; onPrev: () => void; onNext: () => void;
}) {
  const parts = breakdownWord(word, characters);
  const example = word.example;
  const wordPosition = example && word.kana ? example.japanese.indexOf(word.kana) : -1;
  return <div>
    <article className="rounded-[18px] border border-white/[0.08] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] shadow-[0_20px_60px_rgba(0,0,0,.5)] p-4 sm:p-5">
      <div className="flex items-center justify-between text-xs text-[#c4bfbd]">
        <span className="inline-flex items-center gap-2"><BookOpen size={18} className="text-[#e5484d]"/>Palavra {index + 1} de {count}</span>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-8 py-3 text-center sm:text-left">
        <span className="font-serif-jp text-5xl sm:text-6xl leading-tight">{word.kana}</span>
        <div className="sm:border-l border-white/10 sm:pl-8">
          <div className="flex items-center justify-center sm:justify-start gap-2 text-[#e5484d] font-semibold text-lg">{word.romaji}
            <button type="button" onClick={() => playJapaneseText(word.kana)} aria-label={`Ouvir palavra completa: ${word.kana}`} title={`Ouvir palavra completa: ${word.kana} (${word.romaji})`} className="rounded-full bg-[#e5484d]/10 p-2 hover:bg-[#e5484d]/20"><Volume2 size={15}/><span className="sr-only">Ouvir palavra completa</span></button>
          </div>
          <p className="text-xl font-semibold">{word.meaning}</p>
          {word.kanji && <p className="mt-1 text-xs text-[#8e898a]">{word.kanji} · Escrita em kanji</p>}
        </div>
      </div>
      <section className="border-t border-white/10 py-3">
        <div className="flex justify-between items-center gap-2 text-xs"><h2 className="flex items-center gap-2 font-semibold"><Flower2 size={17} className="text-[#e5484d]"/>Composição da palavra</h2><span className="text-[#8e898a]">{word.kana.length} caracteres</span></div>
        <div className="flex flex-wrap justify-center items-center gap-2 mt-2">
          {parts.map((part, i) => <React.Fragment key={`${part.kana}-${i}`}>
            {i > 0 && <span className="text-[#e5484d]">+</span>}
            <button type="button" title={`Ouvir caractere "${part.kana}" (${part.romaji})`} onClick={() => playJapaneseText(part.kana)} className="flex items-center gap-2 rounded-xl border border-[#e5484d]/25 bg-white/[0.03] px-3 py-1.5 hover:bg-white/[0.08]">
              <span className="font-serif-jp text-2xl">{part.kana}</span><span className="border-l border-white/10 pl-2 text-xs text-[#e5484d]">{part.romaji}</span><Volume2 size={14} className="text-[#e5484d]"/>
            </button>
          </React.Fragment>)}
        </div>
      </section>
      {example && <>
        <section className="border-t border-white/10 pt-3">
          <div className="flex items-center text-xs"><h2 className="flex items-center gap-2 font-semibold"><MessageSquare size={17} className="text-[#e5484d]"/>Exemplo de uso</h2></div>
          <div className="mt-2 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"><div className="border-l-2 border-[#e5484d] pl-3">
            <div className="flex items-center gap-2"><p lang="ja" className="font-serif-jp text-xl sm:text-2xl">{wordPosition < 0 ? example.japanese : <>{example.japanese.slice(0, wordPosition)}<span className="text-[#e5484d]">{word.kana}</span>{example.japanese.slice(wordPosition + word.kana.length)}</>}</p><button type="button" aria-label="Ouvir frase de exemplo" onClick={() => playJapaneseText(example.japanese)} className="rounded-full bg-[#e5484d]/10 p-2 text-[#e5484d] hover:bg-[#e5484d]/20"><Volume2 size={15}/></button></div>
            <p className="mt-1 text-xs text-[#8e898a]">{example.romaji}</p><p className="mt-1 text-sm">{example.translation}</p>
          </div></div>
        </section>
        <div className="flex flex-wrap items-center gap-2 py-3 text-xs"><span className="inline-flex items-center gap-2 mr-1"><BookOpen size={17} className="text-[#e5484d]"/>Vocabulário da frase:</span>{example.vocabulary.map((entry, i) => <span key={i} className="rounded-full bg-white/[0.04] px-2 py-1"><span lang="ja" className="text-[#e58b8e]">{entry.text}</span> = {entry.meaning}</span>)}</div>
        <div className="flex items-start gap-3 rounded-xl border border-white/10 px-3 py-2 text-xs leading-relaxed"><Lightbulb size={18} className="shrink-0 text-[#e5484d]"/><span className="text-[#e5484d] font-semibold">Dica</span><span className="border-l border-white/10 pl-3 text-[#d4cecc]">{example.tip}</span></div>
      </>}
    </article>
    <div className="mt-3 flex justify-between gap-3">
      <button onClick={onPrev} disabled={index === 0} className="h-10 px-4 rounded-[10px] bg-white/[0.06] border border-white/[0.1] text-sm disabled:opacity-35 inline-flex items-center gap-2"><ArrowLeft className="w-4 h-4"/>Anterior</button>
      <button onClick={onNext} className="h-10 px-5 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white inline-flex items-center gap-2">{index + 1 >= count ? 'Praticar com ajuda' : 'Próxima palavra'}<ArrowRight className="w-4 h-4"/></button>
    </div>
  </div>;
}
