'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Check, Clock3, RotateCw, Sparkles, Target } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { isClientAnswerCorrect, revealsTypedAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import { playSfx } from '@/lib/audio/sfx';
import { questionWidthClass } from '@/components/exercises/question-meta';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import './ReviewRunner.css';

type Result = { mode: 'short' | 'full'; passed: boolean; correct_answers: number; total: number; restored_rp: number };
export function ReviewRunner({ moduleId, title }: { moduleId: string; title: string }) {
  const [questions, setQuestions] = useState<ClientQuestion[]>([]), [attemptId, setAttemptId] = useState(''), [mode, setMode] = useState<'short' | 'full'>('short');
  const [answers, setAnswers] = useState<{ questionId: string; selectedOption: string }[]>([]), [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true), [started, setStarted] = useState(false), [submitting, setSubmitting] = useState(false), [error, setError] = useState<string | null>(null), [reload, setReload] = useState(0);
  const [feedback, setFeedback] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const [invalid, setInvalid] = useState(false);
  const sending = useRef(false), locked = useRef(false), boardMistake = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const skipReveal = useRef<(() => void) | null>(null);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reviews/${encodeURIComponent(moduleId)}/start`, { method: 'POST', signal: controller.signal })
      .then(async res => { const data = await res.json(); if (!res.ok) throw new Error(data.error); setAttemptId(data.attemptId); setMode(data.mode); setQuestions(data.questions); setLoading(false); })
      .catch(err => { if (!controller.signal.aborted) { setError(err.message); setLoading(false); } });
    return () => controller.abort();
  }, [moduleId, reload]);
  async function submit(completed = answers) {
    if (sending.current) return;
    sending.current = true; setSubmitting(true); setError(null);
    try {
      const res = await fetch('/api/reviews/finish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ attemptId, answers: completed }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error);
      setResult(data);
      window.dispatchEvent(new Event('nihongo:review-check'));
      window.dispatchEvent(new Event('nihongo:rank-check'));
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível registrar a revisão.'); }
    finally { sending.current = false; setSubmitting(false); }
  }
  function answer(value: string) {
    if (sending.current || locked.current || answers.length >= questions.length) return;
    locked.current = true;
    const asked = questions[answers.length];
    const correct = isClientAnswerCorrect(asked.format, value, asked.acceptedHashes, asked.connections);
    // Tabuleiros já apresentam o erro ao tentar refazer; a primeira tentativa continua sendo a resposta oficial.
    if (boardMistake.current) playSfx('correct');
    else if (correct !== undefined) playSfx(correct ? 'correct' : 'wrong');
    if (correct !== undefined && asked.format !== 'connections' && !asked.wordSearch) setFeedback({ value, isCorrect: correct });
    if (correct === false && asked.format !== 'connections') setInvalid(true);
    const completed = [...answers, { questionId: asked.id, selectedOption: value }];
    const delay = asked.format === 'connections' || asked.wordSearch || correct === undefined ? 0 : correct ? 300 : revealsTypedAnswer(asked) ? TYPED_REVEAL_MS : 750;
    const advance = () => {
      clearTimeout(timer); skipReveal.current = null;
      setFeedback(null); setInvalid(false); boardMistake.current = false; locked.current = false;
      setAnswers(completed); if (completed.length === questions.length) void submit(completed);
    };
    const timer = setTimeout(advance, delay);
    timers.current.push(timer);
    // Erro de digitação com o gabarito na tela: Enter segue sem esperar o tempo de leitura.
    skipReveal.current = correct === false && revealsTypedAnswer(asked) ? advance : null;
  }
  function restart() { timers.current.forEach(clearTimeout); timers.current = []; skipReveal.current = null; locked.current = false; boardMistake.current = false; setResult(null); setAnswers([]); setQuestions([]); setAttemptId(''); setStarted(false); setLoading(true); setError(null); setReload(n => n + 1); }
  const current = questions[answers.length];
  const heading = <h1 className="review-focus-title"><span>{mode === 'full' ? 'Recuperação' : 'Revisão'}</span><span aria-hidden="true">·</span><strong>{title}</strong></h1>;
  if (started && !result && current) return <FocusScreen backHref="/stage/hiragana" backLabel="Voltar aos módulos" value={answers.length + 1} max={questions.length} progressLabel="Progresso da revisão" center={heading} right={<FocusCounter current={answers.length + 1} total={questions.length} />}>
    <div className={`review-question w-full ${questionWidthClass(current)} mx-auto px-4 flex flex-col items-center`}>
      {error && <div className="review-error w-full" role="alert"><AlertCircle size={18} />{error}</div>}
      <QuestionStage question={current} onAnswer={answer} onIncorrectAttempt={() => { boardMistake.current = true; playSfx('wrong'); setInvalid(true); timers.current.push(setTimeout(() => setInvalid(false), 650)); }} disabled={submitting || feedback !== null} highlight={feedback} invalid={invalid} onSkipReveal={() => skipReveal.current?.()} />
    </div>
  </FocusScreen>;
  const waitingForSubmit = started && !result && answers.length === questions.length && !!attemptId;
  return <FocusScreen backHref="/stage/hiragana" backLabel="Voltar aos módulos" value={result ? questions.length : 0} max={questions.length} progressLabel="Progresso da revisão" center={heading}>
    <section className="review-summary" aria-labelledby="review-summary-title">
      {loading ? <><span className="review-summary-icon"><RotateCw className="review-spin" aria-hidden="true" /></span><p className="review-eyebrow">REVISÃO</p><h2 id="review-summary-title" role="status">Preparando sua revisão…</h2></>
      : result ? <>
        <span className={`review-summary-icon ${result.passed ? 'is-success' : ''}`}>{result.passed ? <Check aria-hidden="true" /> : <RotateCw aria-hidden="true" />}</span>
        <p className="review-eyebrow">{result.passed ? 'REVISÃO CONCLUÍDA' : 'CONTINUE PRATICANDO'}</p>
        <h2 id="review-summary-title">{result.passed ? 'Conteúdo em dia!' : result.mode === 'short' ? 'Vamos reforçar esse conteúdo.' : 'Continue praticando.'}</h2>
        <p className="review-summary-description">{result.passed ? `${result.restored_rp} RP recuperados. O próximo intervalo aumentou em 12 horas.` : result.mode === 'short' ? 'Os 35 RP do desafio final e os 20 RP de conclusão estão suspensos. Passe no teste completo com 100% de acertos para recuperar os 55 RP.' : 'Os 55 RP continuam suspensos. Você pode tentar novamente. Seu progresso e os módulos seguintes permanecem liberados.'}</p>
        <div className="review-summary-stats"><div><Target aria-hidden="true" /><span>Acertos<strong>{result.correct_answers} / {result.total}</strong></span></div><div><Sparkles aria-hidden="true" /><span>Precisão<strong>{result.total ? Math.round(result.correct_answers / result.total * 100) : 0}%</strong></span></div></div>
        <div className="review-summary-actions">{!result.passed && <button type="button" onClick={restart} className="review-primary"><RotateCw size={18} />{result.mode === 'short' ? 'Fazer teste completo' : 'Tentar novamente'}</button>}<Link href="/stage/hiragana" className={result.passed ? 'review-primary' : 'review-secondary'}>Voltar aos módulos <ArrowRight size={18} /></Link></div>
      </> : waitingForSubmit ? <><span className="review-summary-icon"><RotateCw className={submitting ? 'review-spin' : ''} aria-hidden="true" /></span><p className="review-eyebrow">REVISÃO</p><h2 id="review-summary-title">{submitting ? 'Conferindo suas respostas…' : 'Não foi possível concluir'}</h2>{!submitting && <button type="button" className="review-primary" onClick={() => void submit()}>Reenviar resultado</button>}</>
      : error ? <><span className="review-summary-icon"><AlertCircle aria-hidden="true" /></span><h2 id="review-summary-title">Não foi possível preparar a revisão</h2><button type="button" className="review-primary" onClick={restart}>Tentar novamente</button></>
      : <><span className="review-summary-icon"><RotateCw aria-hidden="true" /></span><p className="review-eyebrow">{mode === 'full' ? 'TESTE COMPLETO' : 'REVISÃO DE MEMORIZAÇÃO'}</p><h2 id="review-summary-title">Vamos revisar {title}?</h2><p className="review-summary-description">{mode === 'full' ? 'Acerte todas as questões para recuperar os 55 RP.' : 'Relembre o que aprendeu e recupere seus pontos.'}</p>
        <div className="review-summary-stats"><div><Target aria-hidden="true" /><span>Para passar<strong>{mode === 'full' ? '100%' : '80%'} de acerto</strong></span></div><div><Clock3 aria-hidden="true" /><span>Questões<strong>{questions.length} {questions.length === 1 ? 'questão' : 'questões'}</strong></span></div></div>
        <button type="button" className="review-primary" onClick={() => setStarted(true)}>Começar revisão <ArrowRight size={18} /></button></>}
      {error && <div className="review-error" role="alert"><AlertCircle size={18} />{error}</div>}
    </section>
  </FocusScreen>;
}
