'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import { ArrowLeft, ArrowRight, Volume2, CheckCircle2, RotateCcw } from 'lucide-react';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
  moduleId: string;
}

export function LearnFlashcards({ characters, moduleTitle, stageSlug, moduleId }: LearnFlashcardsProps) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const reported = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  const current = characters[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / characters.length) * 100);

  function handleNext() {
    if (currentIndex < characters.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCompleted(true);
      if (!reported.current) {
        reported.current = true;
        fetch(`/api/modules/${moduleId}/steps/learn/complete`, { method: 'POST' }).catch(() => {});
      }
    }
  }

  function handlePrev() {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }

  function handleReset() {
    setCurrentIndex(0);
    setCompleted(false);
  }

  if (completed) {
    return (
      <div className="max-w-md mx-auto text-center py-12 px-4">
        <div className="w-16 h-16 rounded-2xl bg-[#151619] border border-[#292B30] text-[#6F9B80] flex items-center justify-center mx-auto mb-6 shadow-lg">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="font-serif text-xs text-[#B83C45] uppercase tracking-widest mb-1">
          完了 • CONCLUÍDO
        </div>
        <h2 className="text-xl font-bold text-[#E8E8E8] mb-2 tracking-tight">
          Estudo Concluído
        </h2>
        <p className="text-xs text-[#777980] mb-8 leading-relaxed">
          Você passou pelas 5 vogais do Hiragana. Coloque sua memorização à prova nos exercícios de velocidade ou no desafio de sobrevivência.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#151619] hover:bg-[#1D1F23] border border-[#292B30] text-xs font-medium text-[#E8E8E8] transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-[#777980]" />
            Rever Caracteres
          </button>
          <Link
            href={journeyHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B83C45] hover:bg-[#D15A61] active:bg-[#81242D] text-xs font-semibold text-[#E8E8E8] transition-all shadow-md"
          >
            Voltar à jornada
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-4">
        <Link
          href={journeyHref}
          className="inline-flex items-center gap-2 text-xs text-[#777980] hover:text-[#E8E8E8] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar à jornada
        </Link>
        <span className="text-xs font-mono text-[#777980]">
          {currentIndex + 1} / {characters.length}
        </span>
      </div>

      {/* Progress Bar in Crimson */}
      <div className="w-full bg-[#151619] h-1 rounded-full overflow-hidden mb-8 border border-[#292B30]/50">
        <div
          className="bg-[#B83C45] h-full transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Study Card with Prominent Japanese Typographic Centerpiece */}
      <div className="bg-[#151619] border border-[#292B30] rounded-3xl p-8 sm:p-12 text-center shadow-2xl relative">
        {/* Subtle Japanese Hanko watermark in top right */}
        <div className="absolute top-5 right-5 text-[11px] font-serif text-[#666A73]/40 select-none">
          第{current.order_index}文字
        </div>

        {/* Japanese Character - Big, clean, serene */}
        <div className="text-8xl sm:text-9xl font-serif font-bold text-[#E8E8E8] my-6 select-none tracking-normal">
          {current.japanese_character}
        </div>

        {/* Romaji */}
        <div className="text-2xl font-bold font-mono text-[#B83C45] tracking-widest mb-6">
          {current.romaji}
        </div>

        {/* Divider */}
        <div className="w-12 h-px bg-[#292B30] mx-auto mb-6" />

        {/* Phonetics & Pronunciation Guide */}
        <div className="space-y-3 text-left bg-[#101114] p-4 rounded-2xl border border-[#292B30]/70">
          <div className="flex items-start gap-2.5">
            <Volume2 className="w-4 h-4 text-[#B83C45] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#E8E8E8]">Pronúncia Japonesa:</p>
              <p className="text-xs text-[#777980] mt-0.5 leading-relaxed">
                {current.pronunciation}
              </p>
            </div>
          </div>

          {current.mnemonic && (
            <div className="pt-2 border-t border-[#151619]">
              <p className="text-[10px] font-medium text-[#666A73] uppercase tracking-wider mb-0.5">
                Dica de Memorização:
              </p>
              <p className="text-xs text-[#E8E8E8]/80 italic">
                &ldquo;{current.mnemonic}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-4 mt-8">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#151619] hover:bg-[#1D1F23] border border-[#292B30] text-xs text-[#E8E8E8] font-medium transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ArrowLeft className="w-4 h-4" />
          Anterior
        </button>

        <button
          onClick={handleNext}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B83C45] hover:bg-[#D15A61] active:bg-[#81242D] text-[#E8E8E8] text-xs font-semibold transition-all shadow-md"
        >
          {currentIndex === characters.length - 1 ? 'Concluir Estudo' : 'Próximo'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
