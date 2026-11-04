'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { QuestionAnswer } from '@/components/exercises/QuestionAnswer';
import { ClientQuestion } from '@/lib/exercises/generator';
import { ArrowLeft, ArrowRight, Flame, Heart, RotateCcw, Trophy, XCircle, Clock, Volume2 } from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { AdminPenButton } from '../admin/AdminPenButton';

interface ChallengeRunnerProps {
  challengeId: string;
  stageSlug: string;
  challengeTitle: string;
  backHref?: string;
  isAdmin?: boolean;
}

interface ChallengeFinishedResult {
  timedOut?: boolean;
  correctCount: number;
  incorrectCount: number;
  duration_ms: number;
  personalBest: {
    correct_answers: number;
    duration_ms: number;
  } | null;
  rankPosition: number | null;
}

export function ChallengeRunner({ challengeId, stageSlug, challengeTitle, backHref, isAdmin = false }: ChallengeRunnerProps) {
  const exitHref = backHref ?? `/stage/${stageSlug}`;
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<ClientQuestion | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [maxErrors, setMaxErrors] = useState(3);
  const [timeLimitMs, setTimeLimitMs] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const deadlineRef = useRef<number | null>(null);
  const handleAnswerRef = useRef<(value: string) => void>(() => {});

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
    deadlineRef.current = null;
    setRemainingMs(null);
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
      setMaxErrors(data.maxErrors ?? 3);
      setTimeLimitMs(data.timeLimitMs ?? null);
      deadlineRef.current = data.timeLimitMs ? Date.now() + data.timeLimitMs : null;
      setRemainingMs(data.timeLimitMs ?? null);
      setCurrentQuestion(data.firstQuestion);
      setLoading(false);
    } catch {
      setError('Falha de conexão com o servidor.');
      setLoading(false);
    }
  }, [challengeId]);

  useEffect(() => {
    const kickoff = setTimeout(() => void startChallenge(), 0);
    return () => clearTimeout(kickoff);
  }, [startChallenge]);

  // Modo Tempo: contagem regressiva; no zero avisa o servidor, que confere o relógio dele.
  useEffect(() => {
    if (!timeLimitMs || finishedResult || !attemptId) return;
    const timer = setInterval(() => {
      const left = (deadlineRef.current ?? 0) - Date.now();
      setRemainingMs(Math.max(0, left));
      if (left <= -400) {
        clearInterval(timer);
        handleAnswerRef.current('');
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimitMs, attemptId, finishedResult]);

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
            timedOut: data.timedOut,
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

  useEffect(() => {
    handleAnswerRef.current = handleAnswer;
  });

  async function handleAdminAutoAnswer() {
    if (!attemptId || !currentQuestion) return;
    try {
      const res = await fetch(`/api/challenges/${challengeId}/admin-solution?attemptId=${attemptId}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      if (json.correctAnswer) {
        handleAnswer(json.correctAnswer);
      }
    } catch {}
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

  if (error) return <div role="alert" className="max-w-md mx-auto py-12 text-center"><p className="text-red-300 mb-4">{error}</p><button className="admin-button" onClick={startChallenge}>Recomeçar desafio</button><Link href={exitHref} className="admin-button ml-2">Voltar</Link></div>;
  if (finishedResult) {

    return (
      <div className="max-w-md mx-auto py-8 px-4 text-center">
        {/* Banner */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B83C45]/10 border border-[#B83C45]/30 text-[#D15A61] text-xs font-medium mb-6">
          <XCircle className="w-3.5 h-3.5" />
          {finishedResult.timedOut ? 'Tempo esgotado' : maxErrors === 1 ? 'Errou — partida encerrada' : `${maxErrors} Erros — Desafio Encerrado`}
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
              {finishedResult.incorrectCount} / {maxErrors}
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
            href={exitHref}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#151619] hover:bg-[#1D1F23] border border-[#292B30] text-sm text-[#E8E8E8] transition-colors"
          >
            Voltar
          </Link>
        </div>
      </div>
    );
  }

  // 3 Strikes representation
  const strikesLeft = Math.max(0, maxErrors - incorrectCount);
  const isAudioOnly =
    currentQuestion &&
    (currentQuestion.kind === 'audio-choice-char' || currentQuestion.kind === 'audio-choice-romaji');

  return (
    <div className="w-full max-w-[660px] mx-auto px-4 py-4 sm:py-6 flex flex-col items-center">
      {isAdmin && (
        <div className="flex items-center gap-2">
          {isEditMode && (
            <div className="fixed top-24 right-20 sm:top-24 sm:right-24 lg:top-28 lg:right-28 z-40 flex items-center gap-1.5 p-1 rounded-2xl bg-[rgba(16,16,22,0.95)] backdrop-blur-xl border border-white/10 shadow-xl animate-in fade-in">
              <button
                type="button"
                onClick={handleAdminAutoAnswer}
                className="px-3 py-1 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 text-xs font-bold transition-colors"
                title="Auto-responder pergunta atual"
              >
                💡 Auto-responder
              </button>
            </div>
          )}

          <AdminPenButton
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode(!isEditMode)}
            simulateStudentView={simulateStudentView}
            onToggleStudentView={() => setSimulateStudentView(!simulateStudentView)}
            modeLabel="God Mode Desafio"
          />
        </div>
      )}
      {/* Top Bar: Back, Score & Strikes Display */}
      <div className="w-full flex items-center justify-between gap-3 mb-5">
        <Link
          href={exitHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#9CA3AF] hover:text-white transition-colors group select-none shrink-0"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Desistir</span>
        </Link>

        {/* Score Counter */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[rgba(18,18,24,0.35)] backdrop-blur-md border border-white/[0.08] text-xs font-semibold text-white shadow-sm select-none">
          <Flame className="w-3.5 h-3.5 text-[#EF4444]" />
          <span>{correctCount} acertos</span>
        </div>

        {remainingMs !== null && (
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-mono font-semibold ${
              remainingMs < 10000
                ? 'bg-[#EF4444]/20 border-[#EF4444]/50 text-[#ff8a8e]'
                : 'bg-[rgba(18,18,24,0.35)] border-white/[0.08] text-white'
            }`}
            aria-label="Tempo restante"
          >
            <Clock className="w-3.5 h-3.5 text-[#EF4444]" />
            {Math.ceil(remainingMs / 1000)}s
          </div>
        )}

        {/* 3 Lives / Strikes */}
        <div className="flex items-center gap-1 shrink-0">
          {Array.from({ length: maxErrors }, (_, i) => i + 1).map((strikeIndex) => {
            const isLost = strikeIndex > strikesLeft;
            return (
              <div
                key={strikeIndex}
                className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all ${
                  isLost
                    ? 'bg-white/[0.04] border-white/[0.06] text-white/20'
                    : 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#EF4444]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isLost ? 'opacity-20' : 'fill-current'}`} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Question Header */}
      <div className="flex flex-col items-center justify-center text-center mb-3">
        <span className="text-[#EF4444] text-[13px] sm:text-[14px] font-medium tracking-wide mb-0.5 select-none">
          {challengeTitle}
        </span>
        <h2 className="text-[15px] sm:text-[16px] text-[#9CA3AF] font-sans">
          {currentQuestion?.promptSubtext}
        </h2>
      </div>

      {/* Question Card em Vidro Fosco Translúcido */}
      <div className="w-full rounded-[24px] bg-[rgba(18,18,24,0.22)] backdrop-blur-[24px] saturate-[140%] border border-white/[0.09] shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.14)] p-6 sm:p-8 text-center relative overflow-hidden mb-5">
        {/* Pétalas de fundo */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden>
          <svg
            className="absolute top-4 right-5 w-7 h-7 text-[#EF4444] opacity-20 rotate-45 transform"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
          </svg>
        </div>

        {isAudioOnly ? (
          <div className="relative z-10 flex flex-col items-center justify-center my-3 py-2">
            <button
              type="button"
              onClick={() => currentQuestion?.audioPrompt && playJapaneseText(currentQuestion.audioPrompt)}
              title="Ouvir som"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 flex items-center justify-center text-white shadow-[0_0_30px_rgba(239,68,68,0.55)] transition-all cursor-pointer"
            >
              <Volume2 className="w-9 h-9 sm:w-10 sm:h-10 text-white" />
            </button>
            <span className="mt-3 text-white text-[16px] font-semibold tracking-wide font-sans">
              Ouvir pronúncia
            </span>
            <span className="text-[#9CA3AF] text-xs mt-1 font-sans">
              Toque no botão para escutar o som
            </span>
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center">
            <div className="text-[92px] sm:text-[116px] leading-none font-bold font-sans-jp text-white my-3 select-none tracking-normal drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)]">
              {currentQuestion?.prompt}
            </div>
            {currentQuestion && /[぀-ゟ゠-ヿ]/.test(currentQuestion.prompt) && (
              <button
                type="button"
                onClick={() => playJapaneseText(currentQuestion.prompt)}
                className="mt-1 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-[#D1D5DB] hover:text-white transition-colors cursor-pointer select-none"
                title="Ouvir pronúncia"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>Ouvir som</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Resposta: clicar, escrever ou montar */}
      <div className="w-full">
        {currentQuestion && (
          <QuestionAnswer
            key={currentQuestion.id}
            question={currentQuestion}
            onAnswer={handleAnswer}
            disabled={!!feedback}
            highlight={feedback ? { value: feedback.selected, isCorrect: feedback.isCorrect } : null}
          />
        )}
      </div>
    </div>
  );
}
