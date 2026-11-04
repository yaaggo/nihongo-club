'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Volume2, Search, BookOpen, Sparkles } from 'lucide-react';
import { Word, Module } from '@/types';
import { playJapaneseText } from '@/lib/audio/speech';

interface WordsModalProps {
  isOpen: boolean;
  onClose: () => void;
  learnedWords: Word[];
  modules: Module[];
}

export function WordsModal({ isOpen, onClose, learnedWords, modules }: WordsModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModuleId, setSelectedModuleId] = useState<string>('all');

  // Fecha no ESC
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const moduleMap = useMemo(() => {
    const map = new Map<string, string>();
    modules.forEach((m) => map.set(m.id, m.title));
    return map;
  }, [modules]);

  // Módulos que contêm palavras aprendidas para o filtro
  const availableFilterModules = useMemo(() => {
    const seenModuleIds = new Set(learnedWords.map((w) => w.module_id));
    return modules.filter((m) => seenModuleIds.has(m.id));
  }, [learnedWords, modules]);

  // Filtro e busca
  const filteredWords = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return learnedWords.filter((w) => {
      const matchesModule = selectedModuleId === 'all' || w.module_id === selectedModuleId;
      if (!matchesModule) return false;
      if (!term) return true;

      const matchesKana = w.kana.toLowerCase().includes(term);
      const matchesRomaji = w.romaji.toLowerCase().includes(term);
      const matchesMeaning = w.meaning.toLowerCase().includes(term);
      const matchesAliases = w.aliases?.some((a) => a.toLowerCase().includes(term));

      return matchesKana || matchesRomaji || matchesMeaning || matchesAliases;
    });
  }, [learnedWords, searchTerm, selectedModuleId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-fade">
      {/* Container Principal */}
      <div
        className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl flex flex-col rounded-none sm:rounded-2xl border-0 sm:border border-white/[0.09] bg-gradient-to-b from-[#161418] via-[#100e12] to-[#0a090b] shadow-[0_25px_70px_rgba(0,0,0,0.85)] text-[#f0edea] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-3.5 sm:p-5 border-b border-white/[0.08] flex flex-col gap-3 bg-white/[0.02]">
          {/* Linha 1: Título e Botão Fechar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#e5484d]/30 to-[#801b20]/40 border border-[#e5484d]/30 flex items-center justify-center text-lg sm:text-xl font-serif-jp text-white shrink-0 shadow-inner">
                語
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-xl font-bold tracking-tight text-white truncate">
                    Palavras Aprendidas
                  </h3>
                  <span className="text-[11px] font-serif-jp text-[#e5484d] hidden xs:inline">
                    習得単語
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-[#e5484d]/15 text-[#ff787d] border border-[#e5484d]/30 shrink-0">
                    {learnedWords.length} palavras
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

          {/* Linha 2: Busca e Filtros */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            {/* Campo de Busca */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#8a8487] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por kana, romaji ou tradução..."
                className="w-full h-8.5 sm:h-9 pl-8.5 pr-8 rounded-lg border border-white/[0.08] bg-white/[0.03] text-xs text-white placeholder-[#787275] focus:outline-none focus:border-[#e5484d]/60 focus:bg-white/[0.06] transition-all"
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

            {/* Filtro por Módulo */}
            {availableFilterModules.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] text-xs py-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedModuleId('all')}
                  className={`px-2.5 py-1 rounded-md transition-all whitespace-nowrap text-xs ${
                    selectedModuleId === 'all'
                      ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                      : 'bg-white/[0.03] text-[#9c9598] hover:text-white border border-white/[0.06]'
                  }`}
                >
                  Todos ({learnedWords.length})
                </button>
                {availableFilterModules.map((m) => {
                  const count = learnedWords.filter((w) => w.module_id === m.id).length;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedModuleId(m.id)}
                      className={`px-2.5 py-1 rounded-md transition-all whitespace-nowrap text-xs ${
                        selectedModuleId === m.id
                          ? 'bg-[#e5484d] text-white font-medium shadow-sm'
                          : 'bg-white/[0.03] text-[#9c9598] hover:text-white border border-white/[0.06]'
                      }`}
                    >
                      {m.title} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Lista de Palavras com Scroll */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
          {learnedWords.length === 0 ? (
            <div className="py-16 text-center max-w-md mx-auto px-4">
              <div className="w-14 h-14 rounded-2xl bg-[#e5484d]/10 border border-[#e5484d]/25 flex items-center justify-center mx-auto mb-4 text-[#ff787d]">
                <BookOpen className="w-7 h-7 stroke-[1.5]" />
              </div>
              <h4 className="text-base font-semibold text-white mb-1.5">
                Nenhuma palavra aprendida ainda
              </h4>
              <p className="text-xs text-[#a39d9f] leading-relaxed">
                Avance na jornada e complete a etapa de Palavras dos módulos de Hiragana para desbloquear automaticamente os vocabulários correspondentes aqui!
              </p>
            </div>
          ) : filteredWords.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm text-[#8c8689]">
                Nenhuma palavra encontrada para &quot;{searchTerm}&quot;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
              {filteredWords.map((word) => (
                <div
                  key={word.id}
                  onClick={() => playJapaneseText(word.kana)}
                  className="group relative p-3 sm:p-3.5 rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.03] to-white/[0.01] hover:border-[#e5484d]/40 hover:bg-[#201013]/60 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-[0_4px_20px_rgba(229,72,77,0.18)] hover:-translate-y-0.5 flex items-center justify-between select-none active:scale-[0.98]"
                  title={`Clique para ouvir "${word.kana}"`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-black/40 border border-white/[0.08] group-hover:border-[#e5484d]/30 flex items-center justify-center text-lg sm:text-xl font-serif-jp text-white group-hover:text-[#ff9498] transition-colors shrink-0 shadow-inner">
                      {word.kana}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-mono font-semibold text-[#ff8c90]">
                          {word.romaji}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/[0.05] text-[#9c9598] font-normal truncate max-w-[120px]">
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
                    className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.02] group-hover:bg-[#e5484d]/20 group-hover:border-[#e5484d]/40 flex items-center justify-center text-[#8e888b] group-hover:text-white transition-all shrink-0 cursor-pointer"
                    title="Ouvir pronúncia"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="p-3 sm:px-6 border-t border-white/[0.07] bg-white/[0.015] flex items-center justify-between text-xs text-[#8c8689]">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#e5484d]" />
            <span>Exibindo {filteredWords.length} de {learnedWords.length} palavras</span>
          </span>
          <span className="text-[#a09a9c] hidden xs:inline">Toque para ouvir</span>
        </div>
      </div>
    </div>
  );
}
