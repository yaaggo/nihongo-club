'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Volume2,
  BookOpen,
  Lightbulb,
  Pencil,
  Send,
  Check,
  CheckCircle2,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { getCharacterExamples } from '@/lib/content/examples';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
  moduleId: string;
  initialMnemonics?: Record<string, string>;
}

export function LearnFlashcards({
  characters,
  moduleTitle,
  stageSlug,
  moduleId,
  initialMnemonics = {},
}: LearnFlashcardsProps) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const reported = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Mnemônicas personalizadas do usuário
  const [mnemonics, setMnemonics] = useState<Record<string, string>>(initialMnemonics);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [showSuggestion, setShowSuggestion] = useState(false);

  const current = characters[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / characters.length) * 100);
  const examples = current ? getCharacterExamples(current) : [];
  const currentCustomMnemonic = current ? mnemonics[current.id] ?? '' : '';

  // Toca o áudio sob demanda (estritamente sem autoplay)
  function handlePlayAudio() {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseText(current.japanese_character);
    setTimeout(() => setIsPlayingAudio(false), 900);
  }

  // Reseta estados ao mudar de caractere
  useEffect(() => {
    setShowSuggestion(false);
    setSaveStatus('idle');
  }, [currentIndex, current?.id]);

  const handleNext = useCallback(() => {
    if (currentIndex < characters.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCompleted(true);
      if (!reported.current) {
        reported.current = true;
        fetch(`/api/modules/${moduleId}/steps/learn/complete`, { method: 'POST' }).catch(() => {});
      }
    }
  }, [currentIndex, characters.length, moduleId]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  // Suporte a navegação por teclado (Seta esquerda / Seta direita)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev]);

  function handleReset() {
    setCurrentIndex(0);
    setCompleted(false);
  }

  async function persistMnemonic(charId: string, text: string) {
    setSaveStatus('saving');
    try {
      const res = await fetch(`/api/characters/${charId}/mnemonic`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mnemonic: text }),
      });
      if (res.ok) {
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2500);
      } else {
        setSaveStatus('idle');
      }
    } catch {
      setSaveStatus('idle');
    }
  }

  function handleMnemonicChange(text: string) {
    if (!current) return;
    setMnemonics((prev) => ({ ...prev, [current.id]: text }));
  }

  function handleSaveMnemonic() {
    if (!current) return;
    persistMnemonic(current.id, currentCustomMnemonic);
  }

  function handleUseSuggestion() {
    if (!current?.mnemonic) return;
    handleMnemonicChange(current.mnemonic);
    persistMnemonic(current.id, current.mnemonic);
    setShowSuggestion(false);
  }

  if (completed) {
    return (
      <div className="max-w-md mx-auto text-center py-12 px-4 animate-fade">
        <div className="w-16 h-16 rounded-2xl bg-[rgba(18,18,20,0.85)] border border-white/10 text-[#6F9B80] flex items-center justify-center mx-auto mb-6 shadow-2xl backdrop-blur-md">
          <CheckCircle2 className="w-8 h-8 text-[#EF4444]" />
        </div>
        <div className="font-serif text-xs text-[#EF4444] uppercase tracking-widest mb-1 font-semibold">
          完了 • CONCLUÍDO
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">
          Estudo Concluído
        </h2>
        <p className="text-sm text-[#9CA3AF] mb-8 leading-relaxed">
          Você passou pelos caracteres de {moduleTitle}. Suas associações mentais foram salvas e ajudarão na sua retenção!
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#9CA3AF]" />
            Rever Caracteres
          </button>
          <Link
            href={journeyHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-b from-[#EF4444] to-[#C23439] hover:brightness-110 active:scale-95 text-xs font-semibold text-white transition-all shadow-[0_0_16px_rgba(239,68,68,0.4)]"
          >
            Voltar à jornada
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const categoryName = stageSlug.toLowerCase() === 'katakana' ? 'Katakana' : 'Hiragana';

  return (
    <div className="w-full max-w-[940px] mx-auto px-4 flex flex-col items-center">
      {/* 1. Section 1: Module Sub-Header (Top Progress & Navigation Row) */}
      <div className="w-full flex items-center justify-between gap-6 mb-4">
        {/* Left: Voltar para o módulo */}
        <Link
          href={journeyHref}
          className="inline-flex items-center gap-2 text-[14px] text-[#9CA3AF] hover:text-white transition-colors shrink-0 group select-none"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Voltar para o módulo</span>
        </Link>

        {/* Center: Horizontal Progress Bar */}
        <div className="flex-1 max-w-[520px] h-[7px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#EF4444] rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(239,68,68,0.5)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Right: Step Counter Indicator & subtle navigation arrows */}
        <div className="flex items-center gap-1.5 text-[14px] text-[#9CA3AF] font-medium shrink-0 select-none">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            title="Caractere anterior (Seta esquerda)"
            className="p-1 rounded-md text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[44px] text-center font-mono">
            {currentIndex + 1} / {characters.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            title={currentIndex === characters.length - 1 ? 'Concluir estudo' : 'Próximo caractere (Seta direita)'}
            className="p-1 rounded-md text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Section 2: Centered Character Header */}
      <div className="flex flex-col items-center justify-center text-center mb-5">
        <span className="text-[#EF4444] text-[16px] font-medium tracking-wide mb-1 select-none">
          {categoryName}
        </span>
        <h1 className="text-white text-[48px] font-bold leading-tight select-none tracking-normal font-sans">
          <span className="font-sans-jp">{current.japanese_character}</span> - {current.romaji}
        </h1>
      </div>

      {/* 3. Section 3: Main Content Area (2-Column Asymmetric Grid, squarer left showcase card with smoked glass) */}
      <div className="w-full grid grid-cols-1 md:grid-cols-[380px_1fr] gap-6 items-stretch">
        {/* Left Column: Large Character Showcase Card (Smoked Frosted Glass, Higher Translucency & Monumental Character) */}
        <div className="w-full md:w-[380px] h-[380px] rounded-[22px] bg-[rgba(18,18,24,0.22)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.1] p-5 flex flex-col items-center justify-between relative shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.16)] overflow-hidden">
          {/* Subtle realistic falling sakura petals inside card */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden>
            {/* Petal 1 - Top right */}
            <svg
              className="absolute top-4 right-5 w-8 h-8 text-[#EF4444] opacity-30 rotate-45 transform"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
            </svg>
            {/* Petal 2 - Top right smaller */}
            <svg
              className="absolute top-11 right-14 w-5 h-5 text-[#EF4444] opacity-25 -rotate-12 transform"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
            </svg>
            {/* Petal 3 - Bottom left */}
            <svg
              className="absolute bottom-5 left-5 w-7 h-7 text-[#EF4444] opacity-25 rotate-135 transform"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
            </svg>
          </div>

          {/* Spacer top */}
          <div className="h-1" />

          {/* Main Japanese Character (Monumental 230px/240px preenchendo o card com destaque total) */}
          <div className="relative z-10 text-[230px] sm:text-[240px] leading-none font-bold text-white select-none font-sans-jp my-auto tracking-normal drop-shadow-[0_8px_32px_rgba(0,0,0,0.7)]">
            {current.japanese_character}
          </div>

          {/* Romanização Subtitle */}
          <div className="relative z-10 text-[28px] font-semibold text-[#9CA3AF] select-none mb-1 tracking-wide">
            ({current.romaji})
          </div>
        </div>

        {/* Right Column: Vertical Stack of 3 Info Cards (Smoked Glassmorphism translúcido) */}
        <div className="flex flex-col gap-4 flex-1 justify-between">
          {/* Card 1 — Botão de áudio com animação de ondas sonoras */}
          <div
            onClick={handlePlayAudio}
            className="h-[80px] rounded-[16px] bg-[rgba(18,18,24,0.25)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.08] px-6 flex items-center gap-4 transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer select-none group"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePlayAudio();
              }}
              title="Ouvir pronúncia"
              className={`w-[44px] h-[44px] rounded-full bg-[#EF4444] group-hover:bg-[#DC2626] active:scale-95 flex items-center justify-center text-white shrink-0 shadow-[0_0_14px_rgba(239,68,68,0.4)] transition-all cursor-pointer ${
                isPlayingAudio ? 'scale-105 shadow-[0_0_20px_rgba(239,68,68,0.7)]' : ''
              }`}
            >
              <Volume2 className={`w-5 h-5 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
            </button>

            <span className="text-white text-[16px] font-semibold group-hover:text-[#ff8a8e] transition-colors font-sans">
              Ouvir pronúncia
            </span>

            {/* Animação de ondas sonoras */}
            <div className="ml-auto flex items-center gap-[3px] h-6 px-1" aria-hidden>
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.6s_ease-in-out_infinite] h-5'
                    : 'h-2 opacity-50'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.8s_ease-in-out_infinite_0.1s] h-6'
                    : 'h-4 opacity-75'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.5s_ease-in-out_infinite_0.2s] h-3'
                    : 'h-2 opacity-40'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.9s_ease-in-out_infinite_0.15s] h-6'
                    : 'h-5 opacity-90'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.7s_ease-in-out_infinite_0.25s] h-4'
                    : 'h-3 opacity-60'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.6s_ease-in-out_infinite_0.05s] h-5'
                    : 'h-4 opacity-80'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio
                    ? 'animate-[soundwave_0.5s_ease-in-out_infinite_0.3s] h-2'
                    : 'h-2 opacity-35'
                }`}
              />
            </div>
          </div>

          {/* Card 2 — Seção de significado (com folhinha de cerejeira em queda) */}
          <div className="h-[100px] rounded-[16px] bg-[rgba(18,18,24,0.25)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.08] px-6 py-4 flex flex-col justify-center gap-2.5 transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex items-center gap-2 text-[#EF4444]">
              <BookOpen className="w-5 h-5" />
              <span className="text-white text-[16px] font-semibold font-sans">Significado</span>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Folhinha de cerejeira que está caindo */}
              <svg
                className="w-4 h-4 text-[#EF4444] shrink-0 rotate-45"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden
              >
                <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
              </svg>
              <span className="text-[#D1D5DB] text-[14px] font-normal font-sans">
                Representa o som &quot;{current.romaji}&quot;.
              </span>
            </div>
          </div>

          {/* Card 3 — Exemplos (Kanji 18px 600 Noto Sans JP, Romaji 14px 400, Tradução 14px 400 Inter) */}
          <div className="flex-1 min-h-[168px] rounded-[16px] bg-[rgba(18,18,24,0.25)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.08] px-6 py-4 flex flex-col justify-between transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex items-center gap-2 text-[#EF4444] mb-1">
              <Lightbulb className="w-5 h-5" />
              <span className="text-white text-[16px] font-semibold font-sans">Exemplos</span>
            </div>

            <div className="grid grid-cols-2 gap-4 items-center relative py-1">
              {/* Exemplo 1 */}
              <div className="flex flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => playJapaneseText(examples[0].kana)}
                  title={`Ouvir exemplo "${examples[0].kana}"`}
                  className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="text-white text-[18px] font-semibold font-sans-jp group-hover/ex:text-[#ff8a8e] transition-colors leading-snug">
                    {examples[0].kana}
                  </span>
                  <span className="text-[#9CA3AF] text-[14px] font-normal font-sans mt-0.5">
                    ({examples[0].romaji})
                  </span>
                  <span className="text-[#D1D5DB] text-[14px] font-normal font-sans mt-0.5">
                    {examples[0].meaning}
                  </span>
                </button>
              </div>

              {/* Divisor vertical sutil */}
              <div className="absolute left-1/2 top-1 bottom-1 w-[1px] bg-white/10 -translate-x-1/2" />

              {/* Exemplo 2 */}
              <div className="flex flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => playJapaneseText(examples[1].kana)}
                  title={`Ouvir exemplo "${examples[1].kana}"`}
                  className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="text-white text-[18px] font-semibold font-sans-jp group-hover/ex:text-[#ff8a8e] transition-colors leading-snug">
                    {examples[1].kana}
                  </span>
                  <span className="text-[#9CA3AF] text-[14px] font-normal font-sans mt-0.5">
                    ({examples[1].romaji})
                  </span>
                  <span className="text-[#D1D5DB] text-[14px] font-normal font-sans mt-0.5">
                    {examples[1].meaning}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Section 4: Área de escrita (Smoked Glassmorphism translúcido) */}
      <div className="w-full max-w-[940px] rounded-[16px] bg-[rgba(18,18,24,0.25)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.08] p-6 mt-5 shadow-[0_20px_50px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.08)]">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pencil className="w-[18px] h-[18px] text-[#EF4444]" />
            <label
              htmlFor={`mnemonic-${current.id}`}
              className="text-white text-[16px] font-medium font-sans cursor-pointer"
            >
              Como você acha que se parece?
            </label>
          </div>

          {saveStatus === 'saved' && (
            <span className="text-xs text-[#6F9B80] font-medium flex items-center gap-1.5 animate-fade">
              <Check className="w-3.5 h-3.5" />
              Salvo na sua conta
            </span>
          )}
          {saveStatus === 'saving' && (
            <span className="text-xs text-[#9CA3AF] flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EF4444]" />
              Salvando...
            </span>
          )}
        </div>

        {/* Linha de entrada e ação */}
        <div className="flex items-center gap-4 mt-3.5">
          {/* Campo de 64px de altura com fundo #1F1F1F, borda de 1px #374151 e raio 12px com linhas tracejadas */}
          <div className="relative flex-1 h-[64px] rounded-[12px] bg-[#1F1F1F] border border-[#374151] overflow-hidden focus-within:border-[#EF4444]/70 transition-colors">
            {/* 8 linhas verticais tracejadas orientadoras */}
            <div className="absolute inset-0 grid grid-cols-8 pointer-events-none" aria-hidden>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-full ${i < 7 ? 'border-r border-dashed border-[#374151]' : ''}`}
                />
              ))}
            </div>

            {/* Input real com acessibilidade preservada */}
            <input
              type="text"
              id={`mnemonic-${current.id}`}
              aria-label="Com o que se parece para você?"
              value={currentCustomMnemonic}
              onChange={(e) => handleMnemonicChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveMnemonic();
                }
              }}
              placeholder={current.mnemonic ? `Ex: ${current.mnemonic}` : 'Descreva com suas palavras o que esse caractere parece para você...'}
              className="relative z-10 w-full h-full bg-transparent px-5 text-[14px] text-white placeholder:text-[#6B7280] outline-none font-sans"
            />
          </div>

          {/* Botão Enviar com ícone paper-plane 18px e fundo cinza #374151 */}
          <button
            type="button"
            onClick={handleSaveMnemonic}
            disabled={saveStatus === 'saving'}
            className="h-[48px] px-6 rounded-[12px] bg-[#374151] hover:bg-[#4B5563] active:scale-95 text-white font-semibold text-[14px] inline-flex items-center gap-2 transition-all shrink-0 cursor-pointer shadow-sm disabled:opacity-50 font-sans"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin text-white" />
            ) : (
              <Send className="w-[18px] h-[18px] text-white" />
            )}
            <span>Enviar</span>
          </button>
        </div>

        {/* Sugestão clássica opcional */}
        {current.mnemonic && (
          <div className="mt-3 flex items-center justify-between text-xs text-[#9CA3AF]">
            <button
              type="button"
              onClick={() => setShowSuggestion((v) => !v)}
              className="hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>{showSuggestion ? 'Ocultar sugestão clássica' : 'Precisa de ideia? Ver sugestão'}</span>
            </button>

            {showSuggestion && (
              <button
                type="button"
                onClick={handleUseSuggestion}
                className="text-[#EF4444] hover:text-[#ff8a8e] font-medium transition-colors cursor-pointer"
              >
                Usar sugestão
              </button>
            )}
          </div>
        )}

        {showSuggestion && current.mnemonic && (
          <div className="mt-2.5 p-3 rounded-lg bg-black/40 border border-white/[0.06] text-xs text-[#D1D5DB] italic">
            &ldquo;{current.mnemonic}&rdquo;
          </div>
        )}
      </div>
    </div>
  );
}
