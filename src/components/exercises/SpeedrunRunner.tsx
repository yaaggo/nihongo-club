'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClientQuestion } from '@/lib/exercises/generator';
import { ArrowLeft, Clock, Zap, RotateCcw, Trophy, Check, X } from 'lucide-react';

interface SpeedrunRunnerProps {
  exerciseId: string;
  stageSlug: string;
  exerciseTitle: string;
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

export function SpeedrunRunner({ exerciseId, stageSlug, exerciseTitle }: SpeedrunRunnerProps) {
  const router = useRouter();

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
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [personalBest, setPersonalBest] = useState<PersonalBest | null>(null);
  const [isNewPersonalBest, setIsNewPersonalBest] = useState(false);
  const [rankPosition, setRankPosition] = useState<number | null>(null);

  // Immediate selection feedback
  const [selectedFeedback, setSelectedFeedback] = useState<string | null>(null);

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
    startSession();
    return () => {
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
        <div className="w-8 h-8 border-2 border-[#B8323C] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#A1A3AA]">Preparando cronômetro e caracteres...</p>
      </div>
    );
  }

  if (error && !result) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <div className="p-4 bg-[#B8323C]/10 border border-[#B8323C]/30 rounded-xl text-xs text-[#D15A61] mb-6">
          {error}
        </div>
        <button
          onClick={startSession}
          className="px-4 py-2 bg-[#171A20] border border-[#292D35] text-sm text-[#F1F0ED] rounded-xl hover:bg-[#1E222A]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  // Result screen
  if (result) {
    return (
      <div className="max-w-md mx-auto py-8 px-4 text-center">
        {/* Record / Accuracy Notice Banner */}
        {result.incorrect_answers === 0 ? (
          isNewPersonalBest ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#B8323C]/15 border border-[#B8323C]/40 text-[#D15A61] text-xs font-medium mb-6">
              <Zap className="w-3.5 h-3.5" />
              Novo Recorde Pessoal! (100% de Precisão)
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#6F9B80]/15 border border-[#6F9B80]/30 text-[#6F9B80] text-xs font-medium mb-6">
              <Check className="w-3.5 h-3.5" />
              100% de Precisão — Tempo Válido para a Leaderboard
            </div>
          )
        ) : (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#B8323C]/15 border border-[#B8323C]/30 text-[#D15A61] text-xs font-medium mb-6">
            <X className="w-3.5 h-3.5" />
            Tentativa com {result.incorrect_answers} {result.incorrect_answers === 1 ? 'erro' : 'erros'} (apenas tentativas sem erros entram na tabela)
          </div>
        )}

        <div className="font-serif text-xs text-[#B8323C] uppercase tracking-widest mb-1">
          演習終了 • RESULTADO
        </div>
        <h2 className="text-xl font-bold text-[#F1F0ED] mb-1">
          Exercício Finalizado
        </h2>
        <p className="text-xs text-[#A1A3AA] mb-8">{exerciseTitle}</p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-medium text-[#A1A3AA] block mb-1">
              Tempo Oficial
            </span>
            <span className="text-2xl font-bold text-[#B8323C] font-mono tracking-tight">
              {formatDuration(result.duration_ms)}
            </span>
          </div>

          <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-medium text-[#A1A3AA] block mb-1">
              Acertos / Erros
            </span>
            <div className="text-lg font-bold text-[#F1F0ED] flex items-center justify-center gap-3">
              <span className="text-[#6F9B80] flex items-center gap-1">
                <Check className="w-4 h-4" /> {result.correct_answers}
              </span>
              <span className="text-[#B8323C] flex items-center gap-1">
                <X className="w-4 h-4" /> {result.incorrect_answers}
              </span>
            </div>
          </div>
        </div>

        {/* Rank & Personal Best Info */}
        <div className="bg-[#0B0C0F] border border-[#292D35] rounded-2xl p-4 mb-8 text-left space-y-2">
          {result.incorrect_answers === 0 && rankPosition ? (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A1A3AA] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#B8323C]" /> Posição na Leaderboard:
              </span>
              <span className="font-semibold text-[#F1F0ED]">#{rankPosition}</span>
            </div>
          ) : result.incorrect_answers > 0 ? (
            <div className="text-xs text-[#D15A61] flex items-center justify-between">
              <span>Status na Leaderboard:</span>
              <span className="font-medium">Não qualificado (houve erro)</span>
            </div>
          ) : null}

          {personalBest && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#171A20]">
              <span className="text-[#A1A3AA]">Seu melhor tempo oficial:</span>
              <span className="font-mono font-medium text-[#B8323C]">
                {formatDuration(personalBest.duration_ms)}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={startSession}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] text-xs font-semibold transition-all shadow-md"
          >
            <RotateCcw className="w-4 h-4" />
            Jogar Novamente
          </button>

          <Link
            href={`/stage/${stageSlug}`}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#171A20] hover:bg-[#1E222A] border border-[#292D35] text-xs text-[#F1F0ED] transition-colors"
          >
            Voltar à Etapa
          </Link>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      {/* Top Header: Navigation & Realtime Stopwatch */}
      <div className="flex items-center justify-between mb-4">
        <Link
          href={`/stage/${stageSlug}`}
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A3AA] hover:text-[#F1F0ED] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Desistir
        </Link>

        {/* Realtime Live Timer */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#171A20] border border-[#292D35]">
          <Clock className="w-3.5 h-3.5 text-[#B8323C] animate-pulse" />
          <span className="font-mono text-sm font-semibold text-[#F1F0ED] tracking-wider">
            {formatDuration(elapsedMs)}
          </span>
        </div>

        {/* Question Counter */}
        <span className="text-xs font-mono text-[#A1A3AA]">
          {currentIndex + 1}/{questions.length}
        </span>
      </div>

      {/* Progress Bar in Crimson */}
      <div className="w-full bg-[#171A20] h-1 rounded-full overflow-hidden mb-6 border border-[#292D35]/50">
        <div
          className="bg-[#B8323C] h-full transition-all duration-200 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-[#171A20] border border-[#292D35] rounded-3xl p-8 text-center shadow-lg mb-6">
        <p className="text-xs text-[#A1A3AA] mb-2">{currentQ?.promptSubtext}</p>
        <div className="text-7xl sm:text-8xl font-serif font-bold text-[#F1F0ED] my-4 select-none tracking-normal">
          {currentQ?.prompt}
        </div>
      </div>

      {/* Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        {currentQ?.options.map((option, idx) => {
          const isSelected = selectedFeedback === option;
          return (
            <button
              key={`${option}_${idx}`}
              onClick={() => handleSelectOption(option)}
              disabled={!!selectedFeedback || submitting}
              className={`py-4 px-3 rounded-2xl border text-xl font-medium transition-all ${
                isSelected
                  ? 'bg-[#B8323C] text-[#F1F0ED] border-[#B8323C] scale-95'
                  : 'bg-[#171A20] hover:bg-[#1E222A] border-[#292D35] hover:border-[#B8323C]/50 text-[#F1F0ED]'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
