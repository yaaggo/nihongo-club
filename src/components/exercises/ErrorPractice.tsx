'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { isClientAnswerCorrect, revealsTypedAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import { playSfx } from '@/lib/audio/sfx';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { QuestionStage } from './QuestionStage';
import { questionWidthClass } from './question-meta';
import './ErrorPractice.css';

/** Tempo com a alternativa certa em verde na tela depois de um erro (sem relógio correndo, dá para ler com calma). */
const WRONG_CHOICE_MS = 1100;

/**
 * Treino dos erros: repete só as questões que a pessoa errou na última tentativa, sem relógio, ranking nem RP.
 * Nada vai ao servidor: a correção usa os verificadores que as questões já trazem. Quem erra de novo vê a resposta
 * certa e a questão volta para o fim da fila; o treino acaba quando todas foram acertadas uma vez.
 * Tabuleiros (conexões, fios, caça-palavras) só entregam a resposta depois de resolvidos, então contam como feitos.
 */
export function ErrorPractice({ questions, activityTitle, journeyHref, onRetry }: {
  questions: ClientQuestion[]; activityTitle: string; journeyHref: string; onRetry: () => void;
}) {
  const total = questions.length;
  const [queue, setQueue] = useState(questions);
  const [turn, setTurn] = useState(0);
  const [feedback, setFeedback] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const [invalid, setInvalid] = useState(false);
  const locked = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const skipReveal = useRef<(() => void) | null>(null);
  const current = queue[0];
  const done = total - queue.length;

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  useEffect(() => { if (!current) playSfx('complete'); }, [current]);

  function answer(value: string) {
    if (!current || locked.current) return;
    locked.current = true;
    const board = current.format === 'connections' || !!current.wordSearch;
    const correct = board || (isClientAnswerCorrect(current.format, value, current.acceptedHashes, current.connections) ?? true);
    playSfx(correct ? 'correct' : 'wrong');
    if (!board) setFeedback({ value, isCorrect: correct });
    if (!correct) setInvalid(true);
    const delay = board ? 0 : correct ? 300 : revealsTypedAnswer(current) ? TYPED_REVEAL_MS : WRONG_CHOICE_MS;
    const advance = () => {
      clearTimeout(timer);
      skipReveal.current = null;
      locked.current = false;
      setFeedback(null);
      setInvalid(false);
      setTurn((n) => n + 1);
      setQueue((items) => (correct ? items.slice(1) : [...items.slice(1), items[0]]));
    };
    const timer = setTimeout(advance, delay);
    timers.current.push(timer);
    skipReveal.current = !correct && revealsTypedAnswer(current) ? advance : null;
  }

  const heading = <h1 className="error-practice-title"><span>Treino dos erros</span><span aria-hidden="true">·</span><strong>{activityTitle}</strong></h1>;

  if (!current) return <FocusScreen backHref={journeyHref} backLabel="Voltar à jornada" value={total} max={total} progressLabel="Progresso do treino" center={heading}>
    <section className="error-practice-done" aria-labelledby="error-practice-done-title">
      <span className="error-practice-icon"><Check aria-hidden="true" /></span>
      <p className="error-practice-eyebrow" lang="ja">復習完了</p>
      <h2 id="error-practice-done-title">Erros revisados!</h2>
      <p className="error-practice-description">{total === 1 ? 'Você acertou a questão que tinha errado.' : `Você acertou as ${total} questões que tinha errado.`} O treino não vale tempo nem RP: agora é só refazer <strong>{activityTitle}</strong>.</p>
      <div className="error-practice-actions">
        <button type="button" onClick={onRetry}><RotateCcw size={18} />Tentar o exercício de novo</button>
        <Link href={journeyHref}><ArrowLeft size={18} />Voltar à jornada</Link>
      </div>
    </section>
  </FocusScreen>;

  return <FocusScreen backHref={journeyHref} backLabel="Voltar à jornada" value={done} max={total} progressLabel="Progresso do treino" center={heading}
    right={<FocusCounter current={Math.min(total, done + 1)} total={total} />}>
    <div className={`w-full ${questionWidthClass(current)} mx-auto px-4 flex flex-col items-center`}>
      <QuestionStage key={`${current.id}-${turn}`} question={current} srTitle={`Treino dos erros de ${activityTitle}`} studyAid invalid={invalid}
        onAnswer={answer}
        onIncorrectAttempt={() => { playSfx('wrong'); setInvalid(true); timers.current.push(setTimeout(() => setInvalid(false), 650)); }}
        disabled={feedback !== null} highlight={feedback} onSkipReveal={() => skipReveal.current?.()} />
    </div>
  </FocusScreen>;
}
