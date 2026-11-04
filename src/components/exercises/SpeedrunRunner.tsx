'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { QuestionAnswer } from '@/components/exercises/QuestionAnswer';
import { ClientQuestion } from '@/lib/exercises/generator';
import { ArrowLeft, ArrowRight, Clock, Zap, RotateCcw, Trophy, Check, X, Volume2 } from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { AdminPenButton } from '../admin/AdminPenButton';

interface SpeedrunRunnerProps {
  exerciseId: string;
  stageSlug: string;
  exerciseTitle: string;
  backHref?: string;
  isAdmin?: boolean;
}

interface SubmittedAnswer {
  questionId: string;
  selectedOption: string;
}

interface AttemptResult {
  duration_ms: number;
  correct_answers: number;
  incorrect_answers: number;
  completed_at: string;
}

interface PersonalBest {
  duration_ms: number;
  correct_answers: number;
}

export function SpeedrunRunner({ exerciseId, stageSlug, exerciseTitle, backHref, isAdmin = false }: SpeedrunRunnerProps) {
  const exitHref = backHref ?? `/stage/${stageSlug}`;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<SubmittedAnswer[]>([]);

  // Timer states
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Result modal
  const [submitting, setSubmitting] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [personalBest, setPersonalBest] = useState<PersonalBest | null>(null);
  const [isNewPersonalBest, setIsNewPersonalBest] = useState(false);
  const [rankPosition, setRankPosition] = useState<number | null>(null);

  // Immediate selection feedback
  const [selectedFeedback, setSelectedFeedback] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  function handlePlayPromptAudio(text: string) {
    setIsPlayingAudio(true);
    playJapaneseText(text);
    setTimeout(() => setIsPlayingAudio(false), 900);
  }

  // Start exercise session
  const startSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setCurrentIndex(0);
    setAnswers([]);
    setElapsedMs(0);
    setIsRunning(false);
    setSelectedFeedback(null);

    try {
      const res = await fetch(`/api/exercises/${exerciseId}/start`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao carregar o exercício.');
        setLoading(false);
        return;
      }

      setAttemptId(data.attemptId);
      setQuestions(data.questions);
      setLoading(false);
      const start = Date.now();
      setStartTime(start);
      setIsRunning(true);
    } catch {
      setError('Falha de conexão com o servidor.');
      setLoading(false);
    }
  }, [exerciseId]);

  useEffect(() => {
    const kickoff = setTimeout(() => void startSession(), 0);
    return () => {
      clearTimeout(kickoff);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startSession]);

  // Stopwatch loop
  useEffect(() => {
    if (isRunning && startTime) {
      timerRef.current = setInterval(() => {
        setElapsedMs(Date.now() - startTime);
      }, 30);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, startTime]);

  // Finish submission to server
  const finishExercise = useCallback(
    async (completedAnswers: SubmittedAnswer[]) => {
      if (!attemptId) return;
      setIsRunning(false);
      setSubmitting(true);

      try {
        const res = await fetch(`/api/exercises/${exerciseId}/finish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            answers: completedAnswers,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Erro ao registrar finalização.');
          setSubmitting(false);
          return;
        }

        setResult(data.attempt);
        setPersonalBest(data.personalBest);
        setIsNewPersonalBest(data.isNewPersonalBest);
        setRankPosition(data.rankPosition);
        setSubmitting(false);
      } catch {
        setError('Erro ao enviar respostas para o servidor.');
        setSubmitting(false);
      }
    },
    [attemptId, exerciseId]
  );

  function handleSelectOption(option: string) {
    if (selectedFeedback || submitting || !isRunning) return;

    setSelectedFeedback(option);
    const currentQ = questions[currentIndex];
    const newAnswers = [...answers, { questionId: currentQ.id, selectedOption: option }];
    setAnswers(newAnswers);

    setTimeout(() => {
      setSelectedFeedback(null);
      if (currentIndex < questions.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        finishExercise(newAnswers);
      }
    }, 180);
  }

  // Super Admin God Mode Actions
  async function handleAdminSkip() {
    if (!attemptId) return;
    try {
      const res = await fetch(`/api/exercises/${exerciseId}/admin-solution?attemptId=${attemptId}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      if (json.answers) {
        await finishExercise(json.answers);
      }
    } catch {
      alert('Falha ao pular exercício');
    }
  }

  async function handleAdminAutoAnswer() {
    if (!attemptId || !questions[currentIndex]) return;
    try {
      const res = await fetch(`/api/exercises/${exerciseId}/admin-solution?attemptId=${attemptId}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      const sol = json.answers.find((a: { questionId: string; selectedOption: string }) => a.questionId === questions[currentIndex].id);
      if (sol) {
        handleSelectOption(sol.selectedOption);
      }
    } catch {}
  }


  function formatDuration(ms: number) {
    const totalSec = ms / 1000;
    const minutes = Math.floor(totalSec / 60);
    const seconds = (totalSec % 60).toFixed(2);
    if (minutes > 0) {
      return `${minutes}m ${seconds.padStart(5, '0')}s`;
    }
    return `${seconds}s`;
  }

  if (loading) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-8 h-8 border-2 border-[#B83C45] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#777980]">Preparando cronômetro e caracteres...</p>
      </div>
    );
  }

  if (error && !result) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <div className="p-4 bg-[#B83C45]/10 border border-[#B83C45]/30 rounded-xl text-xs text-[#D15A61] mb-6">
          {error}
        </div>
        <button
          onClick={startSession}
          className="px-4 py-2 bg-[#151619] border border-[#292B30] text-sm text-[#E8E8E8] rounded-xl hover:bg-[#1D1F23]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  // Result screen
  if (result) {
    return (
      <div className="w-full max-w-lg mx-auto py-8 px-4 text-center animate-fade">
        {/* Record / Accuracy Notice Banner */}
        {result.incorrect_answers === 0 ? (
          isNewPersonalBest ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#ff8a8e] text-xs font-medium mb-6 shadow-[0_0_16px_rgba(239,68,68,0.3)]">
              <Zap className="w-3.5 h-3.5" />
              Novo Recorde Pessoal! (100% de Precisão)
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#6F9B80]/15 border border-[#6F9B80]/30 text-[#6F9B80] text-xs font-medium mb-6 shadow-[0_0_16px_rgba(111,155,128,0.25)]">
              <Check className="w-3.5 h-3.5" />
              100% de Precisão — Tempo Válido para a Leaderboard
            </div>
          )
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#ff8a8e] text-xs font-medium mb-6">
            <X className="w-3.5 h-3.5" />
            Tentativa com {result.incorrect_answers} {result.incorrect_answers === 1 ? 'erro' : 'erros'} (apenas tentativas sem erros entram na tabela)
          </div>
        )}

        {/* Card Principal em Vidro Translúcido */}
        <div className="w-full rounded-[24px] bg-[rgba(18,18,24,0.25)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.09] shadow-[0_24px_60px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.14)] p-8 relative overflow-hidden">
          <div className="font-serif text-xs text-[#EF4444] uppercase tracking-widest mb-1 font-semibold">
            演習終了 • RESULTADO
          </div>
          <h2 className="text-2xl font-bold text-white mb-1">
            Exercício Finalizado
          </h2>
          <p className="text-xs text-[#9CA3AF] mb-8">{exerciseTitle}</p>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-[rgba(18,18,24,0.35)] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4 shadow-sm">
              <span className="text-[11px] font-medium text-[#9CA3AF] block mb-1">
                Tempo Oficial
              </span>
              <span className="text-2xl font-bold text-[#EF4444] font-mono tracking-tight">
                {formatDuration(result.duration_ms)}
              </span>
            </div>

            <div className="bg-[rgba(18,18,24,0.35)] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4 shadow-sm">
              <span className="text-[11px] font-medium text-[#9CA3AF] block mb-1">
                Acertos / Erros
              </span>
              <div className="text-lg font-bold text-white flex items-center justify-center gap-3">
                <span className="text-[#6F9B80] flex items-center gap-1">
                  <Check className="w-4 h-4" /> {result.correct_answers}
                </span>
                <span className="text-[#EF4444] flex items-center gap-1">
                  <X className="w-4 h-4" /> {result.incorrect_answers}
                </span>
              </div>
            </div>
          </div>

          {/* Rank & Personal Best Info */}
          <div className="bg-[rgba(10,10,14,0.4)] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4 mb-8 text-left space-y-2">
            {result.incorrect_answers === 0 && rankPosition ? (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9CA3AF] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#EF4444]" /> Posição na Leaderboard:
                </span>
                <span className="font-semibold text-white">#{rankPosition}</span>
              </div>
            ) : result.incorrect_answers > 0 ? (
              <div className="text-xs text-[#ff8a8e] flex items-center justify-between">
                <span>Status na Leaderboard:</span>
                <span className="font-medium">Não qualificado (houve erro)</span>
              </div>
            ) : null}

            {personalBest && (
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/[0.06]">
                <span className="text-[#9CA3AF]">Seu melhor tempo oficial:</span>
                <span className="font-mono font-medium text-[#EF4444]">
                  {formatDuration(personalBest.duration_ms)}
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={startSession}
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#EF4444] to-[#C23439] hover:brightness-110 active:scale-95 text-white text-xs font-semibold transition-all shadow-[0_0_16px_rgba(239,68,68,0.4)] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Jogar Novamente
            </button>

            <Link
              href={exitHref}
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs text-white transition-colors cursor-pointer"
            >
              Voltar à Etapa
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);
  const isAudioOnly = currentQ && (currentQ.kind === 'audio-choice-char' || currentQ.kind === 'audio-choice-romaji');
  const promptLength = currentQ?.prompt?.length ?? 1;
  const promptSizeClass =
    promptLength >= 4
      ? 'text-5xl sm:text-6xl md:text-7xl'
      : promptLength === 3
      ? 'text-6xl sm:text-7xl md:text-8xl'
      : promptLength === 2
      ? 'text-7xl sm:text-8xl md:text-9xl'
      : 'text-[92px] sm:text-[116px]';

  return (
    <div className="w-full max-w-[660px] mx-auto px-4 py-3 sm:py-5 flex flex-col items-center">
      {/* 0. Barra Admin Superpower (God Mode) */}
      {isAdmin && (
        <div className="flex items-center gap-2">
          {isEditMode && (
            <div className="fixed top-24 right-20 sm:top-24 sm:right-24 lg:top-28 lg:right-28 z-40 flex items-center gap-1.5 p-1 rounded-2xl bg-[rgba(16,16,22,0.95)] backdrop-blur-xl border border-white/10 shadow-xl animate-in fade-in">
              <button
                type="button"
                onClick={handleAdminAutoAnswer}
                className="px-2.5 py-1 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 text-xs font-bold transition-colors"
                title="Auto-responder questão atual"
              >
                💡 Auto-responder
              </button>
              <button
                type="button"
                onClick={handleAdminSkip}
                disabled={submitting}
                className="px-3 py-1 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-bold text-xs shadow-md transition-all active:scale-95"
                title="Pular com tempo recorde"
              >
                ⚡ Pular Exercício (100%)
              </button>
            </div>
          )}

          <AdminPenButton
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode(!isEditMode)}
            simulateStudentView={simulateStudentView}
            onToggleStudentView={() => setSimulateStudentView(!simulateStudentView)}
            modeLabel="God Mode Exercício"
          />
        </div>
      )}

      {/* 1. Sub-Header de Navegação & Cronômetro */}
      <div className="w-full flex items-center justify-between gap-4 mb-3 sm:mb-4">
        {/* Left: Voltar / Desistir */}
        <Link
          href={exitHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#9CA3AF] hover:text-white transition-colors shrink-0 group select-none"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Voltar à etapa</span>
        </Link>

        {/* Center: Barra de progresso fina em carmesim com brilho */}
        <div className="flex-1 max-w-[280px] sm:max-w-[340px] h-[6px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#EF4444] rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(239,68,68,0.5)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Right: Cronômetro em pílula + Contador de questões */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[rgba(18,18,24,0.35)] backdrop-blur-md border border-white/[0.08] shadow-sm select-none">
            <Clock className="w-3.5 h-3.5 text-[#EF4444] animate-pulse" />
            <span className="font-mono text-xs sm:text-sm font-semibold text-white tracking-wider">
              {formatDuration(elapsedMs)}
            </span>
          </div>

          <span className="font-mono text-xs sm:text-sm text-[#9CA3AF] select-none font-medium min-w-[36px] text-right">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>
      </div>

      {/* 2. Cabeçalho da Questão */}
      <div className="flex flex-col items-center justify-center text-center mb-3">
        <span className="text-[#EF4444] text-[13px] sm:text-[14px] font-medium tracking-wide mb-0.5 select-none">
          {exerciseTitle}
        </span>
        <h2 className="text-[15px] sm:text-[16px] text-[#9CA3AF] font-sans">
          {currentQ?.promptSubtext}
        </h2>
      </div>

      {/* 3. Card Central em Vidro Fosco Translúcido */}
      <div className="w-full rounded-[24px] bg-[rgba(18,18,24,0.22)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.09] shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.14)] p-6 sm:p-8 text-center relative overflow-hidden mb-5">
        {/* Pétalas decorativas de cerejeira sutis no fundo do card */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden>
          <svg
            className="absolute top-4 right-5 w-7 h-7 text-[#EF4444] opacity-20 rotate-45 transform"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
          </svg>
          <svg
            className="absolute bottom-4 left-5 w-6 h-6 text-[#EF4444] opacity-20 rotate-135 transform"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
          </svg>
        </div>

        {/* Exercício Puramente Sonoro vs Exibição Visual */}
        {isAudioOnly ? (
          <div className="relative z-10 flex flex-col items-center justify-center my-3 py-2">
            <button
              type="button"
              onClick={() => handlePlayPromptAudio(currentQ.audioPrompt!)}
              title="Ouvir pronúncia"
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 flex items-center justify-center text-white shadow-[0_0_30px_rgba(239,68,68,0.55)] transition-all cursor-pointer group ${
                isPlayingAudio ? 'scale-105 shadow-[0_0_40px_rgba(239,68,68,0.8)]' : ''
              }`}
            >
              <Volume2 className={`w-9 h-9 sm:w-10 sm:h-10 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
            </button>
            <span className="mt-3.5 text-white text-[16px] font-semibold tracking-wide font-sans">
              {isPlayingAudio ? 'Reproduzindo som...' : 'Ouvir pronúncia'}
            </span>
            <span className="text-[#9CA3AF] text-xs mt-1 font-sans">
              Toque no botão para escutar quantas vezes precisar
            </span>

            {/* Ondas sonoras animadas */}
            <div className="mt-3.5 flex items-center gap-[4px] h-6" aria-hidden>
              {[
                { hActive: 'h-5', hIdle: 'h-2', delay: '0s' },
                { hActive: 'h-6', hIdle: 'h-3', delay: '0.1s' },
                { hActive: 'h-4', hIdle: 'h-2', delay: '0.2s' },
                { hActive: 'h-6', hIdle: 'h-3', delay: '0.15s' },
                { hActive: 'h-4', hIdle: 'h-2', delay: '0.25s' },
                { hActive: 'h-5', hIdle: 'h-3', delay: '0.05s' },
                { hActive: 'h-3', hIdle: 'h-2', delay: '0.3s' },
              ].map((bar, i) => (
                <span
                  key={i}
                  className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
                    isPlayingAudio ? `${bar.hActive} animate-pulse` : `${bar.hIdle} opacity-35`
                  }`}
                  style={{ animationDelay: bar.delay }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center">
            <div
              className={`${promptSizeClass} leading-none font-bold font-sans-jp text-white my-3 select-none tracking-normal drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)] break-words text-center`}
            >
              {currentQ?.prompt}
            </div>
            {currentQ?.audioPrompt && (
              <button
                type="button"
                onClick={() => handlePlayPromptAudio(currentQ.audioPrompt!)}
                className="mt-1 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-[#D1D5DB] hover:text-white transition-colors cursor-pointer select-none"
                title="Ouvir pronúncia deste som"
              >
                <Volume2
                  className={`w-3.5 h-3.5 ${isPlayingAudio ? 'text-[#ff8a8e] animate-pulse' : 'text-[#EF4444]'}`}
                />
                <span>Ouvir som</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4. Área de Resposta: Escolha (com todas as opções do módulo em teclado), digitação ou montagem */}
      <div className="w-full">
        {currentQ && (
          <QuestionAnswer
            key={currentQ.id}
            question={currentQ}
            onAnswer={handleSelectOption}
            disabled={!!selectedFeedback || submitting}
            highlight={selectedFeedback ? { value: selectedFeedback } : null}
          />
        )}
      </div>
    </div>
  );
}
