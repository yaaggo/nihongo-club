'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Gift,
  Play,
  Volume2,
  Search,
} from 'lucide-react';
import {
  HIRAGANA_BASIC_ROWS,
  HIRAGANA_DAKUTEN_ROWS,
  HIRAGANA_YOON_ROWS,
  SyllableCell,
} from '@/lib/content/syllabary';
import { playJapaneseText } from '@/lib/audio/speech';
import { Word, Module } from '@/types';

interface SilabarioGuideViewProps {
  seenKanas: string[];
  learnedWords: Word[];
  stageModules: Module[];
  completedModulesCount: number;
}

export function SilabarioGuideView({
  seenKanas,
  learnedWords,
  stageModules,
  completedModulesCount,
}: SilabarioGuideViewProps) {
  const [activeTab, setActiveTab] = useState<'hiragana' | 'palavras' | 'katakana' | 'visao-geral'>('hiragana');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWordModuleId, setSelectedWordModuleId] = useState<string>('all');
  const [selectedSyllable, setSelectedSyllable] = useState<string | null>(null);

  const seenSet = useMemo(() => new Set(seenKanas), [seenKanas]);

  const basicSeenCount = useMemo(() => {
    return HIRAGANA_BASIC_ROWS.flatMap((r) => r.cells)
      .filter((c): c is SyllableCell => c !== null)
      .filter((c) => seenSet.has(c.kana)).length;
  }, [seenSet]);

  const basicTotal = 46;
  const progressPercent = Math.min(100, Math.round((basicSeenCount / basicTotal) * 100));

  const moduleMap = useMemo(() => {
    const map = new Map<string, string>();
    stageModules.forEach((m) => map.set(m.id, m.title));
    return map;
  }, [stageModules]);

  const filteredWords = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return learnedWords.filter((w) => {
      const matchesModule = selectedWordModuleId === 'all' || w.module_id === selectedWordModuleId;
      if (!matchesModule) return false;
      if (!term) return true;
      return (
        w.kana.toLowerCase().includes(term) ||
        w.romaji.toLowerCase().includes(term) ||
        w.meaning.toLowerCase().includes(term) ||
        (w.aliases && w.aliases.some((a) => a.toLowerCase().includes(term)))
      );
    });
  }, [learnedWords, searchTerm, selectedWordModuleId]);

  const handleSyllableClick = (cell: SyllableCell) => {
    setSelectedSyllable(cell.kana);
    playJapaneseText(cell.kana);
  };

  const renderSyllableCell = (cell: SyllableCell | null, idx: number) => {
    if (!cell) {
      return (
        <div
          key={`empty-${idx}`}
          className="h-[46px] sm:h-[50px] rounded-lg border border-white/[0.02] bg-white/[0.01] opacity-20 flex items-center justify-center text-[#555053] font-mono text-xs select-none"
        >
          -
        </div>
      );
    }

    const isSeen = seenSet.has(cell.kana);
    const isSelected = selectedSyllable === cell.kana;

    return (
      <button
        key={cell.kana}
        type="button"
        onClick={() => handleSyllableClick(cell)}
        className={`group relative h-[46px] sm:h-[50px] rounded-lg px-2 flex items-center justify-center gap-1.5 sm:gap-2 transition-all duration-150 cursor-pointer select-none active:scale-95 ${
          isSelected
            ? 'border-2 border-[#e5484d] bg-gradient-to-r from-[#381419] to-[#200e12] shadow-[0_0_16px_rgba(229,72,77,0.5)] z-10'
            : isSeen
            ? 'border border-[#e5484d]/50 bg-gradient-to-b from-[#241114] to-[#170c0e] shadow-[0_0_10px_rgba(229,72,77,0.2)] hover:border-[#ff6b70] hover:bg-[#2e1317]'
            : 'border border-white/[0.05] bg-[#121114] hover:bg-white/[0.04] hover:border-white/[0.12] opacity-60 hover:opacity-90'
        }`}
        title={`Clique para ouvir "${cell.kana}" (${cell.romaji})`}
      >
        {/* Ponto indicador de visto */}
        {isSeen && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#ff595e] shadow-[0_0_5px_#ff595e]" />
        )}

        {/* Caractere Japonês */}
        <span
          className={`text-lg sm:text-xl font-serif-jp leading-none ${
            isSeen || isSelected ? 'text-white font-medium' : 'text-[#7e787b]'
          }`}
        >
          {cell.kana}
        </span>

        {/* Romaji */}
        <span
          className={`text-[11px] sm:text-xs font-mono font-medium leading-none ${
            isSeen || isSelected ? 'text-[#ff8c90]' : 'text-[#585355]'
          }`}
        >
          {cell.romaji}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* ========================================================
          COLUNA CENTRAL: Cabeçalho do Silabário + Tabela / Palavras
         ======================================================== */}
      <section className="lg:col-start-2 lg:row-start-1 lg:row-span-2 flex flex-col min-w-0 animate-up">
        {/* 1. Hero Header do Silabário (Igual à referência do usuário) */}
        <div className="flex items-center gap-4 sm:gap-5 mb-4 shrink-0">
          {/* Emblema Circular Vermelho com "あ" */}
          <div className="relative w-20 h-20 sm:w-[94px] sm:h-[94px] rounded-full shrink-0 flex items-center justify-center bg-gradient-to-br from-[#d9383a] via-[#851d21] to-[#3a0c0e] border-2 border-[#ff6166]/50 shadow-[0_0_30px_rgba(217,56,58,0.45)] select-none">
            <span className="text-3xl sm:text-4xl font-serif-jp font-bold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
              あ
            </span>
          </div>

          {/* Textos Informativos */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#6b1d21] text-red-200 text-xs font-medium tracking-wide">
                Guia de Estudo
              </span>
            </div>

            <h1 className="text-2xl sm:text-[34px] font-bold text-white tracking-tight leading-tight">
              Silabário
            </h1>

            <p className="text-xs sm:text-sm text-[#cfcbca] mt-0.5 leading-snug">
              Aprenda e memorize as combinações de sílabas e palavras do japonês.
            </p>

            {/* Barra de Progresso do Cabeçalho */}
            <div className="flex items-center gap-3 mt-2 max-w-md">
              <span className="text-xs font-mono text-[#a09a9c] whitespace-nowrap">
                {completedModulesCount} / {stageModules.length} módulos concluídos
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#d9383a] to-[#ff595e] transition-all duration-500 rounded-full"
                  style={{
                    width: `${Math.round((completedModulesCount / Math.max(1, stageModules.length)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2. Submenu / Abas Superiores (Hiragana, Palavras, Katakana, Visão geral) */}
        <div className="flex items-center gap-2 mb-3 overflow-x-auto scrollbar-none pb-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('hiragana')}
            className={`h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap select-none ${
              activeTab === 'hiragana'
                ? 'bg-gradient-to-r from-[#2e1215] to-[#1c0d10] border border-[#e5484d] text-white shadow-[0_0_15px_rgba(229,72,77,0.3)]'
                : 'bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.06] text-[#a09b9b] hover:text-white hover:border-white/[0.15]'
            }`}
          >
            <span className="w-5 h-5 rounded-md bg-[#e5484d]/20 text-[#ff787d] text-xs flex items-center justify-center font-serif-jp">
              あ
            </span>
            <span>Hiragana</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('palavras')}
            className={`h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap select-none ${
              activeTab === 'palavras'
                ? 'bg-gradient-to-r from-[#2e1215] to-[#1c0d10] border border-[#e5484d] text-white shadow-[0_0_15px_rgba(229,72,77,0.3)]'
                : 'bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.06] text-[#a09b9b] hover:text-white hover:border-white/[0.15]'
            }`}
          >
            <span className="w-5 h-5 rounded-md bg-[#e5484d]/20 text-[#ff787d] text-xs flex items-center justify-center font-serif-jp">
              単
            </span>
            <span>Palavras ({learnedWords.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('katakana')}
            className={`h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap select-none ${
              activeTab === 'katakana'
                ? 'bg-gradient-to-r from-[#2e1215] to-[#1c0d10] border border-[#e5484d] text-white shadow-[0_0_15px_rgba(229,72,77,0.3)]'
                : 'bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.06] text-[#a09b9b] hover:text-white hover:border-white/[0.15]'
            }`}
          >
            <span className="w-5 h-5 rounded-md bg-white/10 text-[#c2bcbd] text-xs flex items-center justify-center font-serif-jp">
              ア
            </span>
            <span>Katakana</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#8e898a] font-normal">
              Breve
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('visao-geral')}
            className={`h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap select-none ${
              activeTab === 'visao-geral'
                ? 'bg-gradient-to-r from-[#2e1215] to-[#1c0d10] border border-[#e5484d] text-white shadow-[0_0_15px_rgba(229,72,77,0.3)]'
                : 'bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.06] text-[#a09b9b] hover:text-white hover:border-white/[0.15]'
            }`}
          >
            <span className="w-5 h-5 rounded-md bg-white/10 text-[#c2bcbd] text-xs flex items-center justify-center font-mono">
              ::
            </span>
            <span>Visão geral</span>
          </button>
        </div>

        {/* 3. Card Principal de Conteúdo do Silabário */}
        <div className="flex-1 rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 flex flex-col min-h-0 overflow-hidden">
          {/* TAB 1: HIRAGANA GOJŪON */}
          {activeTab === 'hiragana' && (
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto custom-scrollbar pr-1">
              {/* Cabeçalho Interno da Seção */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.06]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Hiragana
                  </h3>
                  <p className="text-xs text-[#a09a9c] mt-0.5">
                    Aprenda as sílabas básicas e suas variações. Toque em qualquer sílaba para ouvir.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-right">
                  <div className="text-xs font-mono font-semibold text-[#ff787d]">
                    {basicSeenCount} / {basicTotal}
                  </div>
                  <div className="w-20 sm:w-28 h-2 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#d9383a] to-[#ff595e] rounded-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Colunas A, I, U, E, O */}
              <div className="grid grid-cols-[36px_repeat(5,1fr)] sm:grid-cols-[54px_repeat(5,1fr)] gap-2 text-center text-xs font-mono font-bold text-[#8a8487] mb-2 px-1">
                <div className="text-left text-[11px] font-sans uppercase tracking-wider text-[#635e61]">
                  Linha
                </div>
                <div>A</div>
                <div>I</div>
                <div>U</div>
                <div>E</div>
                <div>O</div>
              </div>

              {/* Matriz Canônica das Linhas */}
              <div className="space-y-1.5 sm:space-y-2">
                {HIRAGANA_BASIC_ROWS.map((row) => (
                  <div
                    key={row.name}
                    className="grid grid-cols-[36px_repeat(5,1fr)] sm:grid-cols-[54px_repeat(5,1fr)] gap-2 items-center"
                  >
                    <div
                      className="text-xs sm:text-sm font-semibold text-[#9e989b] text-center sm:text-left truncate"
                      title={row.name}
                    >
                      {row.romajiLabel || row.name}
                    </div>
                    {row.cells.map((cell, idx) => renderSyllableCell(cell, idx))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: PALAVRAS APRENDIDAS */}
          {activeTab === 'palavras' && (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Cabeçalho da Seção */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 mb-3 border-b border-white/[0.06]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Palavras Aprendidas
                  </h3>
                  <p className="text-xs text-[#a09a9c] mt-0.5">
                    Vocabulário oficial acumulado e desbloqueado na sua jornada.
                  </p>
                </div>

                {/* Campo de Busca */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#8a8487] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar palavra ou tradução..."
                    className="w-full h-8.5 pl-8.5 pr-7 rounded-lg border border-white/[0.08] bg-white/[0.03] text-xs text-white placeholder-[#787275] focus:outline-none focus:border-[#e5484d]/60 transition-all"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8a8487] hover:text-white"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Filtro por Módulo */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 mb-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedWordModuleId('all')}
                  className={`px-2.5 py-1 rounded-md transition-all whitespace-nowrap text-xs ${
                    selectedWordModuleId === 'all'
                      ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                      : 'bg-white/[0.03] text-[#9c9598] hover:text-white border border-white/[0.06]'
                  }`}
                >
                  Todas ({learnedWords.length})
                </button>
                {stageModules
                  .filter((m) => learnedWords.some((w) => w.module_id === m.id))
                  .map((m) => {
                    const count = learnedWords.filter((w) => w.module_id === m.id).length;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedWordModuleId(m.id)}
                        className={`px-2.5 py-1 rounded-md transition-all whitespace-nowrap text-xs ${
                          selectedWordModuleId === m.id
                            ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                            : 'bg-white/[0.03] text-[#9c9598] hover:text-white border border-white/[0.06]'
                        }`}
                      >
                        {m.title} ({count})
                      </button>
                    );
                  })}
              </div>

              {/* Grade de Palavras com Scroll */}
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                {learnedWords.length === 0 ? (
                  <div className="py-14 text-center max-w-sm mx-auto">
                    <BookOpen className="w-10 h-10 text-[#e5484d]/40 mx-auto mb-3" />
                    <h4 className="text-sm font-semibold text-white mb-1">
                      Nenhuma palavra aprendida ainda
                    </h4>
                    <p className="text-xs text-[#a39d9f] leading-relaxed">
                      Conclua os passos de palavras nos módulos de Hiragana para preencher seu dicionário pessoal aqui!
                    </p>
                  </div>
                ) : filteredWords.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#8c8689]">
                    Nenhuma palavra encontrada para &quot;{searchTerm}&quot;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {filteredWords.map((word) => (
                      <div
                        key={word.id}
                        onClick={() => playJapaneseText(word.kana)}
                        className="p-3 rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.03] to-white/[0.01] hover:border-[#e5484d]/40 hover:bg-[#201013]/60 transition-all cursor-pointer flex items-center justify-between select-none active:scale-[0.98]"
                        title={`Clique para ouvir "${word.kana}"`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-black/40 border border-white/[0.08] flex items-center justify-center text-lg font-serif-jp text-white shrink-0">
                            {word.kana}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono font-semibold text-[#ff8c90]">
                                {word.romaji}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/[0.05] text-[#9c9598]">
                                {moduleMap.get(word.module_id) || 'Módulo'}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-medium text-[#f0edea] truncate capitalize mt-0.5">
                              {word.meaning}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playJapaneseText(word.kana);
                          }}
                          className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-[#e5484d]/20 hover:border-[#e5484d]/40 flex items-center justify-center text-[#8e888b] hover:text-white transition-all shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: KATAKANA (PREVIEW) */}
          {activeTab === 'katakana' && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center text-2xl font-serif-jp text-white/50 mb-3">
                ア
              </div>
              <h4 className="text-base font-semibold text-white mb-1">
                Silabário Katakana em Breve
              </h4>
              <p className="text-xs text-[#a09b9b] max-w-sm leading-relaxed">
                O silabário Katakana será liberado assim que você concluir a Etapa Fundamental de Hiragana.
              </p>
            </div>
          )}

          {/* TAB 4: VISÃO GERAL (DAKUTEN & YOON) */}
          {activeTab === 'visao-geral' && (
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pr-1">
              {/* Seção Dakuten */}
              <div>
                <div className="border-b border-white/[0.06] pb-2 mb-3">
                  <h4 className="text-sm font-semibold text-white">
                    Modificações Sonoras (Dakuten & Handakuten)
                  </h4>
                  <p className="text-xs text-[#a09b9b]">
                    25 variações com ten-ten (゛) e maru (゜)
                  </p>
                </div>

                <div className="space-y-1.5 sm:space-y-2">
                  {HIRAGANA_DAKUTEN_ROWS.map((row) => (
                    <div
                      key={row.name}
                      className="grid grid-cols-[36px_repeat(5,1fr)] sm:grid-cols-[54px_repeat(5,1fr)] gap-2 items-center"
                    >
                      <div className="text-xs font-semibold text-[#9e989b] text-center sm:text-left">
                        {row.romajiLabel || row.name}
                      </div>
                      {row.cells.map((cell, idx) => renderSyllableCell(cell, idx))}
                    </div>
                  ))}
                </div>
              </div>

              {/* Seção Yōon */}
              <div>
                <div className="border-b border-white/[0.06] pb-2 mb-3">
                  <h4 className="text-sm font-semibold text-white">
                    Combinações Contraídas (Yōon)
                  </h4>
                  <p className="text-xs text-[#a09b9b]">
                    33 combinações com ゃ・ゅ・ょ
                  </p>
                </div>

                <div className="space-y-1.5 sm:space-y-2">
                  {HIRAGANA_YOON_ROWS.map((row) => (
                    <div
                      key={row.name}
                      className="grid grid-cols-[36px_repeat(3,1fr)] sm:grid-cols-[54px_repeat(3,1fr)] gap-2 items-center"
                    >
                      <div className="text-xs font-semibold text-[#9e989b] text-center sm:text-left truncate">
                        {row.name.split(' ')[1] || row.name}
                      </div>
                      {row.cells.map((cell, idx) => renderSyllableCell(cell, idx))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ========================================================
          COLUNA DIREITA: Seu Progresso, Como Funciona e Recompensas
         ======================================================== */}
      <aside className="lg:col-start-3 lg:row-start-1 lg:row-span-2 w-full space-y-4 shrink-0 animate-up">
        {/* Bloco 1: Seu Progresso com Donut Chart */}
        <div className="rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5">
          <h3 className="text-[16px] font-semibold text-white tracking-tight">
            Seu Progresso
          </h3>

          <div className="flex items-center gap-4 my-3.5">
            {/* Gráfico Donut em SVG */}
            <div className="relative w-[86px] h-[86px] shrink-0">
              <svg width="86" height="86" viewBox="0 0 100 100" fill="none">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="#262224"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="#d64045"
                  strokeWidth="8.5"
                  strokeDasharray="251.2"
                  strokeDashoffset={251.2 - (251.2 * progressPercent) / 100}
                  strokeLinecap="round"
                  transform="rotate(-90 50 50)"
                  className="transition-all duration-700 ease-out"
                  style={{ filter: 'drop-shadow(0 0 6px rgba(229,72,77,.8))' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-white tracking-tight">
                  {progressPercent}%
                </span>
              </div>
            </div>

            {/* Legenda de Status */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-[#d0cbc9]">
                  <span className="w-2 h-2 rounded-full bg-[#ff595e]" />
                  <span>Vistas</span>
                </span>
                <span className="font-mono font-semibold text-white">{basicSeenCount}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-[#d0cbc9]">
                  <span className="w-2 h-2 rounded-full bg-[#8c52ff]" />
                  <span>Palavras</span>
                </span>
                <span className="font-mono font-semibold text-white">{learnedWords.length}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-[#8e898a]">
                  <span className="w-2 h-2 rounded-full bg-white/20" />
                  <span>Futuras</span>
                </span>
                <span className="font-mono text-[#8e898a]">{basicTotal - basicSeenCount}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bloco 2: Como Funciona? */}
        <div className="rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#e5484d]/15 border border-[#e5484d]/30 flex items-center justify-center text-[#ff787d] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white">Como funciona?</h4>
              <p className="text-xs text-[#a09b9b] mt-1 leading-relaxed">
                O silabário é a base da leitura e escrita. Complete cada módulo para desbloquear novas combinações e avançar na jornada.
              </p>
            </div>
          </div>
        </div>

        {/* Bloco 3: Recompensas */}
        <div className="rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#e5484d]/15 border border-[#e5484d]/30 flex items-center justify-center text-[#ff787d] shrink-0">
              <Gift className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-white">Recompensas</h4>
              <p className="text-[11px] text-[#8e898a] mt-0.5 mb-2">
                Ao completar o silabário, você desbloqueia:
              </p>
              <ul className="space-y-1.5 text-xs text-[#cfcbca]">
                <li className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[#30d158]">✓</span>
                  <span>Leitura de palavras simples</span>
                </li>
                <li className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[#30d158]">✓</span>
                  <span>Acesso ao vocabulário básico</span>
                </li>
                <li className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[#30d158]">✓</span>
                  <span>+15 RP e um emblema exclusivo</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bloco 4: Botão CTA "Continuar" para a Jornada */}
        <Link
          href="/stage/hiragana"
          className="w-full h-[50px] rounded-xl bg-gradient-to-r from-[#e0484d] to-[#c23439] hover:from-[#eb555a] hover:to-[#d43d42] flex items-center justify-center gap-2 text-sm font-bold text-white shadow-[0_8px_24px_rgba(224,72,77,0.4)] hover:shadow-[0_10px_30px_rgba(224,72,77,0.55)] hover:scale-[1.01] active:scale-[0.98] transition-all duration-200 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>Continuar</span>
        </Link>
      </aside>
    </>
  );
}
