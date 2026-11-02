'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ClientQuestion } from '@/lib/exercises/generator';
import { ArrowLeft, Flame, Heart, RotateCcw, Trophy, XCircle, Check, X } from 'lucide-react';

interface ChallengeRunnerProps {
  challengeId: string;
  stageSlug: string;
  challengeTitle: string;
}

interface ChallengeFinishedResult {
  correctCount: number;
  incorrectCount: number;
  duration_ms: number;
  personalBest: {
    correct_answers: number;
    duration_ms: number;
  } | null;
  rankPosition: number | null;
}

export function ChallengeRunner({ challengeId, stageSlug, challengeTitle }: ChallengeRunnerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<ClientQuestion | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);

  // Immediate tactile feedback
  const [feedback, setFeedback] = useState<{ selected: string; isCorrect: boolean } | null>(null);

  // Result
  const [finishedResult, setFinishedResult] = useState<ChallengeFinishedResult | null>(null);
  const isAnsweringRef = useRef(false);

  const startChallenge = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFinishedResult(null);
    setFeedback(null);
    setCorrectCount(0);
    setIncorrectCount(0);
    isAnsweringRef.current = false;

    try {
      const res = await fetch(`/api/challenges/${challengeId}/start`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao iniciar o desafio.');
        setLoading(false);
        return;
      }

      setAttemptId(data.attemptId);
      setCurrentQuestion(data.firstQuestion);
      setLoading(false);
    } catch {
      setError('Falha de conexão com o servidor.');
      setLoading(false);
    }
  }, [challengeId]);

  useEffect(() => {
    startChallenge();
  }, [startChallenge]);

  async function handleAnswer(selectedOption: string) {
    if (isAnsweringRef.current || !attemptId || !currentQuestion) return;
    isAnsweringRef.current = true;

    try {
      const res = await fetch(`/api/challenges/${challengeId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId,
          questionId: currentQuestion.id,
          selectedOption,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao enviar resposta.');
        isAnsweringRef.current = false;
        return;
      }

      setFeedback({
        selected: selectedOption,
        isCorrect: data.isCorrect,
      });

      setTimeout(() => {
        setFeedback(null);
        setCorrectCount(data.correctCount);
        setIncorrectCount(data.incorrectCount);

        if (data.isFinished) {
          setFinishedResult({
            correctCount: data.correctCount,
            incorrectCount: data.incorrectCount,
            duration_ms: data.duration_ms,
            personalBest: data.personalBest,
            rankPosition: data.rankPosition,
          });
        } else {
          setCurrentQuestion(data.nextQuestion);
        }
        isAnsweringRef.current = false;
      }, 250);
    } catch {
      setError('Erro de conexão.');
      isAnsweringRef.current = false;
    }
  }

  function formatDuration(ms: number) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}m ${sec}s`;
  }

  if (loading) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-8 h-8 border-2 border-[#B83C45] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#777980]">Preparando o desafio de sobrevivência...</p>
      </div>
    );
  }

  if (finishedResult) {
    const isNewBest =
      finishedResult.personalBest != null &&
      finishedResult.correctCount >= finishedResult.personalBest.correct_answers;

    return (
      <div className="max-w-md mx-auto py-8 px-4 text-center">
        {/* Banner */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B83C45]/10 border border-[#B83C45]/30 text-[#D15A61] text-xs font-medium mb-6">
          <XCircle className="w-3.5 h-3.5" />
          3 Erros — Desafio Encerrado
        </div>

        <h2 className="text-3xl font-serif font-bold text-[#E8E8E8] mb-1">
          {finishedResult.correctCount} {finishedResult.correctCount === 1 ? 'Acerto' : 'Acertos'}
        </h2>
        <p className="text-xs text-[#777980] mb-8">{challengeTitle}</p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="bg-[#151619] border border-[#292B30] rounded-xl p-4">
            <span className="text-[11px] font-medium text-[#777980] block mb-1">
              Duração da Tentativa
            </span>
            <span className="text-xl font-bold text-[#E8E8E8]">
              {formatDuration(finishedResult.duration_ms)}
            </span>
          </div>

          <div className="bg-[#151619] border border-[#292B30] rounded-xl p-4">
            <span className="text-[11px] font-medium text-[#777980] block mb-1">
              Erros Cometidos
            </span>
            <span className="text-xl font-bold text-[#D15A61]">
              3 / 3
            </span>
          </div>
        </div>

        {/* Rank & Personal Best Info */}
        <div className="bg-[#111318] border border-[#292B30] rounded-xl p-4 mb-8 text-left space-y-2">
          {finishedResult.rankPosition && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#777980] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#B83C45]" /> Posição no Ranking da Etapa:
              </span>
              <span className="font-semibold text-[#E8E8E8]">#{finishedResult.rankPosition}</span>
            </div>
          )}

          {finishedResult.personalBest && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#292B30]">
              <span className="text-[#777980]">Seu recorde anterior:</span>
              <span className="font-medium text-[#D15A61]">
                {finishedResult.personalBest.correct_answers} acertos
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={startChallenge}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#B83C45] hover:bg-[#D15A61] active:bg-[#81242D] text-[#E8E8E8] text-sm font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Tentar Novamente
          </button>

          <Link
            href={`/stage/${stageSlug}`}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#151619] hover:bg-[#1D1F23] border border-[#292B30] text-sm text-[#E8E8E8] transition-colors"
          >
            Voltar à Etapa
          </Link>
        </div>
      </div>
    );
  }

  // 3 Strikes representation
  const strikesLeft = Math.max(0, 3 - incorrectCount);

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      {/* Top Bar: Back & Strikes Display */}
      <div className="flex items-center justify-between mb-6">
        <Link
          href={`/stage/${stageSlug}`}
          className="inline-flex items-center gap-1.5 text-xs text-[#777980] hover:text-[#E8E8E8] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Desistir
        </Link>

        {/* Score Counter */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#151619] border border-[#292B30] text-xs font-semibold text-[#E8E8E8]">
          <Flame className="w-3.5 h-3.5 text-[#B83C45]" />
          <span>{correctCount} acertos</span>
        </div>

        {/* 3 Lives / Strikes */}
        <div className="flex items-center gap-1">
          {[1, 2, 3].map((strikeIndex) => {
            const isLost = strikeIndex > strikesLeft;
            return (
              <div
                key={strikeIndex}
                className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all ${
                  isLost
                    ? 'bg-[#151619] border-[#292B30] text-[#666A73]/30'
                    : 'bg-[#B83C45]/15 border-[#B83C45]/40 text-[#D15A61]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isLost ? 'opacity-20' : 'fill-current'}`} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-[#151619] border border-[#292B30] rounded-2xl p-8 text-center shadow-md mb-6">
        <p className="text-xs text-[#777980] mb-2">{currentQuestion?.promptSubtext}</p>
        <div className="text-7xl sm:text-8xl font-serif font-bold text-[#E8E8E8] my-4 select-none tracking-normal">
          {currentQuestion?.prompt}
        </div>
      </div>

      {/* Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        {currentQuestion?.options.map((option, idx) => {
          const isSelected = feedback?.selected === option;
          let colorStyle = 'bg-[#151619] hover:bg-[#1D1F23] border-[#292B30] text-[#E8E8E8]';

          if (isSelected) {
            colorStyle = feedback.isCorrect
              ? 'bg-[#6F9B80] border-[#6F9B80] text-[#101114]'
              : 'bg-[#B83C45] border-[#B83C45] text-[#E8E8E8]';
          }

          return (
            <button
              key={`${option}_${idx}`}
              onClick={() => handleAnswer(option)}
              disabled={!!feedback}
              className={`py-4 px-3 rounded-xl border text-xl font-medium transition-all ${colorStyle}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
