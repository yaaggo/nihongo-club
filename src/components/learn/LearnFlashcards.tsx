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
        <div className="w-16 h-16 rounded-2xl bg-[#191B20] border border-[#2B2F38] text-[#10B981] flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-semibold text-[#F1F1F1] mb-2">
          Estudo Concluído!
        </h2>
        <p className="text-sm text-[#9297A1] mb-8">
          Você passou pelas 5 vogais do Hiragana. Agora coloque sua memória à prova nos exercícios cronometrados ou no desafio geral!
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#191B20] hover:bg-[#22252B] border border-[#2B2F38] text-sm text-[#F1F1F1] transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-[#9297A1]" />
            Rever Caracteres
          </button>
          <Link
            href={`/stage/${stageSlug}`}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#A78BFA] hover:bg-[#906ffa] text-sm font-medium text-[#101114] transition-colors"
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
      <div className="flex items-center justify-between mb-6">
        <Link
          href={`/stage/${stageSlug}`}
          className="inline-flex items-center gap-2 text-xs text-[#9297A1] hover:text-[#F1F1F1] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para a etapa
        </Link>
        <span className="text-xs font-medium text-[#9297A1]">
          {currentIndex + 1} de {characters.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[#191B20] h-1.5 rounded-full overflow-hidden mb-8 border border-[#2B2F38]">
        <div
          className="bg-[#A78BFA] h-full transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Study Card */}
      <div className="bg-[#191B20] border border-[#2B2F38] rounded-2xl p-8 sm:p-12 text-center shadow-lg transition-all">
        {/* Japanese Character */}
        <div className="text-8xl sm:text-9xl font-bold text-[#F1F1F1] my-4 tracking-normal select-none">
          {current.japanese_character}
        </div>

        {/* Romaji */}
        <div className="text-2xl font-semibold text-[#A78BFA] tracking-wide mb-6">
          {current.romaji}
        </div>

        {/* Divider */}
        <div className="w-12 h-px bg-[#2B2F38] mx-auto mb-6" />

        {/* Phonetics & Pronunciation Guide */}
        <div className="space-y-3 text-left bg-[#101114] p-4 rounded-xl border border-[#22252B]">
          <div className="flex items-start gap-2.5">
            <Volume2 className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-[#F1F1F1]">Pronúncia:</p>
              <p className="text-xs text-[#9297A1] mt-0.5 leading-relaxed">
                {current.pronunciation}
              </p>
            </div>
          </div>

          {current.mnemonic && (
            <div className="pt-2 border-t border-[#191B20]">
              <p className="text-[11px] font-medium text-[#9297A1] uppercase tracking-wider mb-0.5">
                Dica de Memorização:
              </p>
              <p className="text-xs text-[#F1F1F1]/80 italic">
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
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#191B20] hover:bg-[#22252B] border border-[#2B2F38] text-sm text-[#F1F1F1] font-medium transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ArrowLeft className="w-4 h-4" />
          Anterior
        </button>

        <button
          onClick={handleNext}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#A78BFA] hover:bg-[#906ffa] text-[#101114] text-sm font-semibold transition-colors"
        >
          {currentIndex === characters.length - 1 ? 'Concluir Estudo' : 'Próximo'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
