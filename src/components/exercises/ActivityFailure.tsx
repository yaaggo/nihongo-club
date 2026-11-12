'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, BookOpen, Check, RotateCcw, Target, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { playSfx } from '@/lib/audio/sfx';
import type { ActivityCompletion } from '@/lib/journey/completion';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { readConnections } from '@/lib/exercises/connections';
import './ActivityFailure.css';

export interface ExerciseFeedback { questionId: string; prompt: string; selected: string; correct: string; isCorrect: boolean }

function displayAnswer(value: string, question?: ClientQuestion) {
  if (question?.format !== 'connections') return value;
  const pairs = readConnections(value);
  if (!pairs) return value === 'Não respondido' ? value : 'Resposta indisponível';
  return pairs.map(pair => pair.map(id => question.connections?.tiles.find(tile => tile.id === id)?.text ?? '?').join(' ↔ ')).join(' · ');
}

export function ActivityFailure({ activityTitle, completion, feedback, questions, incorrect, correct, journeyHref, onRetry, onPractice, finalRequirement = null }: {
  activityTitle: string; completion: ActivityCompletion | null; feedback: ExerciseFeedback[]; questions: ClientQuestion[];
  incorrect: number; correct: number; journeyHref: string; onRetry: () => void;
  /** Abre o treino só com as questões erradas (sem tempo nem RP). Sem isto o botão não aparece. */
  onPractice?: () => void;
  /** No desafio final a aprovação é por porcentagem (não 100%). */
  finalRequirement?: { percent: number; minCorrect: number } | null;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  useEffect(() => { playSfx('fail'); }, []);
  useLayoutEffect(() => {
    const viewport = viewportRef.current, content = contentRef.current;
    if (!viewport || !content) return;
    let frame = 0;
    function fit() {
      if (!viewport || !content) return;
      const parentPadding = parseFloat(getComputedStyle(viewport.parentElement ?? viewport).paddingTop) || 0;
      viewport.style.marginTop = `${-Math.min(20, parentPadding)}px`;
      if (window.innerWidth <= 700) {
        viewport.style.height = 'auto';
        viewport.style.setProperty('--failure-scale', '1');
        return;
      }
      let bottomSpace = 8;
      for (let parent = viewport.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        bottomSpace += (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.marginBottom) || 0);
      }
      const height = Math.max(1, window.innerHeight - viewport.getBoundingClientRect().top - bottomSpace);
      viewport.style.height = `${height}px`;
      const scale = Math.min(1, height / Math.max(1, content.offsetHeight), viewport.clientWidth / Math.max(1, content.offsetWidth));
      viewport.style.setProperty('--failure-scale', String(scale));
      viewport.style.setProperty('--failure-center-y', `${content.offsetHeight * scale / 2}px`);
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(content); observer?.observe(viewport);
    window.addEventListener('resize', schedule);
    return () => { observer?.disconnect(); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  }, []);
  const errors = feedback.filter(item => !item.isCorrect);
  const steps = completion?.steps ?? [];
  const completed = steps.filter(step => step.completed).length;
  const current = steps.find(step => step.key === completion?.stepKey);
  const repeated = current?.wasCompleted ?? false;
  const journeyStyle = { '--failure-step-count': Math.max(steps.length, 1) } as CSSProperties;
  return <div ref={viewportRef} className="failure-viewport"><section ref={contentRef} className="activity-failure" aria-labelledby="failure-title">
    <header className="failure-heading">
      <p className="failure-japanese" lang="ja">残念<span>！</span></p>
      <h1 id="failure-title">Exercício não concluído</h1>
      <p>{repeated ? <>Esta tentativa de <strong>{activityTitle}</strong> teve erros. Seu progresso anterior continua salvo.</> : finalRequirement ? <>Você precisa de pelo menos <strong>{finalRequirement.percent}% de acerto</strong> ({finalRequirement.minCorrect} acertos) em <strong>{activityTitle}</strong> para avançar.</> : <>Você precisa acertar todas as questões de <strong>{activityTitle}</strong> para avançar.</>}</p>
    </header>
    <div className="failure-badge"><Image src="/images/activity-failure.webp" alt="" fill sizes="(max-width: 700px) 220px, 280px" priority /></div>
    <div className="failure-panel failure-result">
      <h2><AlertCircle size={20} aria-hidden="true"/> Resultado do exercício</h2>
      <div className="failure-result-grid">
        <div className="failure-result-count"><span className="failure-result-icon"><X size={23}/></span><div><strong>{incorrect} {incorrect === 1 ? 'erro' : 'erros'}</strong><p>em {correct + incorrect} questões</p></div></div>
        <div className="failure-progress">
          <div className="failure-progress-label"><span>Progresso do módulo</span>{steps.length > 0 && <strong>{completed} / {steps.length}</strong>}</div>
          {steps.length > 0 ? <div className="failure-track" role="progressbar" aria-label="Progresso do módulo" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed}><span style={{ width: `${completed / steps.length * 100}%` }}/></div> : <p>Progresso indisponível no momento.</p>}
          <p>{repeated ? 'Seu progresso anterior continua salvo.' : 'Nenhuma etapa avançou nesta tentativa.'}</p>
        </div>
        <div className="failure-reward"><strong>+0 RP</strong><span>{repeated ? 'Recompensas anteriores preservadas' : 'Nenhum RP recebido nesta tentativa'}</span></div>
      </div>
    </div>
    <div className="failure-panel failure-history">
      <div className="failure-panel-heading"><h2><BookOpen size={20} aria-hidden="true"/> Histórico de erros</h2><span>Deslize para ver todos</span></div>
      {errors.length ? <ul className="failure-error-list" tabIndex={0} aria-label="Questões respondidas incorretamente">{errors.map((item, index) => {
        const question = questions.find(q => q.id === item.questionId);
        return <li className="failure-error" key={item.questionId}><span className="failure-error-icon"><X size={16}/></span><div>
          <small>Questão {questions.findIndex(q => q.id === item.questionId) >= 0 ? questions.findIndex(q => q.id === item.questionId) + 1 : index + 1}</small>
          <strong>{item.prompt || 'Questão de áudio'}</strong><p>Sua resposta: <span>{displayAnswer(item.selected, question)}</span></p><p>Resposta correta: <span>{displayAnswer(item.correct, question)}</span></p>
        </div></li>;
      })}</ul> : <p className="failure-empty">Os detalhes dos erros não estão disponíveis nesta tentativa.</p>}
    </div>
    {steps.length > 0 && <div className="failure-panel failure-journey"><p className="failure-journey-caption">Sua jornada permanece como estava</p><div className="failure-journey-scroll"><ol style={journeyStyle} aria-label="Etapas do módulo">{steps.map((step, index) => <li key={step.key} className={`${step.completed ? 'is-done' : ''} ${step.key === completion?.stepKey ? 'is-attempted' : ''}`} aria-current={step.key === completion?.stepKey ? 'step' : undefined}>
      <span className="failure-node">{step.completed ? <Check size={16}/> : step.key === completion?.stepKey ? <X size={16}/> : index + 1}</span><span>{step.title}</span><small>{step.key === completion?.stepKey && !step.completed ? `0${step.reward ? ` / ${step.reward}` : ''} RP nesta tentativa` : step.completed ? 'Concluída' : step.reward ? `+${step.reward} RP` : '—'}</small>
    </li>)}</ol></div></div>}
    <div className="failure-actions" data-count={onPractice ? 3 : undefined}><button type="button" onClick={onRetry}><RotateCcw size={18}/>Tentar novamente</button>{onPractice && <button type="button" className="failure-practice" onClick={onPractice}><Target size={18}/>Treinar meus erros</button>}<Link href={journeyHref}><ArrowLeft size={18}/>Voltar à jornada</Link></div>
  </section></div>;
}
