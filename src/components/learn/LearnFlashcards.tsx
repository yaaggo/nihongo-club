'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import { ArrowLeft, ArrowRight, Volume2, CheckCircle2, RotateCcw } from 'lucide-react';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
}

export function LearnFlashcards({ characters, moduleTitle, stageSlug }: LearnFlashcardsProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  const current = characters[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / characters.length) * 100);

  function handleNext() {
    if (currentIndex < characters.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCompleted(true);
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
        <div className="w-16 h-16 rounded-2xl bg-[#171A20] border border-[#292D35] text-[#6F9B80] flex items-center justify-center mx-auto mb-6 shadow-lg">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="font-serif text-xs text-[#B8323C] uppercase tracking-widest mb-1">
          完了 • CONCLUÍDO
        </div>
        <h2 className="text-xl font-bold text-[#F1F0ED] mb-2 tracking-tight">
          Estudo Concluído
        </h2>
        <p className="text-xs text-[#A1A3AA] mb-8 leading-relaxed">
          Você passou pelas 5 vogais do Hiragana. Coloque sua memorização à prova nos exercícios de velocidade ou no desafio de sobrevivência.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#171A20] hover:bg-[#1E222A] border border-[#292D35] text-xs font-medium text-[#F1F0ED] transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-[#A1A3AA]" />
            Rever Caracteres
          </button>
          <Link
            href={`/stage/${stageSlug}`}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-xs font-semibold text-[#F1F0ED] transition-all shadow-md"
          >
            Ir para os Exercícios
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
          href={`/stage/${stageSlug}`}
          className="inline-flex items-center gap-2 text-xs text-[#A1A3AA] hover:text-[#F1F0ED] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para a etapa
        </Link>
        <span className="text-xs font-mono text-[#A1A3AA]">
          {currentIndex + 1} / {characters.length}
        </span>
      </div>

      {/* Progress Bar in Crimson */}
      <div className="w-full bg-[#171A20] h-1 rounded-full overflow-hidden mb-8 border border-[#292D35]/50">
        <div
          className="bg-[#B8323C] h-full transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Study Card with Prominent Japanese Typographic Centerpiece */}
      <div className="bg-[#171A20] border border-[#292D35] rounded-3xl p-8 sm:p-12 text-center shadow-2xl relative">
        {/* Subtle Japanese Hanko watermark in top right */}
        <div className="absolute top-5 right-5 text-[11px] font-serif text-[#666A73]/40 select-none">
          第{current.order_index}文字
        </div>

        {/* Japanese Character - Big, clean, serene */}
        <div className="text-8xl sm:text-9xl font-serif font-bold text-[#F1F0ED] my-6 select-none tracking-normal">
          {current.japanese_character}
        </div>

        {/* Romaji */}
        <div className="text-2xl font-bold font-mono text-[#B8323C] tracking-widest mb-6">
          {current.romaji}
        </div>

        {/* Divider */}
        <div className="w-12 h-px bg-[#292D35] mx-auto mb-6" />

        {/* Phonetics & Pronunciation Guide */}
        <div className="space-y-3 text-left bg-[#0B0C0F] p-4 rounded-2xl border border-[#292D35]/70">
          <div className="flex items-start gap-2.5">
            <Volume2 className="w-4 h-4 text-[#B8323C] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#F1F0ED]">Pronúncia Japonesa:</p>
              <p className="text-xs text-[#A1A3AA] mt-0.5 leading-relaxed">
                {current.pronunciation}
              </p>
            </div>
          </div>

          {current.mnemonic && (
            <div className="pt-2 border-t border-[#171A20]">
              <p className="text-[10px] font-medium text-[#666A73] uppercase tracking-wider mb-0.5">
                Dica de Memorização:
              </p>
              <p className="text-xs text-[#F1F0ED]/80 italic">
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
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#171A20] hover:bg-[#1E222A] border border-[#292D35] text-xs text-[#F1F0ED] font-medium transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ArrowLeft className="w-4 h-4" />
          Anterior
        </button>

        <button
          onClick={handleNext}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] text-xs font-semibold transition-all shadow-md"
        >
          {currentIndex === characters.length - 1 ? 'Concluir Estudo' : 'Próximo'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
