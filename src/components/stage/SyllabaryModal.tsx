'use client';

import React, { useState, useEffect } from 'react';
import { X, Volume2, Eye, EyeOff, LayoutGrid, Rows } from 'lucide-react';
import {
  HIRAGANA_BASIC_ROWS,
  HIRAGANA_DAKUTEN_ROWS,
  HIRAGANA_YOON_ROWS,
  SyllableCell,
} from '@/lib/content/syllabary';
import { playJapaneseText } from '@/lib/audio/speech';

interface SyllabaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  seenKanas: Set<string>;
}

export function SyllabaryModal({ isOpen, onClose, seenKanas }: SyllabaryModalProps) {
  const [activeTab, setActiveTab] = useState<'basic' | 'dakuten' | 'yoon'>('basic');
  const [displayMode, setDisplayMode] = useState<'tabs' | 'continuous'>('tabs');
  const [showAllRomaji, setShowAllRomaji] = useState(false);
  const [revealedKanas, setRevealedKanas] = useState<Set<string>>(new Set());

  // Fecha no ESC
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const basicSeenCount = HIRAGANA_BASIC_ROWS.flatMap((r) => r.cells)
    .filter((c): c is SyllableCell => c !== null)
    .filter((c) => seenKanas.has(c.kana)).length;

  const toggleKanaReveal = (kana: string) => {
    setRevealedKanas((prev) => {
      const next = new Set(prev);
      if (next.has(kana)) {
        next.delete(kana);
      } else {
        next.add(kana);
      }
      return next;
    });
  };

  const handleCellClick = (cell: SyllableCell) => {
    toggleKanaReveal(cell.kana);
    playJapaneseText(cell.kana);
  };

  const isRomajiVisible = (cell: SyllableCell) => {
    return showAllRomaji || revealedKanas.has(cell.kana);
  };

  const renderCell = (cell: SyllableCell | null, index: number) => {
    if (!cell) {
      return (
        <div
          key={`empty-${index}`}
          className="h-13 sm:h-[68px] rounded-lg sm:rounded-xl border border-white/[0.02] bg-white/[0.01] opacity-15 pointer-events-none"
        />
      );
    }

    const isSeen = seenKanas.has(cell.kana);
    const romajiShown = isRomajiVisible(cell);

    return (
      <button
        key={cell.kana}
        type="button"
        onClick={() => handleCellClick(cell)}
        title={`Clique para ouvir "${cell.kana}" e ver Romaji`}
        className={`group relative h-13 sm:h-[68px] rounded-lg sm:rounded-xl p-1 flex flex-col items-center justify-center transition-all duration-150 cursor-pointer text-center select-none active:scale-95 min-w-0 ${
          isSeen
            ? 'border border-[#e5484d]/45 bg-gradient-to-b from-[#2e1215]/85 via-[#1f1013]/90 to-[#140a0c] shadow-[0_2px_12px_rgba(229,72,77,0.2)] hover:border-[#ff595e] hover:shadow-[0_4px_18px_rgba(229,72,77,0.35)]'
            : 'border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.12] opacity-45 hover:opacity-80'
        }`}
      >
        {/* Indicador de Visto */}
        {isSeen && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#ff595e] shadow-[0_0_5px_#ff595e]" />
        )}

        {/* Caractere Japonês */}
        <span
          className={`text-lg sm:text-2xl font-serif-jp tracking-normal leading-none ${
            isSeen ? 'text-white font-medium drop-shadow-[0_1px_6px_rgba(255,255,255,0.25)]' : 'text-[#7d777a]'
          }`}
        >
          {cell.kana}
        </span>

        {/* Romaji */}
        <span
          className={`text-[10px] sm:text-xs font-mono mt-0.5 sm:mt-1 font-semibold leading-none transition-all duration-150 ${
            romajiShown
              ? 'opacity-100 text-[#ff8c90]'
              : 'opacity-25 text-[#6a6567] group-hover:opacity-70'
          }`}
        >
          {romajiShown ? cell.romaji : '·'}
        </span>
      </button>
    );
  };

  const renderTableSection = (title: string, subtitle: string, rows: typeof HIRAGANA_BASIC_ROWS) => {
    return (
      <div className="space-y-2.5 mb-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-1.5">
          <h4 className="text-xs sm:text-sm font-semibold text-[#f0ece9] tracking-wide">{title}</h4>
          <span className="text-[11px] sm:text-xs text-[#a09b9b]">{subtitle}</span>
        </div>

        {/* Cabeçalho das Vogais para matriz 5 colunas */}
        <div className="grid grid-cols-[26px_repeat(5,minmax(0,1fr))] sm:grid-cols-[60px_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2 text-center text-xs font-mono font-medium text-[#7a7477]">
          <div className="text-left text-[10px] sm:text-[11px] uppercase tracking-wider text-[#635e61]">
            <span className="hidden sm:inline">Linha</span>
            <span className="sm:hidden">-</span>
          </div>
          <div>a</div>
          <div>i</div>
          <div>u</div>
          <div>e</div>
          <div>o</div>
        </div>

        {/* Linhas da Tabela */}
        <div className="space-y-1.5 sm:space-y-2">
          {rows.map((row) => (
            <div
              key={row.name}
              className="grid grid-cols-[26px_repeat(5,minmax(0,1fr))] sm:grid-cols-[60px_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2 items-center"
            >
              <div
                className="text-[11px] sm:text-xs font-semibold text-[#8a8487] truncate pr-0.5 text-center sm:text-left"
                title={row.name}
              >
                {row.romajiLabel || row.name}
              </div>
              {row.cells.map((cell, idx) => renderCell(cell, idx))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderYoonSection = () => {
    return (
      <div className="space-y-2.5 mb-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-1.5">
          <h4 className="text-xs sm:text-sm font-semibold text-[#f0ece9] tracking-wide">
            Combinações Contraídas (Yōon)
          </h4>
          <span className="text-[11px] sm:text-xs text-[#a09b9b]">33 combinações com ゃ・ゅ・ょ</span>
        </div>

        {/* Grade 3 colunas por linha (ya, yu, yo) */}
        <div className="grid grid-cols-[26px_repeat(3,minmax(0,1fr))] sm:grid-cols-[60px_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2 text-center text-xs font-mono font-medium text-[#7a7477]">
          <div className="text-left text-[10px] sm:text-[11px] uppercase tracking-wider text-[#635e61]">
            <span className="hidden sm:inline">Base</span>
            <span className="sm:hidden">-</span>
          </div>
          <div>-ya</div>
          <div>-yu</div>
          <div>-yo</div>
        </div>

        <div className="space-y-1.5 sm:space-y-2">
          {HIRAGANA_YOON_ROWS.map((row) => (
            <div
              key={row.name}
              className="grid grid-cols-[26px_repeat(3,minmax(0,1fr))] sm:grid-cols-[60px_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2 items-center"
            >
              <div
                className="text-[11px] sm:text-xs font-semibold text-[#8a8487] truncate pr-0.5 text-center sm:text-left"
                title={row.name}
              >
                {row.name.split(' ')[1] || row.name}
              </div>
              {row.cells.map((cell, idx) => renderCell(cell, idx))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-fade">
      {/* Container Principal */}
      <div
        className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl flex flex-col rounded-none sm:rounded-2xl border-0 sm:border border-white/[0.09] bg-gradient-to-b from-[#161418] via-[#100e12] to-[#0a090b] shadow-[0_25px_70px_rgba(0,0,0,0.85)] text-[#f0edea] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-3.5 sm:p-5 border-b border-white/[0.08] flex flex-col gap-3 bg-white/[0.02]">
          {/* Linha 1: Título e Botão Fechar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#e5484d]/30 to-[#801b20]/40 border border-[#e5484d]/30 flex items-center justify-center text-lg sm:text-xl font-serif-jp text-white shrink-0 shadow-inner">
                五
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-xl font-bold tracking-tight text-white truncate">
                    Silabário Hiragana
                  </h3>
                  <span className="text-[11px] font-serif-jp text-[#e5484d] hidden xs:inline">
                    五十音図
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-[#e5484d]/15 text-[#ff787d] border border-[#e5484d]/30 shrink-0">
                    {basicSeenCount} / 46 básicas vistas
                  </span>
                </div>
              </div>
            </div>

            {/* Botão Fechar no topo direito - sempre visível */}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl border border-white/[0.1] bg-white/[0.05] text-[#cfcbca] hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
              title="Fechar (Esc)"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Linha 2: Controles de Exibição e Romaji */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Seletor: Por Abas vs Visão Completa */}
            <div className="flex items-center rounded-lg bg-black/50 border border-white/[0.08] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDisplayMode('tabs')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all text-xs ${
                  displayMode === 'tabs'
                    ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                    : 'text-[#9c9598] hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Por Abas</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('continuous')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all text-xs ${
                  displayMode === 'continuous'
                    ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                    : 'text-[#9c9598] hover:text-white'
                }`}
              >
                <Rows className="w-3.5 h-3.5" />
                <span>Visão Completa</span>
              </button>
            </div>

            {/* Alternar Todos os Romajis */}
            <button
              type="button"
              onClick={() => setShowAllRomaji(!showAllRomaji)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-all ${
                showAllRomaji
                  ? 'border-[#e5484d]/50 bg-[#e5484d]/20 text-[#ff8c90] font-medium'
                  : 'border-white/[0.08] bg-white/[0.03] text-[#9c9598] hover:text-white hover:bg-white/[0.07]'
              }`}
              title={showAllRomaji ? 'Ocultar todos os romajis' : 'Mostrar todos os romajis'}
            >
              {showAllRomaji ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden xs:inline">{showAllRomaji ? 'Romaji Visível' : 'Romaji Oculto'}</span>
            </button>
          </div>
        </div>

        {/* Abas de Navegação (se modo = tabs) */}
        {displayMode === 'tabs' && (
          <div className="flex border-b border-white/[0.07] px-3 sm:px-6 bg-white/[0.01] gap-1 sm:gap-2 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => setActiveTab('basic')}
              className={`py-2 px-2.5 sm:px-3.5 border-b-2 text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === 'basic'
                  ? 'border-[#e5484d] text-white font-semibold'
                  : 'border-transparent text-[#968f92] hover:text-white'
              }`}
            >
              Básicas (46)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dakuten')}
              className={`py-2 px-2.5 sm:px-3.5 border-b-2 text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === 'dakuten'
                  ? 'border-[#e5484d] text-white font-semibold'
                  : 'border-transparent text-[#968f92] hover:text-white'
              }`}
            >
              Modificadas (25)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('yoon')}
              className={`py-2 px-2.5 sm:px-3.5 border-b-2 text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === 'yoon'
                  ? 'border-[#e5484d] text-white font-semibold'
                  : 'border-transparent text-[#968f92] hover:text-white'
              }`}
            >
              Combinações (33)
            </button>
          </div>
        )}

        {/* Conteúdo com Scroll */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
          {displayMode === 'tabs' ? (
            <>
              {activeTab === 'basic' &&
                renderTableSection(
                  'Sons Básicos (Gojūon)',
                  '46 sílabas essenciais',
                  HIRAGANA_BASIC_ROWS
                )}
              {activeTab === 'dakuten' &&
                renderTableSection(
                  'Sons Modificados (Dakuten & Handakuten)',
                  '25 variações sonoras',
                  HIRAGANA_DAKUTEN_ROWS
                )}
              {activeTab === 'yoon' && renderYoonSection()}
            </>
          ) : (
            <>
              {renderTableSection(
                '1. Sons Básicos (Gojūon)',
                '46 sílabas essenciais',
                HIRAGANA_BASIC_ROWS
              )}
              {renderTableSection(
                '2. Sons Modificados (Dakuten & Handakuten)',
                '25 variações sonoras',
                HIRAGANA_DAKUTEN_ROWS
              )}
              {renderYoonSection()}
            </>
          )}
        </div>

        {/* Rodapé Informativo */}
        <div className="p-3 sm:px-6 border-t border-white/[0.07] bg-white/[0.015] flex flex-wrap items-center justify-between text-[11px] sm:text-xs text-[#8c8689] gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#ff595e] border border-[#ff8589]/50 shadow-[0_0_5px_#ff595e]" />
              <span>Vista</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-white/10 border border-white/20" />
              <span>Ainda não estudada</span>
            </span>
          </div>
          <div className="flex items-center gap-1 text-[#a09a9c]">
            <Volume2 className="w-3.5 h-3.5 text-[#e5484d]" />
            <span>Toque para ouvir</span>
          </div>
        </div>
      </div>
    </div>
  );
}
