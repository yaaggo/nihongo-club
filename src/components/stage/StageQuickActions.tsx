'use client';

import React, { useState } from 'react';
import { SyllabaryModal } from './SyllabaryModal';
import { WordsModal } from './WordsModal';
import { Word, Module } from '@/types';

interface StageQuickActionsProps {
  seenKanas: string[];
  learnedWords: Word[];
  modules: Module[];
}

export function StageQuickActions({
  seenKanas,
  learnedWords,
  modules,
}: StageQuickActionsProps) {
  const [activeModal, setActiveModal] = useState<'syllabary' | 'words' | null>(null);

  const seenSet = React.useMemo(() => new Set(seenKanas), [seenKanas]);

  return (
    <>
      {/* Botões de Ação Rápida sob o Progresso */}
      <div className="grid grid-cols-2 gap-2 mt-3.5 mb-1">
        {/* Botão 1: Silabário (Japonês -> Português no Hover) */}
        <button
          type="button"
          onClick={() => setActiveModal('syllabary')}
          aria-label="Abrir Silabário"
          className="group relative h-[44px] rounded-xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.015] hover:border-[#e5484d]/40 hover:bg-[#201013]/70 hover:shadow-[0_4px_16px_rgba(229,72,77,0.22)] transition-all duration-200 flex items-center justify-center overflow-hidden cursor-pointer active:scale-95 select-none"
        >
          {/* Brilho animado de fundo no hover */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e5484d]/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 pointer-events-none" />

          {/* Texto Japonês Padrão */}
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#d8d3d2] group-hover:opacity-0 group-hover:scale-90 group-hover:-translate-y-1 transition-all duration-200 font-serif-jp tracking-wider">
            <span className="text-[#e5484d] font-bold text-sm">五</span>
            <span>五十音</span>
          </span>

          {/* Texto Português no Hover */}
          <span className="absolute inset-0 flex items-center justify-center text-xs sm:text-[13px] font-semibold text-[#ff858a] opacity-0 scale-90 translate-y-1 group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0 transition-all duration-200 tracking-wide">
            Silabário
          </span>
        </button>

        {/* Botão 2: Palavras (Japonês -> Português no Hover) */}
        <button
          type="button"
          onClick={() => setActiveModal('words')}
          aria-label="Abrir Palavras Aprendidas"
          className="group relative h-[44px] rounded-xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.015] hover:border-[#e5484d]/40 hover:bg-[#201013]/70 hover:shadow-[0_4px_16px_rgba(229,72,77,0.22)] transition-all duration-200 flex items-center justify-center overflow-hidden cursor-pointer active:scale-95 select-none"
        >
          {/* Brilho animado de fundo no hover */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e5484d]/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 pointer-events-none" />

          {/* Texto Japonês Padrão */}
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#d8d3d2] group-hover:opacity-0 group-hover:scale-90 group-hover:-translate-y-1 transition-all duration-200 font-serif-jp tracking-wider">
            <span className="text-[#e5484d] font-bold text-sm">語</span>
            <span>単語</span>
          </span>

          {/* Texto Português no Hover */}
          <span className="absolute inset-0 flex items-center justify-center text-xs sm:text-[13px] font-semibold text-[#ff858a] opacity-0 scale-90 translate-y-1 group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0 transition-all duration-200 tracking-wide">
            Palavras
          </span>
        </button>
      </div>

      {/* Modais de Exibição */}
      <SyllabaryModal
        isOpen={activeModal === 'syllabary'}
        onClose={() => setActiveModal(null)}
        seenKanas={seenSet}
      />

      <WordsModal
        isOpen={activeModal === 'words'}
        onClose={() => setActiveModal(null)}
        learnedWords={learnedWords}
        modules={modules}
      />
    </>
  );
}
