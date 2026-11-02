'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import {
  ArrowLeft,
  ArrowRight,
  Volume2,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Check,
  Loader2,
  Lightbulb,
} from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';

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

  // Toca o áudio do caractere atual
  function handlePlayAudio() {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseText(current.japanese_character);
    setTimeout(() => setIsPlayingAudio(false), 600);
  }

  // Toca áudio automaticamente ao mudar de caractere
  useEffect(() => {
    setShowSuggestion(false);
    setSaveStatus('idle');
    if (current) {
      playJapaneseText(current.japanese_character);
    }
  }, [currentIndex, current?.id]);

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

  function handleUseSuggestion() {
    if (!current?.mnemonic) return;
    handleMnemonicChange(current.mnemonic);
    persistMnemonic(current.id, current.mnemonic);
    setShowSuggestion(false);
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
          Você passou pelos caracteres de {moduleTitle}. Suas mnemônicas personalizadas foram salvas e ajudarão na sua retenção!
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

  const currentCustomMnemonic = current ? mnemonics[current.id] ?? '' : '';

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
      <div className="bg-[#151619] border border-[#292B30] rounded-3xl p-6 sm:p-8 text-center shadow-2xl relative">
        {/* Subtle Japanese Hanko watermark in top right */}
        <div className="absolute top-5 right-5 text-[11px] font-serif text-[#666A73]/40 select-none">
          第{current.order_index}文字
        </div>

        {/* Japanese Character & Voice Button */}
        <div className="my-4 flex flex-col items-center">
          <button
            type="button"
            onClick={handlePlayAudio}
            title="Ouvir pronúncia"
            className="group relative flex flex-col items-center focus:outline-none"
          >
            <span
              className={`text-8xl sm:text-9xl font-serif font-bold text-[#E8E8E8] select-none tracking-normal transition-transform ${
                isPlayingAudio ? 'scale-105 text-[#ff8a8e]' : 'group-hover:scale-102'
              }`}
            >
              {current.japanese_character}
            </span>

            <span className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#101114] border border-[#292B30] text-[11px] text-[#85878D] group-hover:text-[#E8E8E8] group-hover:border-[#B83C45]/50 transition-colors">
              <Volume2 className={`w-3.5 h-3.5 ${isPlayingAudio ? 'text-[#e5484d] animate-pulse' : 'text-[#85878D]'}`} />
              Ouvir pronúncia
            </span>
          </button>
        </div>

        {/* Romaji */}
        <div className="text-2xl font-bold font-mono text-[#B83C45] tracking-widest mb-4">
          {current.romaji}
        </div>

        {/* Phonetics & Pronunciation Guide */}
        <div className="text-left bg-[#101114] p-3.5 rounded-2xl border border-[#292B30]/70 mb-5">
          <p className="text-[11px] font-semibold text-[#E8E8E8] flex items-center gap-1.5 mb-1">
            <Volume2 className="w-3.5 h-3.5 text-[#B83C45]" />
            Pronúncia Articulada:
          </p>
          <p className="text-xs text-[#777980] leading-relaxed">
            {current.pronunciation}
          </p>
        </div>

        {/* "Com o que se parece para você?" - Personal Mnemonic Box */}
        <div className="text-left bg-[#101114]/90 p-4 rounded-2xl border border-[#B83C45]/25 focus-within:border-[#B83C45]/60 transition-colors">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={`mnemonic-${current.id}`}
              className="text-xs font-semibold text-[#E8E8E8] flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B83C45]" />
              Com o que se parece para você?
            </label>

            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#777980]">
                <Loader2 className="w-3 h-3 animate-spin text-[#B83C45]" />
                Salvando...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#6F9B80]">
                <Check className="w-3 h-3" />
                Salvo na sua conta
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#777980] mb-2 leading-tight">
            Escreva sua própria associação mental livre para nunca mais esquecer.
          </p>

          <textarea
            id={`mnemonic-${current.id}`}
            rows={2}
            value={currentCustomMnemonic}
            onChange={(e) => handleMnemonicChange(e.target.value)}
            onBlur={() => persistMnemonic(current.id, currentCustomMnemonic)}
            placeholder={`Ex: ${current.mnemonic || 'Parece algo familiar para mim...'}`}
            className="w-full bg-[#151619] border border-[#292B30] focus:border-[#B83C45]/70 rounded-xl p-2.5 text-xs text-[#E8E8E8] placeholder:text-[#4f525a] outline-none resize-none transition-colors"
          />

          {/* Suggestion Toggle */}
          {current.mnemonic && (
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => setShowSuggestion((v) => !v)}
                className="text-[#777980] hover:text-[#E8E8E8] inline-flex items-center gap-1 transition-colors"
              >
                <Lightbulb className="w-3 h-3 text-[#C49A5A]" />
                {showSuggestion ? 'Ocultar sugestão clássica' : 'Precisa de ideia? Ver sugestão'}
              </button>

              {showSuggestion && (
                <button
                  type="button"
                  onClick={handleUseSuggestion}
                  className="text-[#B83C45] hover:text-[#D15A61] font-medium transition-colors"
                >
                  Usar sugestão
                </button>
              )}
            </div>
          )}

          {showSuggestion && current.mnemonic && (
            <div className="mt-2 p-2 rounded-lg bg-[#151619] border border-[#292B30]/60 text-[11px] text-[#b9b5b2] italic">
              &ldquo;{current.mnemonic}&rdquo;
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
