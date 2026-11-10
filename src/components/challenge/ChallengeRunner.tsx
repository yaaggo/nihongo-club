'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChallengeClock } from './ChallengeActivityHeader';
import { FocusScreen } from '@/components/ui/FocusScreen';
import { useRestartShortcut } from '@/components/exercises/useRestartShortcut';
import { playSfx } from '@/lib/audio/sfx';
import { useChallengeRun } from './useChallengeRun';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { questionWidthClass } from '@/components/exercises/question-meta';
import { Flame, Heart, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { AdminPenButton } from '../admin/AdminPenButton';
import { ChallengeResult } from './ChallengeResult';

interface ChallengeRunnerProps {
  challengeId: string;
  stageSlug: string;
  challengeTitle: string;
  backHref?: string;
  isAdmin?: boolean;
}

export function ChallengeRunner({ challengeId, stageSlug, challengeTitle, backHref, isAdmin = false }: ChallengeRunnerProps) {
  const exitHref = backHref ?? `/stage/${stageSlug}`;
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const { loading, error, attemptId, currentQuestion, correctCount, incorrectCount,
    maxErrors, timeLimitMs, deadline, feedback, finishedResult, submitting, serverGraded,
    startChallenge, handleAnswer, expire } = useChallengeRun(challengeId);
  // Tecla R: recomeça a partida do zero, durante ou depois dela (não vale dentro de caixas de digitação).
  useRestartShortcut(() => void startChallenge(), !loading);

  // Sons: acerto/erro a cada resposta e o fecho da partida.
  useEffect(() => { if (feedback) playSfx(feedback.isCorrect ? 'correct' : 'wrong'); }, [feedback]);
  // No Modo Tempo o acerto segue direto para a próxima questão, sem "feedback": o som acompanha o contador de acertos.
  const previousCorrect = useRef(0);
  useEffect(() => {
    if (timeLimitMs && correctCount > previousCorrect.current) playSfx('correct');
    previousCorrect.current = correctCount;
  }, [correctCount, timeLimitMs]);
  useEffect(() => {
    if (!finishedResult) return;
    // Modo Tempo: acabar o relógio ou bater o recorde é conquista; errar sem recorde soa como derrota.
    const good = timeLimitMs ? finishedResult.timedOut || finishedResult.isNewRecord : !finishedResult.timedOut && finishedResult.incorrectCount < maxErrors;
    playSfx(good ? 'complete' : 'fail');
  }, [finishedResult, maxErrors, timeLimitMs]);

  async function handleAdminAutoAnswer() {
    if (!attemptId || !currentQuestion) return;
    const questionId = currentQuestion.id;
    try {
      const res = await fetch(`/api/challenges/${challengeId}/admin-solution?attemptId=${attemptId}&questionId=${encodeURIComponent(questionId)}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      if (json.correctAnswer) {
        handleAnswer(json.correctAnswer, questionId);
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
        <p className="text-xs text-[#777980]">Preparando a partida...</p>
      </div>
    );
  }

  if (error) return <div role="alert" className="max-w-md mx-auto py-12 text-center"><p className="text-red-300 mb-4">{error}</p><button className="admin-button" onClick={startChallenge}>Recomeçar desafio</button><Link href={exitHref} className="admin-button ml-2">Voltar</Link></div>;
  if (finishedResult && timeLimitMs) {
    return <ChallengeResult result={finishedResult} challengeTitle={challengeTitle} timeLimitMs={timeLimitMs} exitHref={exitHref} leaderboardHref={`/leaderboard?challenge=${encodeURIComponent(challengeId)}`} onRetry={startChallenge}/>;
  }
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
                <Trophy className="w-3.5 h-3.5 text-[#B83C45]" /> Posição nesta atividade:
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

          <Link href={`/leaderboard?challenge=${encodeURIComponent(challengeId)}`} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#292B30] text-sm text-[#E8E8E8] hover:bg-white/5"><Trophy size={16}/>Ranking</Link>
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

  const lives = (
    <div className="flex items-center gap-1 shrink-0" role="img" aria-label={`${strikesLeft} de ${maxErrors} vidas`}>
      {Array.from({ length: maxErrors }, (_, i) => i + 1).map((strikeIndex) => {
        const isLost = strikeIndex > strikesLeft;
        return <div key={strikeIndex} className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all ${isLost ? 'bg-white/[0.04] border-white/[0.06] text-white/20' : 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#EF4444]'}`}><Heart className={`w-4 h-4 ${isLost ? 'opacity-20' : 'fill-current'}`} /></div>;
      })}
    </div>
  );

  return (
    <FocusScreen
      backHref={exitHref}
      backLabel={backHref ? 'Voltar para o módulo' : 'Voltar para a etapa'}
      value={strikesLeft}
      max={maxErrors}
      progress={!timeLimitMs}
      progressLabel="Vidas restantes"
      center={timeLimitMs ? <ChallengeClock timeLimitMs={timeLimitMs} deadline={deadline} active={!finishedResult && feedback?.isCorrect !== false} onExpire={expire} /> : lives}
      right={<>
        <span className="inline-flex items-center gap-1.5 text-[17px] sm:text-[20px] font-semibold whitespace-nowrap"><Flame className="w-5 h-5 text-[#EF4444]" /><span>{correctCount} acertos</span></span>
        {timeLimitMs ? lives : null}
      </>}
    >
    <div className={`w-full ${questionWidthClass(currentQuestion)} mx-auto px-4 flex flex-col items-center`}>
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
                Auto-responder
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
      {/* Pergunta: padrão único de instrução, cartão e resposta */}
      {submitting && !feedback && <p role="status" className="text-xs text-[#9CA3AF] mb-2">Sincronizando a partida…</p>}
      {currentQuestion && (
        <QuestionStage
          question={currentQuestion}
          serverOnly={serverGraded}
          srTitle={challengeTitle}
          onAnswer={(value) => handleAnswer(value, currentQuestion.id)}
          onIncorrectAttempt={(value) => handleAnswer(value, currentQuestion.id)}
          disabled={submitting || !!feedback}
          highlight={feedback ? { value: feedback.selected, isCorrect: feedback.isCorrect } : null}
        />
      )}
    </div>
    </FocusScreen>
  );
}
