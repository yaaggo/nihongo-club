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

  // Toca o áudio sob demanda (nunca autoplay)
  function handlePlayAudio() {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseText(current.japanese_character);
    setTimeout(() => setIsPlayingAudio(false), 600);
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
      // Ignora se estiver digitando em campo de texto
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
          <CheckCircle2 className="w-8 h-8 text-[#E63946]" />
        </div>
        <div className="font-serif text-xs text-[#E63946] uppercase tracking-widest mb-1 font-semibold">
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
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-b from-[#E63946] to-[#C23439] hover:brightness-110 active:scale-95 text-xs font-semibold text-white transition-all shadow-[0_0_16px_rgba(230,57,70,0.4)]"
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
    <div className="w-full max-w-[860px] mx-auto px-4 flex flex-col items-center">
      {/* 2. Section 1: Module Sub-Header (Top Progress & Navigation Row) */}
      <div className="w-full flex items-center justify-between gap-4 sm:gap-6 mb-7">
        {/* Left: Voltar para o módulo */}
        <Link
          href={journeyHref}
          className="inline-flex items-center gap-2 text-sm text-[#9CA3AF] hover:text-white transition-colors shrink-0 group select-none"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Voltar para o módulo</span>
        </Link>

        {/* Center: Horizontal Progress Bar Container */}
        <div className="flex-1 max-w-[520px] h-[7px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#E63946] rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(230,57,70,0.6)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Right: Step Counter Indicator & subtle navigation arrows */}
        <div className="flex items-center gap-1.5 text-sm text-[#9CA3AF] font-medium shrink-0 select-none">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            title="Caractere anterior (Seta esquerda)"
            className="p-1 rounded-md text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[42px] text-center font-mono">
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

      {/* 3. Section 2: Centered Character Header */}
      <div className="flex flex-col items-center justify-center text-center mb-6">
        <span className="text-[#E63946] text-[0.95rem] font-medium tracking-wide mb-1 select-none">
          {categoryName}
        </span>
        <h1 className="text-white text-[2.75rem] font-bold leading-tight select-none tracking-normal font-sans">
          <span className="font-serif-jp">{current.japanese_character}</span> - {current.romaji}
        </h1>
      </div>

      {/* 4. Section 3: Main Content Area (2-Column Asymmetric Grid) */}
      <div className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 items-stretch">
        {/* Left Column: Large Character Showcase Card */}
        <div className="rounded-[16px] border border-white/[0.08] bg-[rgba(18,18,20,0.82)] backdrop-blur-[12px] p-6 flex flex-col items-center justify-center min-h-[310px] relative overflow-hidden shadow-2xl">
          {/* Subtle Dark Red Cherry Blossom (Sakura) Background Watermark */}
          <svg
            className="absolute -top-3 -right-3 w-32 h-32 text-[#E63946] opacity-[0.14] pointer-events-none select-none"
            viewBox="0 0 100 100"
            fill="currentColor"
            aria-hidden
          >
            <path d="M50 15 C55 5, 70 5, 75 15 C85 20, 85 35, 75 40 C70 50, 55 50, 50 40 C40 35, 40 20, 50 15 Z" />
            <path d="M78 45 C82 38, 92 40, 95 46 C98 52, 94 60, 88 62 C82 64, 76 58, 78 45 Z" />
            <path d="M30 35 C32 28, 42 27, 46 32 C50 37, 47 46, 41 47 C35 48, 28 42, 30 35 Z" />
          </svg>
          <svg
            className="absolute -bottom-4 -left-4 w-28 h-28 text-[#E63946] opacity-[0.12] pointer-events-none select-none rotate-180"
            viewBox="0 0 100 100"
            fill="currentColor"
            aria-hidden
          >
            <path d="M50 15 C55 5, 70 5, 75 15 C85 20, 85 35, 75 40 C70 50, 55 50, 50 40 C40 35, 40 20, 50 15 Z" />
          </svg>

          {/* Main Character */}
          <div className="relative z-10 text-[7.5rem] leading-none font-bold text-white select-none font-serif-jp my-auto tracking-normal">
            {current.japanese_character}
          </div>

          {/* Romaji Subtitle */}
          <div className="relative z-10 text-[1.5rem] text-[#9CA3AF] font-normal select-none mt-auto">
            ({current.romaji})
          </div>
        </div>

        {/* Right Column: Vertical Stack of 3 Info Cards */}
        <div className="flex flex-col gap-3.5 flex-1 justify-between">
          {/* Card 1 — Pronunciation Audio */}
          <div
            onClick={handlePlayAudio}
            className="rounded-[16px] border border-white/[0.08] bg-[rgba(18,18,20,0.82)] backdrop-blur-[12px] px-6 py-4 flex items-center gap-4 transition-all hover:border-white/[0.14] cursor-pointer group select-none"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePlayAudio();
              }}
              title="Ouvir pronúncia"
              className={`w-[44px] h-[44px] rounded-full bg-[#E63946] group-hover:bg-[#D9383A] active:scale-95 flex items-center justify-center text-white shrink-0 shadow-[0_0_16px_rgba(230,57,70,0.45)] transition-all cursor-pointer ${
                isPlayingAudio ? 'scale-105 shadow-[0_0_22px_rgba(230,57,70,0.7)]' : ''
              }`}
            >
              <Volume2 className={`w-5 h-5 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
            </button>
            <span className="text-white text-[1.05rem] font-semibold group-hover:text-[#ff8a8e] transition-colors">
              Ouvir pronúncia
            </span>
          </div>

          {/* Card 2 — Meaning (Significado) */}
          <div className="rounded-[16px] border border-white/[0.08] bg-[rgba(18,18,20,0.82)] backdrop-blur-[12px] px-6 py-4 flex flex-col gap-2">
            <div className="flex items-center gap-2.5 text-[#E63946]">
              <BookOpen className="w-5 h-5" />
              <span className="text-white text-[1.05rem] font-bold">Significado</span>
            </div>
            <div className="flex items-center gap-2.5 pl-0.5">
              <svg
                className="w-4 h-4 text-[#E63946] shrink-0 opacity-80"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span className="text-[#D1D5DB] text-[0.95rem]">
                Representa o som &quot;{current.romaji}&quot;.
              </span>
            </div>
          </div>

          {/* Card 3 — Examples (Exemplos) */}
          <div className="rounded-[16px] border border-white/[0.08] bg-[rgba(18,18,20,0.82)] backdrop-blur-[12px] px-6 py-4 flex flex-col flex-1 justify-between">
            <div className="flex items-center gap-2.5 text-[#E63946] mb-2">
              <Lightbulb className="w-5 h-5" />
              <span className="text-white text-[1.05rem] font-bold">Exemplos</span>
            </div>

            <div className="grid grid-cols-2 gap-4 items-center relative py-1">
              {/* Example 1 */}
              <div className="flex flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => playJapaneseText(examples[0].kana)}
                  title={`Ouvir exemplo "${examples[0].kana}"`}
                  className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="text-white text-[1.25rem] font-bold font-serif-jp group-hover/ex:text-[#ff8a8e] transition-colors">
                    {examples[0].kana}
                  </span>
                  <span className="text-[#9CA3AF] text-[0.85rem] mt-0.5 font-mono">
                    ({examples[0].romaji})
                  </span>
                  <span className="text-[#D1D5DB] text-[0.95rem] mt-0.5">
                    {examples[0].meaning}
                  </span>
                </button>
              </div>

              {/* Centered vertical separator line */}
              <div className="absolute left-1/2 top-1 bottom-1 w-[1px] bg-white/10 -translate-x-1/2" />

              {/* Example 2 */}
              <div className="flex flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => playJapaneseText(examples[1].kana)}
                  title={`Ouvir exemplo "${examples[1].kana}"`}
                  className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="text-white text-[1.25rem] font-bold font-serif-jp group-hover/ex:text-[#ff8a8e] transition-colors">
                    {examples[1].kana}
                  </span>
                  <span className="text-[#9CA3AF] text-[0.85rem] mt-0.5 font-mono">
                    ({examples[1].romaji})
                  </span>
                  <span className="text-[#D1D5DB] text-[0.95rem] mt-0.5">
                    {examples[1].meaning}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Section 4: Bottom Mnemonic / Association Input Card */}
      <div className="w-full max-w-[820px] rounded-[16px] border border-white/[0.08] bg-[rgba(18,18,20,0.82)] backdrop-blur-[12px] px-7 py-5 mt-5 shadow-2xl">
        {/* Card Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Pencil className="w-5 h-5 text-[#E63946]" />
            <label
              htmlFor={`mnemonic-${current.id}`}
              className="text-white text-[1.05rem] font-medium cursor-pointer"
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
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E63946]" />
              Salvando...
            </span>
          )}
        </div>

        {/* Input & Action Row */}
        <div className="flex items-center gap-4 mt-3.5">
          {/* Segmented Grid Input Box (Height: 76px with 8 vertical slots) */}
          <div className="relative flex-1 h-[76px] rounded-[10px] border border-white/[0.12] bg-[rgba(10,10,12,0.6)] overflow-hidden focus-within:border-[#E63946]/70 transition-colors">
            {/* 8 equal vertical dashed slots */}
            <div className="absolute inset-0 grid grid-cols-8 pointer-events-none" aria-hidden>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-full ${i < 7 ? 'border-r border-dashed border-white/[0.08]' : ''}`}
                />
              ))}
            </div>

            {/* Input field */}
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
              className="relative z-10 w-full h-full bg-transparent px-5 text-sm sm:text-base text-white placeholder:text-white/20 outline-none tracking-wide"
            />
          </div>

          {/* Submit Button */}
          <button
            type="button"
            onClick={handleSaveMnemonic}
            disabled={saveStatus === 'saving'}
            className="h-[48px] px-6 rounded-[10px] bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 border border-white/10 text-white font-semibold text-sm inline-flex items-center gap-2 transition-all shrink-0 cursor-pointer shadow-sm disabled:opacity-50"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#E63946]" />
            ) : (
              <Send className="w-4 h-4 text-white" />
            )}
            <span>Enviar</span>
          </button>
        </div>

        {/* Suggestion Option */}
        {current.mnemonic && (
          <div className="mt-3 flex items-center justify-between text-xs text-[#9CA3AF]">
            <button
              type="button"
              onClick={() => setShowSuggestion((v) => !v)}
              className="hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#E63946]" />
              <span>{showSuggestion ? 'Ocultar sugestão clássica' : 'Precisa de ideia? Ver sugestão'}</span>
            </button>

            {showSuggestion && (
              <button
                type="button"
                onClick={handleUseSuggestion}
                className="text-[#E63946] hover:text-[#ff8a8e] font-medium transition-colors cursor-pointer"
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
