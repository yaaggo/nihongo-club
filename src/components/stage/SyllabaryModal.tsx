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
    // Revela/oculta o romaji individual
    toggleKanaReveal(cell.kana);
    // Reproduz o som autêntico da sílaba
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
          className="h-16 sm:h-[72px] rounded-xl border border-white/[0.02] bg-white/[0.01] opacity-20 pointer-events-none"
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
        className={`group relative h-16 sm:h-[72px] rounded-xl p-1.5 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer text-center select-none active:scale-95 ${
          isSeen
            ? 'border border-[#e5484d]/40 bg-gradient-to-b from-[#2e1215]/80 via-[#1f1013]/90 to-[#140a0c] shadow-[0_4px_16px_rgba(229,72,77,0.18)] hover:border-[#ff595e] hover:shadow-[0_6px_22px_rgba(229,72,77,0.35)] hover:-translate-y-0.5'
            : 'border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.15] opacity-55 hover:opacity-90'
        }`}
      >
        {/* Indicador de Visto */}
        {isSeen && (
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#ff595e] shadow-[0_0_6px_#ff595e]" />
        )}

        {/* Caractere Japonês */}
        <span
          className={`text-xl sm:text-2xl font-serif-jp tracking-normal leading-none ${
            isSeen ? 'text-white font-medium drop-shadow-[0_2px_8px_rgba(255,255,255,0.25)]' : 'text-[#8a8587]'
          }`}
        >
          {cell.kana}
        </span>

        {/* Romaji (revelável por clique ou toggle geral) */}
        <span
          className={`text-[11px] sm:text-xs font-mono mt-1 font-semibold transition-all duration-150 ${
            romajiShown
              ? 'opacity-100 text-[#ff8c90]'
              : 'opacity-30 text-[#6a6567] group-hover:opacity-70'
          }`}
        >
          {romajiShown ? cell.romaji : '•'}
        </span>
      </button>
    );
  };

  const renderTableSection = (title: string, subtitle: string, rows: typeof HIRAGANA_BASIC_ROWS) => {
    return (
      <div className="space-y-3 mb-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-2">
          <h4 className="text-sm font-semibold text-[#f0ece9] tracking-wide">{title}</h4>
          <span className="text-xs text-[#a09b9b]">{subtitle}</span>
        </div>

        {/* Cabeçalho das Vogais para matriz 5xX */}
        <div className="grid grid-cols-[60px_repeat(5,1fr)] sm:grid-cols-[72px_repeat(5,1fr)] gap-2 text-center text-xs font-mono font-medium text-[#7a7477]">
          <div className="text-left text-[11px] uppercase tracking-wider text-[#635e61]">Linha</div>
          <div>a</div>
          <div>i</div>
          <div>u</div>
          <div>e</div>
          <div>o</div>
        </div>

        {/* Linhas da Tabela */}
        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.name}
              className="grid grid-cols-[60px_repeat(5,1fr)] sm:grid-cols-[72px_repeat(5,1fr)] gap-2 items-center"
            >
              <div className="text-xs font-medium text-[#999295] truncate pr-1" title={row.name}>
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
      <div className="space-y-3 mb-6">
        <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-2">
          <h4 className="text-sm font-semibold text-[#f0ece9] tracking-wide">
            Combinações Contraídas (Yōon)
          </h4>
          <span className="text-xs text-[#a09b9b]">33 combinações com ゃ・ゅ・ょ</span>
        </div>

        {/* Grade 3 colunas por linha (ya, yu, yo) */}
        <div className="grid grid-cols-[60px_repeat(3,1fr)] sm:grid-cols-[72px_repeat(3,1fr)] gap-2 text-center text-xs font-mono font-medium text-[#7a7477]">
          <div className="text-left text-[11px] uppercase tracking-wider text-[#635e61]">Base</div>
          <div>-ya</div>
          <div>-yu</div>
          <div>-yo</div>
        </div>

        <div className="space-y-2">
          {HIRAGANA_YOON_ROWS.map((row) => (
            <div
              key={row.name}
              className="grid grid-cols-[60px_repeat(3,1fr)] sm:grid-cols-[72px_repeat(3,1fr)] gap-2 items-center"
            >
              <div className="text-xs font-medium text-[#999295] truncate pr-1" title={row.name}>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fade">
      {/* Container Principal */}
      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#161418] via-[#100e12] to-[#0a090b] shadow-[0_25px_70px_rgba(0,0,0,0.85)] text-[#f0edea] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e5484d]/30 to-[#801b20]/40 border border-[#e5484d]/30 flex items-center justify-center text-xl font-serif-jp text-white shadow-inner">
              五
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                  五十音図・Silabário Hiragana
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e5484d]/15 text-[#ff787d] border border-[#e5484d]/30">
                  {basicSeenCount} / 46 básicas vistas
                </span>
              </div>
              <p className="text-xs text-[#a09a9c] mt-0.5">
                Toque em uma sílaba para ouvir a pronúncia e revelar o Romaji. As iluminadas já foram vistas no seu aprendizado.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* Seletor de Modo: Abas vs Visão Contínua */}
            <div className="flex items-center rounded-lg bg-black/40 border border-white/[0.08] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDisplayMode('tabs')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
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
              className={`p-2 rounded-lg border transition-all ${
                showAllRomaji
                  ? 'border-[#e5484d]/40 bg-[#e5484d]/20 text-[#ff8c90]'
                  : 'border-white/[0.08] bg-white/[0.03] text-[#9c9598] hover:text-white hover:bg-white/[0.07]'
              }`}
              title={showAllRomaji ? 'Ocultar todos os romajis' : 'Mostrar todos os romajis'}
            >
              {showAllRomaji ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>

            {/* Botão Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#a09b9b] hover:text-white hover:bg-white/[0.07] transition-all cursor-pointer"
              title="Fechar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Abas de Navegação (se modo = tabs) */}
        {displayMode === 'tabs' && (
          <div className="flex border-b border-white/[0.07] px-4 sm:px-6 bg-white/[0.01] gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('basic')}
              className={`py-2.5 px-3 border-b-2 text-xs sm:text-sm font-medium transition-all ${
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
              className={`py-2.5 px-3 border-b-2 text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'dakuten'
                  ? 'border-[#e5484d] text-white font-semibold'
                  : 'border-transparent text-[#968f92] hover:text-white'
              }`}
            >
              Modificadas (Dakuten 25)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('yoon')}
              className={`py-2.5 px-3 border-b-2 text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'yoon'
                  ? 'border-[#e5484d] text-white font-semibold'
                  : 'border-transparent text-[#968f92] hover:text-white'
              }`}
            >
              Combinações (Yōon 33)
            </button>
          </div>
        )}

        {/* Conteúdo com Scroll */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
          {displayMode === 'tabs' ? (
            <>
              {activeTab === 'basic' &&
                renderTableSection(
                  'Sons Básicos (Gojūon)',
                  '46 sílabas essenciais do idioma japonês',
                  HIRAGANA_BASIC_ROWS
                )}
              {activeTab === 'dakuten' &&
                renderTableSection(
                  'Sons Modificados (Dakuten & Handakuten)',
                  '25 variações com ten-ten (゛) e maru (゜)',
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
        <div className="p-3 sm:px-6 border-t border-white/[0.07] bg-white/[0.015] flex flex-wrap items-center justify-between text-xs text-[#8c8689] gap-2">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff595e] border border-[#ff8589]/50 shadow-[0_0_6px_#ff595e]" />
              <span>Sílaba vista</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-white/10 border border-white/20" />
              <span>Ainda não estudada</span>
            </span>
          </div>
          <div className="flex items-center gap-1 text-[#a09a9c]">
            <Volume2 className="w-3.5 h-3.5 text-[#e5484d]" />
            <span>Áudio nativo japonês integrado</span>
          </div>
        </div>
      </div>
    </div>
  );
}
