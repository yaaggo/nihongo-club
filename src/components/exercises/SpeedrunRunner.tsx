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

    // Short tactile delay to show selection feedback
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
        <div className="w-8 h-8 border-2 border-[#A78BFA] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#9297A1]">Preparando cronômetro e caracteres...</p>
      </div>
    );
  }

  if (error && !result) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <div className="p-4 bg-[#EF4444]/10 border border-[#EF4444]/20 rounded-xl text-xs text-[#EF4444] mb-6">
          {error}
        </div>
        <button
          onClick={startSession}
          className="px-4 py-2 bg-[#191B20] border border-[#2B2F38] text-sm text-[#F1F1F1] rounded-lg hover:bg-[#22252B]"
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
        {/* New Record Banner or Accuracy Notice */}
        {result.incorrect_answers === 0 ? (
          isNewPersonalBest ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#A78BFA]/10 border border-[#A78BFA]/30 text-[#A78BFA] text-xs font-medium mb-6">
              <Zap className="w-3.5 h-3.5" />
              Novo Recorde Pessoal! (100% de Precisão)
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-xs font-medium mb-6">
              <Check className="w-3.5 h-3.5" />
              100% de Precisão — Tempo Válido para a Leaderboard
            </div>
          )
        ) : (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] text-xs font-medium mb-6">
            <X className="w-3.5 h-3.5" />
            Tentativa com {result.incorrect_answers} {result.incorrect_answers === 1 ? 'erro' : 'erros'} (apenas tentativas sem erros entram na tabela)
          </div>
        )}

        <h2 className="text-xl font-bold text-[#F1F1F1] mb-1">
          Exercício Finalizado!
        </h2>
        <p className="text-xs text-[#9297A1] mb-8">{exerciseTitle}</p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="bg-[#191B20] border border-[#2B2F38] rounded-xl p-4">
            <span className="text-[11px] font-medium text-[#9297A1] block mb-1">
              Tempo Oficial
            </span>
            <span className="text-2xl font-bold text-[#A78BFA] tracking-tight">
              {formatDuration(result.duration_ms)}
            </span>
          </div>

          <div className="bg-[#191B20] border border-[#2B2F38] rounded-xl p-4">
            <span className="text-[11px] font-medium text-[#9297A1] block mb-1">
              Acertos / Erros
            </span>
            <div className="text-lg font-bold text-[#F1F1F1] flex items-center justify-center gap-3">
              <span className="text-[#10B981] flex items-center gap-1">
                <Check className="w-4 h-4" /> {result.correct_answers}
              </span>
              <span className="text-[#EF4444] flex items-center gap-1">
                <X className="w-4 h-4" /> {result.incorrect_answers}
              </span>
            </div>
          </div>
        </div>

        {/* Rank & Personal Best Info */}
        <div className="bg-[#101114] border border-[#22252B] rounded-xl p-4 mb-8 text-left space-y-2">
          {result.incorrect_answers === 0 && rankPosition ? (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9297A1] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#A78BFA]" /> Posição na Leaderboard:
              </span>
              <span className="font-semibold text-[#F1F1F1]">#{rankPosition}</span>
            </div>
          ) : result.incorrect_answers > 0 ? (
            <div className="text-xs text-[#EF4444]/90 flex items-center justify-between">
              <span>Status na Leaderboard:</span>
              <span className="font-medium">Não qualificado (houve erro)</span>
            </div>
          ) : null}

          {personalBest && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#191B20]">
              <span className="text-[#9297A1]">Seu melhor tempo oficial:</span>
              <span className="font-medium text-[#A78BFA]">
                {formatDuration(personalBest.duration_ms)}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={startSession}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#A78BFA] hover:bg-[#906ffa] text-[#101114] text-sm font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Jogar Novamente
          </button>

          <Link
            href={`/stage/${stageSlug}`}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#191B20] hover:bg-[#22252B] border border-[#2B2F38] text-sm text-[#F1F1F1] transition-colors"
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
          className="inline-flex items-center gap-1.5 text-xs text-[#9297A1] hover:text-[#F1F1F1] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Desistir
        </Link>

        {/* Realtime Live Timer */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#191B20] border border-[#2B2F38]">
          <Clock className="w-3.5 h-3.5 text-[#A78BFA] animate-pulse" />
          <span className="font-mono text-sm font-semibold text-[#F1F1F1] tracking-wider">
            {formatDuration(elapsedMs)}
          </span>
        </div>

        {/* Question Counter */}
        <span className="text-xs font-medium text-[#9297A1]">
          {currentIndex + 1}/{questions.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[#191B20] h-1.5 rounded-full overflow-hidden mb-6 border border-[#2B2F38]">
        <div
          className="bg-[#A78BFA] h-full transition-all duration-200 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-[#191B20] border border-[#2B2F38] rounded-2xl p-8 text-center shadow-md mb-6">
        <p className="text-xs text-[#9297A1] mb-2">{currentQ?.promptSubtext}</p>
        <div className="text-7xl sm:text-8xl font-bold text-[#F1F1F1] my-4 select-none tracking-normal">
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
              className={`py-4 px-3 rounded-xl border text-xl font-medium transition-all ${
                isSelected
                  ? 'bg-[#A78BFA] text-[#101114] border-[#A78BFA] scale-95'
                  : 'bg-[#191B20] hover:bg-[#22252B] border-[#2B2F38] hover:border-[#A78BFA]/50 text-[#F1F1F1]'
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
