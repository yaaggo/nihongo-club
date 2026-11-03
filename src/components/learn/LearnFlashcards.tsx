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
  Zap,
} from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { getCharacterExamples } from '@/lib/content/examples';
import { AdminPenButton } from '../admin/AdminPenButton';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
  moduleId: string;
  initialMnemonics?: Record<string, string>;
  isAdmin?: boolean;
}

export function LearnFlashcards({
  characters,
  moduleTitle,
  stageSlug,
  moduleId,
  initialMnemonics = {},
  isAdmin = false,
}: LearnFlashcardsProps) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const reported = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isSkippingAdmin, setIsSkippingAdmin] = useState(false);

  // Mnemônicas personalizadas do usuário
  const [mnemonics, setMnemonics] = useState<Record<string, string>>(initialMnemonics);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [hasContentChanges, setHasContentChanges] = useState(false);
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [contentToast, setContentToast] = useState<string | null>(null);

  // Textos editáveis dinamicamente
  const [customMeanings, setCustomMeanings] = useState<Record<string, string>>({});
  const [customPrompt, setCustomPrompt] = useState('Como você acha que se parece?');
  const [editableExamples, setEditableExamples] = useState<Record<string, [{ kana: string; romaji: string; meaning: string }, { kana: string; romaji: string; meaning: string }]>>({});


  async function handleSaveLearnedContent() {
    setIsSavingContent(true);
    try {
      if (current) {
        await fetch('/api/admin/characters', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: current.id,
            pronunciation: activeMeaning,
          }),
        });
      }
      setHasContentChanges(false);
      setContentToast('Textos e exemplos salvos com sucesso!');
      setTimeout(() => setContentToast(null), 3000);
    } catch {
      alert('Erro ao salvar textos');
    } finally {
      setIsSavingContent(false);
    }
  }
  const [showSuggestion, setShowSuggestion] = useState(false);

  const current = characters[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / characters.length) * 100);
  const examples = current ? getCharacterExamples(current) : [];
  const currentCustomMnemonic = current ? mnemonics[current.id] ?? '' : '';
  const activeMeaning = current ? (customMeanings[current.id] ?? `Representa o som "${current.romaji}".`) : '';
  const activeExList = current ? (editableExamples[current.id] ?? examples) : examples;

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

  async function handleAdminSkipLearn() {
    if (!isAdmin || isSkippingAdmin) return;
    setIsSkippingAdmin(true);
    try {
      const res = await fetch('/api/admin/god-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete-single-step',
          moduleId,
          stepId: 'learn',
        }),
      });
      if (res.ok) {
        window.location.href = journeyHref;
      }
    } finally {
      setIsSkippingAdmin(false);
    }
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
    <div className="w-full max-w-[880px] mx-auto px-4 flex flex-col items-center">
      {/* Admin God Mode Floating Header */}
      {isAdmin && (
        <div className="flex items-center gap-2">
          {isEditMode && (
            <div className="fixed top-24 right-20 sm:top-24 sm:right-24 lg:top-28 lg:right-28 z-40 flex items-center gap-1.5 p-1 rounded-2xl bg-[rgba(16,16,22,0.95)] backdrop-blur-xl border border-white/10 shadow-xl">
              <button
                type="button"
                onClick={handleAdminSkipLearn}
                disabled={isSkippingAdmin}
                className="px-2.5 py-1 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 text-xs font-bold transition-colors"
                title="Conclui a leitura 100% no banco de dados"
              >
                ⚡ Concluir Leitura
              </button>
            </div>
          )}

          <AdminPenButton
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode(!isEditMode)}
            simulateStudentView={simulateStudentView}
            onToggleStudentView={() => setSimulateStudentView(!simulateStudentView)}
            hasUnsavedChanges={hasContentChanges}
            onSave={handleSaveLearnedContent}
            isSaving={isSavingContent}
            saveToast={contentToast}
            modeLabel="Edição Ativa de Textos"
          />
        </div>
      )}

      {/* 1. Sub-Header: Voltar para o módulo | Barra de Progresso | Contador */}
      <div className="w-full flex items-center justify-between gap-4 sm:gap-6 mb-4">
        {/* Left: Voltar para o módulo */}
        <Link
          href={journeyHref}
          className="inline-flex items-center gap-2 text-[14px] text-[#9CA3AF] hover:text-white transition-colors shrink-0 group select-none"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Voltar para o módulo</span>
        </Link>

        {/* Center: Barra de progresso contínua */}
        <div className="flex-1 max-w-[480px] h-[6px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#EF4444] rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(239,68,68,0.5)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Right: Contador de passos 3 / 12 com setas discretas */}
        <div className="flex items-center gap-1 text-[14px] text-[#9CA3AF] font-medium shrink-0 select-none">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            title="Caractere anterior (Seta esquerda)"
            className="p-1 rounded text-[#9CA3AF] hover:text-white disabled:opacity-20 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[40px] text-center font-mono text-[14px]">
            {currentIndex + 1} / {characters.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            title={currentIndex === characters.length - 1 ? 'Concluir estudo' : 'Próximo caractere (Seta direita)'}
            className="p-1 rounded text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Cabeçalho Centralizado do Caractere */}
      <div className="flex flex-col items-center justify-center text-center mb-4">
        <span className="text-[#EF4444] text-[15px] font-semibold tracking-wide mb-0.5 select-none font-sans">
          {categoryName}
        </span>
        <h1 className="flex items-baseline justify-center text-white select-none">
          <span className="text-[52px] sm:text-[56px] font-bold font-sans-jp leading-none tracking-normal">
            {current.japanese_character}
          </span>
          <span className="text-[36px] sm:text-[40px] font-semibold text-white/95 font-sans leading-none ml-3">
            - {current.romaji}
          </span>
        </h1>
      </div>

      {/* 3. Seção Principal: Grid em 2 Colunas (Card Esquerdo Quadrado + 3 Cards à Direita) */}
      <div className="w-full grid grid-cols-1 md:grid-cols-[360px_1fr] gap-5 items-stretch">
        {/* Coluna Esquerda: Card em Vidro Fosco do Caractere Hiragana (Limpo, translúcido, Noto Sans JP centralizado) */}
        <div className="w-full md:w-[360px] h-[340px] sm:h-[360px] rounded-[16px] bg-[rgba(18,18,22,0.65)] backdrop-blur-xl border border-white/[0.08] p-6 flex flex-col items-center justify-center relative shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
          {/* Caractere Hiragana em Destaque Monumental (96px a 120px, peso 700, cor branca, centralizado) */}
          <div className="text-[120px] sm:text-[130px] leading-none font-bold text-white select-none font-sans-jp tracking-normal drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
            {current.japanese_character}
          </div>

          {/* Romanização em baixo */}
          <div className="text-[26px] font-medium text-[#9CA3AF] select-none mt-3 tracking-wide font-sans">
            ({current.romaji})
          </div>
        </div>

        {/* Coluna Direita: Stack vertical de 3 cards em vidro fosco */}
        <div className="flex flex-col gap-3.5 flex-1 justify-between">
          {/* Card 1: Botão de Áudio com Animação de Ondas */}
          <div
            onClick={handlePlayAudio}
            className="h-[74px] rounded-[16px] bg-[rgba(18,18,22,0.65)] backdrop-blur-xl border border-white/[0.08] px-5 flex items-center justify-between transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] cursor-pointer select-none group"
          >
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayAudio();
                }}
                title="Ouvir pronúncia"
                className={`w-[42px] h-[42px] rounded-full bg-[#EF4444] group-hover:bg-[#DC2626] active:scale-95 flex items-center justify-center text-white shrink-0 shadow-[0_0_14px_rgba(239,68,68,0.45)] transition-all cursor-pointer ${
                  isPlayingAudio ? 'scale-105 shadow-[0_0_20px_rgba(239,68,68,0.7)]' : ''
                }`}
              >
                <Volume2 className={`w-5 h-5 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
              </button>

              <span className="text-white text-[16px] font-semibold group-hover:text-[#ff8a8e] transition-colors font-sans">
                Ouvir pronúncia
              </span>
            </div>

            {/* Animação de ondas sonoras no áudio */}
            <div className="flex items-center gap-[3px] h-6 px-1" aria-hidden>
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.6s_ease-in-out_infinite] h-5' : 'h-2 opacity-50'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.8s_ease-in-out_infinite_0.1s] h-6' : 'h-4 opacity-75'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.5s_ease-in-out_infinite_0.2s] h-3' : 'h-2 opacity-40'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.9s_ease-in-out_infinite_0.15s] h-6' : 'h-5 opacity-90'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.7s_ease-in-out_infinite_0.25s] h-4' : 'h-3 opacity-60'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.6s_ease-in-out_infinite_0.05s] h-5' : 'h-4 opacity-80'
                }`}
              />
              <span
                className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                  isPlayingAudio ? 'animate-[soundwave_0.5s_ease-in-out_infinite_0.3s] h-2' : 'h-2 opacity-35'
                }`}
              />
            </div>
          </div>

          {/* Card 2: Seção de Significado (Ícone Livro Vermelho + Folhinha de Cerejeira Suave) */}
          <div className="h-[84px] rounded-[16px] bg-[rgba(18,18,22,0.65)] backdrop-blur-xl border border-white/[0.08] px-5 py-3 flex flex-col justify-center gap-2 transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div className="flex items-center gap-2 text-[#EF4444]">
              <BookOpen className="w-[18px] h-[18px]" />
              <span className="text-white text-[16px] font-semibold font-sans">Significado</span>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Folhinha de cerejeira em queda */}
              <svg
                className="w-4 h-4 text-[#EF4444] shrink-0 rotate-12"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
              </svg>
              {isEditMode ? (
                <input
                  type="text"
                  value={activeMeaning}
                  onChange={(e) => {
                    setCustomMeanings((prev) => ({ ...prev, [current.id]: e.target.value }));
                    setHasContentChanges(true);
                  }}
                  className="w-full bg-white/10 border border-[#EF4444] rounded-lg px-2.5 py-1 text-xs text-white outline-none font-sans"
                  placeholder="Explicação do significado..."
                />
              ) : (
                <span className="text-[#D1D5DB] text-[14px] font-normal font-sans">
                  {activeMeaning}
                </span>
              )}
            </div>
          </div>

          {/* Card 3: Exemplos (2 Colunas com Divisor Vertical) */}
          <div className="flex-1 min-h-[170px] rounded-[16px] bg-[rgba(18,18,22,0.65)] backdrop-blur-xl border border-white/[0.08] px-5 py-3.5 flex flex-col justify-between transition-all hover:border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div className="flex items-center gap-2 text-[#EF4444] mb-1">
              <Lightbulb className="w-[18px] h-[18px]" />
              <span className="text-white text-[16px] font-semibold font-sans">Exemplos</span>
            </div>

            <div className="grid grid-cols-2 gap-4 items-center relative py-1">
              {/* Exemplo 1 */}
              <div className="flex flex-col items-center text-center">
                {isEditMode ? (
                  <div className="flex flex-col gap-1 w-full max-w-[130px]">
                    <input
                      type="text"
                      value={activeExList[0].kana}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            { ...activeExList[0], kana: val },
                            activeExList[1],
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/10 border border-[#EF4444] rounded px-1.5 py-0.5 text-sm text-center text-white font-sans-jp outline-none"
                    />
                    <input
                      type="text"
                      value={activeExList[0].romaji}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            { ...activeExList[0], romaji: val },
                            activeExList[1],
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/5 border border-white/20 rounded px-1.5 py-0.5 text-xs text-center text-[#9CA3AF] outline-none"
                    />
                    <input
                      type="text"
                      value={activeExList[0].meaning}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            { ...activeExList[0], meaning: val },
                            activeExList[1],
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/5 border border-white/20 rounded px-1.5 py-0.5 text-xs text-center text-[#D1D5DB] outline-none"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => playJapaneseText(activeExList[0].kana)}
                    title={`Ouvir exemplo "${activeExList[0].kana}"`}
                    className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                  >
                    <span className="text-white text-[18px] font-semibold font-sans-jp group-hover/ex:text-[#ff8a8e] transition-colors leading-snug">
                      {activeExList[0].kana}
                    </span>
                    <span className="text-[#9CA3AF] text-[14px] font-normal font-sans mt-0.5">
                      ({activeExList[0].romaji})
                    </span>
                    <span className="text-[#D1D5DB] text-[14px] font-normal font-sans mt-0.5">
                      {activeExList[0].meaning}
                    </span>
                  </button>
                )}
              </div>

              {/* Divisor vertical sutil */}
              <div className="absolute left-1/2 top-1 bottom-1 w-[1px] bg-white/10 -translate-x-1/2" />

              {/* Exemplo 2 */}
              <div className="flex flex-col items-center text-center">
                {isEditMode ? (
                  <div className="flex flex-col gap-1 w-full max-w-[130px]">
                    <input
                      type="text"
                      value={activeExList[1].kana}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            activeExList[0],
                            { ...activeExList[1], kana: val },
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/10 border border-[#EF4444] rounded px-1.5 py-0.5 text-sm text-center text-white font-sans-jp outline-none"
                    />
                    <input
                      type="text"
                      value={activeExList[1].romaji}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            activeExList[0],
                            { ...activeExList[1], romaji: val },
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/5 border border-white/20 rounded px-1.5 py-0.5 text-xs text-center text-[#9CA3AF] outline-none"
                    />
                    <input
                      type="text"
                      value={activeExList[1].meaning}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditableExamples((p) => ({
                          ...p,
                          [current.id]: [
                            activeExList[0],
                            { ...activeExList[1], meaning: val },
                          ],
                        }));
                        setHasContentChanges(true);
                      }}
                      className="bg-white/5 border border-white/20 rounded px-1.5 py-0.5 text-xs text-center text-[#D1D5DB] outline-none"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => playJapaneseText(activeExList[1].kana)}
                    title={`Ouvir exemplo "${activeExList[1].kana}"`}
                    className="group/ex flex flex-col items-center focus:outline-none cursor-pointer"
                  >
                    <span className="text-white text-[18px] font-semibold font-sans-jp group-hover/ex:text-[#ff8a8e] transition-colors leading-snug">
                      {activeExList[1].kana}
                    </span>
                    <span className="text-[#9CA3AF] text-[14px] font-normal font-sans mt-0.5">
                      ({activeExList[1].romaji})
                    </span>
                    <span className="text-[#D1D5DB] text-[14px] font-normal font-sans mt-0.5">
                      {activeExList[1].meaning}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Seção 4: Área de Escrita / Associação Mental */}
      <div className="w-full max-w-[880px] rounded-[16px] bg-[rgba(18,18,22,0.65)] backdrop-blur-xl border border-white/[0.08] p-5 sm:p-6 mt-4 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pencil className="w-[18px] h-[18px] text-[#EF4444]" />
            {isEditMode ? (
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => {
                  setCustomPrompt(e.target.value);
                  setHasContentChanges(true);
                }}
                className="bg-transparent border-b border-[#EF4444] text-[16px] font-medium text-white outline-none"
              />
            ) : (
              <label
                htmlFor={`mnemonic-${current.id}`}
                className="text-white text-[16px] font-medium font-sans cursor-pointer"
              >
                {customPrompt}
              </label>
            )}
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
        <div className="flex items-center gap-4 mt-3">
          {/* Campo de 64px de altura com fundo #1F1F1F, borda de 1px #374151 e raio 12px com linhas tracejadas */}
          <div className="relative flex-1 h-[64px] rounded-[12px] bg-[#1F1F1F] border border-[#374151] overflow-hidden focus-within:border-[#EF4444]/60 transition-colors">
            {/* 8 linhas verticais tracejadas orientadoras */}
            <div className="absolute inset-0 grid grid-cols-8 pointer-events-none" aria-hidden>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-full ${i < 7 ? 'border-r border-dashed border-[#374151]' : ''}`}
                />
              ))}
            </div>

            {/* Input real */}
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
              placeholder={current.mnemonic ? `Ex: ${current.mnemonic}` : 'Ex: Uma letra "a" estilizada com um corte horizontal suave.'}
              className="relative z-10 w-full h-full bg-transparent px-5 text-[14px] text-white placeholder:text-[#6B7280] outline-none font-sans"
            />
          </div>

          {/* Botão Enviar com ícone paper-plane 18px e fundo cinza #374151 */}
          <button
            type="button"
            onClick={handleSaveMnemonic}
            disabled={saveStatus === 'saving'}
            className="h-[52px] sm:h-[64px] px-6 rounded-[12px] bg-[#374151] hover:bg-[#4B5563] active:scale-95 text-white font-medium text-[14px] inline-flex items-center gap-2 transition-all shrink-0 cursor-pointer shadow-sm disabled:opacity-50 font-sans"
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
