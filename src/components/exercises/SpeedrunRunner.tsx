'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { isClientAnswerCorrect, revealsTypedAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import { formatSeconds } from '@/lib/exercises/format-duration';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { useRestartShortcut } from './useRestartShortcut';
import { playSfx } from '@/lib/audio/sfx';
import { ActivityCelebration } from '@/components/completion/ActivityCelebration';
import { ActivityFailure, type ExerciseFeedback } from './ActivityFailure';
import { ErrorPractice } from './ErrorPractice';
import { ExercisePerformance } from './ExercisePerformance';
import type { ActivityCompletion } from '@/lib/journey/completion';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { questionWidthClass } from '@/components/exercises/question-meta';
import { ClientQuestion } from '@/lib/exercises/generator';
import { X } from 'lucide-react';
import { AdminPenButton } from '../admin/AdminPenButton';

interface SpeedrunRunnerProps {
  exerciseId: string;
  stageSlug: string;
  exerciseTitle: string;
  backHref?: string;
  isAdmin?: boolean;
  moduleCharacter?: string;
}

interface SubmittedAnswer {
  questionId: string;
  selectedOption: string;
}

interface AttemptResult {
  duration_ms: number | null;
  correct_answers: number;
  incorrect_answers: number;
  completed_at: string;
}

export function SpeedrunRunner({ exerciseId, stageSlug, exerciseTitle, backHref, isAdmin = false, moduleCharacter }: SpeedrunRunnerProps) {
  const exitHref = backHref ?? `/stage/${stageSlug}`;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<SubmittedAnswer[]>([]);
  // Ranqueado: a correção aparece na hora (no aparelho) e cada resposta segue para o servidor
  // numa fila em segundo plano, sem esperar a rede. O servidor corrige de novo e é quem vale.
  const [serverGraded, setServerGraded] = useState(false);
  const unsentAnswers = useRef<SubmittedAnswer[]>([]);
  const flushing = useRef<Promise<boolean> | null>(null);

  // Timer states
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  // Cada recomeço (botão ou tecla R) abre uma nova corrida: respostas e temporizadores da anterior são descartados.
  const runRef = useRef(0);
  const pendingTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  // Erro de digitação com o gabarito na tela: Enter chama isto para seguir sem esperar o tempo de leitura.
  const skipReveal = useRef<(() => void) | null>(null);
  // Treino dos erros: as questões erradas da última tentativa, repetidas sem valer tempo nem RP.
  const [practice, setPractice] = useState<ClientQuestion[] | null>(null);

  // Result modal
  const [submitting, setSubmitting] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [completionReceipt, setCompletionReceipt] = useState<ActivityCompletion | null>(null);
  const [feedback, setFeedback] = useState<ExerciseFeedback[]>([]);
  const [leaderboardBestMs, setLeaderboardBestMs] = useState<number | null>(null);
  const [isNewPersonalBest, setIsNewPersonalBest] = useState(false);
  const [rankPosition, setRankPosition] = useState<number | null>(null);
  // Aprovação e regra do desafio final (90%), vindas do servidor; o ranking de tempo segue exigindo 100%.
  const [passed, setPassed] = useState<boolean | null>(null);
  const [qualifiesForRanking, setQualifiesForRanking] = useState(true);
  const [finalRequirement, setFinalRequirement] = useState<{ percent: number; minCorrect: number } | null>(null);

  // Immediate selection feedback & minimalist error alerts
  const [selectedFeedback, setSelectedFeedback] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const [showErrorNotice, setShowErrorNotice] = useState(false);
  const [errorCount, setErrorCount] = useState(0);

  // Start exercise session
  const startSession = useCallback(async () => {
    const run = ++runRef.current;
    unsentAnswers.current = [];
    flushing.current = null;
    pendingTimers.current.forEach((timer) => clearTimeout(timer));
    pendingTimers.current.clear();
    skipReveal.current = null;
    setPractice(null);
    setLoading(true);
    setError(null);
    setResult(null);
    setPassed(null);
    setFinalRequirement(null);
    setCompletionReceipt(null);
    setFeedback([]);
    setCurrentIndex(0);
    setAnswers([]);
    setElapsedMs(0);
    setIsRunning(false);
    setSelectedFeedback(null);
    setShowErrorNotice(false);
    setErrorCount(0);

    try {
      const res = await fetch(`/api/exercises/${exerciseId}/start`, {
        method: 'POST',
      });
      const data = await res.json();
      if (run !== runRef.current) return; // recomeçou enquanto carregava
      if (!res.ok) {
        setError(data.error || 'Erro ao carregar o exercício.');
        setLoading(false);
        return;
      }

      setAttemptId(data.attemptId);
      setServerGraded(data.competitive===true);
      setQuestions(data.questions);
      setLoading(false);
      setStartTime(performance.now());
      setIsRunning(true);
    } catch {
      if (run !== runRef.current) return;
      setError('Falha de conexão com o servidor.');
      setLoading(false);
    }
  }, [exerciseId]);

  // Tecla R: volta ao começo, como se tivesse acabado de abrir o exercício (não vale dentro de caixas de digitação).
  useRestartShortcut(() => void startSession(), !loading && !practice);

  useEffect(() => {
    const kickoff = setTimeout(() => void startSession(), 0);
    return () => {
      clearTimeout(kickoff);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startSession]);

  // Stopwatch loop
  useEffect(() => {
    if (isRunning && startTime !== null) {
      timerRef.current = setInterval(() => {
        setElapsedMs(performance.now() - startTime);
      }, 30);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, startTime]);

  /** Envia as respostas pendentes em ordem; tenta de novo falhas de rede. */
  const flushAnswers = useCallback((): Promise<boolean> => {
    if (flushing.current) return flushing.current;
    const run = runRef.current;
    const task = (async () => {
      while (unsentAnswers.current.length && run === runRef.current) {
        const next = unsentAnswers.current[0];
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok; attempt++) {
          try {
            const response = await fetch(`/api/exercises/${exerciseId}/answer`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ attemptId, questionId: next.questionId, selectedOption: next.selectedOption }),
              keepalive: true,
              signal: AbortSignal.timeout(8000),
            });
            ok = response.ok;
            if (!ok && response.status < 500 && response.status !== 429) break;
          } catch { /* rede instável: tenta de novo */ }
        }
        if (!ok) return false;
        if (run === runRef.current && unsentAnswers.current[0] === next) unsentAnswers.current.shift();
      }
      return true;
    })().finally(() => { if (flushing.current === task) flushing.current = null; });
    flushing.current = task;
    return task;
  }, [attemptId, exerciseId]);

  // Finish submission to server
  const finishExercise = useCallback(
    async (completedAnswers: SubmittedAnswer[]) => {
      if (!attemptId) return;
      const run = runRef.current;
      setIsRunning(false);
      setSubmitting(true);

      try {
        while (serverGraded && unsentAnswers.current.length) {
          const sent = await flushAnswers();
          if (run !== runRef.current) return;
          if (!sent) {
            setError('Não foi possível enviar suas respostas. Verifique a conexão e reenvie.');
            setSubmitting(false);
            return;
          }
        }
        const res = await fetch(`/api/exercises/${exerciseId}/finish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attemptId,
            answers: completedAnswers,
          }),
        });

        const data = await res.json();
        if (run !== runRef.current) return; // a pessoa recomeçou: esta tentativa foi esquecida
        if (!res.ok) {
          setError(data.error || 'Erro ao registrar finalização.');
          setSubmitting(false);
          return;
        }

        setCompletionReceipt(data.completion ?? null);
        setFeedback(data.feedback ?? []);
        setResult(data.attempt);
        setLeaderboardBestMs(data.leaderboardBestMs ?? null);
        setIsNewPersonalBest(data.isNewPersonalBest);
        setRankPosition(data.rankPosition);
        setPassed(typeof data.passed === 'boolean' ? data.passed : null);
        setQualifiesForRanking(data.qualifiesForLeaderboard !== false);
        setFinalRequirement(data.finalRequirement ?? null);
        setSubmitting(false);
      } catch {
        if (run !== runRef.current) return;
        setError('Erro ao enviar respostas para o servidor.');
        setSubmitting(false);
      }
    },
    [attemptId, exerciseId, serverGraded, flushAnswers]
  );

  function handleSelectOption(option: string) {
    if (selectedFeedback || submitting || !isRunning || startTime === null) return;

    const currentQ = questions[currentIndex];
    const isLastQuestion = currentIndex === questions.length - 1;
    if (isLastQuestion) {
      setElapsedMs(performance.now() - startTime);
      setIsRunning(false);
    }
    const isCorrect = isClientAnswerCorrect(currentQ.format, option, currentQ.acceptedHashes, currentQ.connections) ?? true;
    if (serverGraded) {
      unsentAnswers.current.push({ questionId: currentQ.id, selectedOption: option });
      void flushAnswers();
    }

    setSelectedFeedback({ value: option, isCorrect });
    playSfx(isCorrect ? 'correct' : 'wrong');
    const newAnswers = [...answers, { questionId: currentQ.id, selectedOption: option }];
    setAnswers(newAnswers);

    if (!isCorrect && currentQ.format !== 'connections') {
      setErrorCount((prev) => prev + 1);
      setShowErrorNotice(true);
    }

    // Se acertar: transição ágil (180ms) sem travar a velocidade.
    // Se errar: pausa de 650ms para aviso minimalista e percepção clara do erro.
    // Errou uma digitação: tempo para ler o que escreveu e a resposta certa.
    const delay = isCorrect ? 180 : revealsTypedAnswer(currentQ) ? TYPED_REVEAL_MS : 650;

    const advance = () => {
      clearTimeout(timer);
      pendingTimers.current.delete(timer);
      skipReveal.current = null;
      setSelectedFeedback(null);
      setShowErrorNotice(false);
      if (isLastQuestion) {
        finishExercise(newAnswers);
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    };
    const timer = setTimeout(advance, delay);
    pendingTimers.current.add(timer);
    skipReveal.current = !isCorrect && revealsTypedAnswer(currentQ) ? advance : null;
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
          onClick={() => { setError(null); if (attemptId && answers.length === questions.length && questions.length > 0) void finishExercise(answers); else void startSession(); }}
          className="px-4 py-2 bg-[#151619] border border-[#292B30] text-sm text-[#E8E8E8] rounded-xl hover:bg-[#1D1F23]"
        >
          {attemptId && answers.length === questions.length && questions.length > 0 ? 'Reenviar resultado' : 'Tentar novamente'}
        </button>
      </div>
    );
  }

  if (result && (passed ?? (result.incorrect_answers === 0 && result.correct_answers > 0))) {
    return <ActivityCelebration completion={completionReceipt} title="Exercício concluído!" activityTitle={exerciseTitle}
      character={moduleCharacter} journeyHref={exitHref}
      performance={<ExercisePerformance
        timeMs={result.duration_ms}
        correct={result.correct_answers}
        total={result.correct_answers + result.incorrect_answers}
        personalRecord={isNewPersonalBest}
        rank={rankPosition ?? null}
        leaderboardBestMs={leaderboardBestMs}
        rankingHref={`/leaderboard?exercise=${encodeURIComponent(exerciseId)}`}
      />}>
      {!qualifiesForRanking && <span>Você passou! O ranking de tempo só aceita tentativas com <strong>100% de acerto</strong>.</span>}
    </ActivityCelebration>;
  }

  if (result && practice) {
    return <ErrorPractice questions={practice} activityTitle={exerciseTitle} journeyHref={exitHref} onRetry={() => void startSession()} />;
  }

  if (result) {
    const missed = questions.filter((q) => feedback.some((item) => item.questionId === q.id && !item.isCorrect));
    return <ActivityFailure activityTitle={exerciseTitle} completion={completionReceipt} feedback={feedback} questions={questions}
      incorrect={result.incorrect_answers} correct={result.correct_answers} journeyHref={exitHref} onRetry={startSession} finalRequirement={finalRequirement}
      onPractice={missed.length ? () => setPractice(missed) : undefined}/>;
  }

  const currentQ = questions[currentIndex];

  return (
    <FocusScreen
      backHref={exitHref}
      backLabel={backHref ? 'Voltar para o módulo' : 'Voltar para a etapa'}
      value={currentIndex + 1}
      max={questions.length}
      progressLabel="Progresso das questões"
      center={<span className="font-mono font-semibold tabular-nums text-[26px] sm:text-[34px] tracking-tight" aria-label="Tempo decorrido">{formatSeconds(elapsedMs)}</span>}
      right={<>
        {errorCount > 0 && (
          <span className="inline-flex items-center gap-1 font-mono text-xs sm:text-sm px-2.5 py-1 rounded-full bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#ff8a8e] animate-in fade-in">
            <X size={13} /> {errorCount}<span className="hidden sm:inline">{errorCount === 1 ? ' erro' : ' erros'}</span>
          </span>
        )}
        <FocusCounter current={currentIndex + 1} total={questions.length} />
      </>}
    >
    <div className={`w-full ${questionWidthClass(currentQ)} mx-auto px-4 flex flex-col items-center`}>
      {/* Sem aviso no topo: o próprio feedback da questão (vermelho/verde) já mostra se acertou. */}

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
                Auto-responder
              </button>
              <button
                type="button"
                onClick={handleAdminSkip}
                disabled={submitting}
                className="px-3 py-1 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-bold text-xs shadow-md transition-all active:scale-95"
                title="Pular com tempo recorde"
              >
                Pular Exercício (100%)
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

      {/* Pergunta: padrão único de instrução, cartão e resposta */}
      {currentQ && (
        <QuestionStage
          question={currentQ}
          srTitle={exerciseTitle}
          invalid={showErrorNotice}
          onAnswer={handleSelectOption}
          onIncorrectAttempt={() => {
            setErrorCount((count) => count + 1);
            setShowErrorNotice(true);
            setTimeout(() => setShowErrorNotice(false), 650);
          }}
          disabled={!!selectedFeedback || submitting}
          highlight={selectedFeedback}
          onSkipReveal={() => skipReveal.current?.()}
        />
      )}
    </div>
    </FocusScreen>
  );
}
