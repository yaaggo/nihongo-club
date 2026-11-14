'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Check, ListX, RotateCcw, Target, X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { playSfx } from '@/lib/audio/sfx';
import type { ActivityCompletion } from '@/lib/journey/completion';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { readConnections } from '@/lib/exercises/connections';
import { useCompletionFit } from '@/components/completion/use-completion-fit';
import './ActivityFailure.css';

export interface ExerciseFeedback { questionId: string; prompt: string; selected: string; correct: string; isCorrect: boolean }

function displayAnswer(value: string, question?: ClientQuestion) {
  if (question?.format !== 'connections') return value;
  const pairs = readConnections(value);
  if (!pairs) return value === 'Não respondido' ? value : 'Resposta indisponível';
  return pairs.map(pair => pair.map(id => question.connections?.tiles.find(tile => tile.id === id)?.text ?? '?').join(' ↔ ')).join(' · ');
}

/** Tela de resultado quando a atividade não é aprovada. Mesmo enquadramento e cartões neutros da `ActivityCelebration`; o vermelho fica só nos destaques. */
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
  useCompletionFit(viewportRef, contentRef);
  const errors = feedback.filter(item => !item.isCorrect);
  const steps = completion?.steps ?? [];
  const completed = steps.filter(step => step.completed).length;
  const current = steps.find(step => step.key === completion?.stepKey);
  const repeated = current?.wasCompleted ?? false;
  const total = correct + incorrect;
  const journeyStyle = { '--failure-step-count': Math.max(steps.length, 1) } as CSSProperties;
  const questionNumber = (id: string, fallback: number) => { const index = questions.findIndex(q => q.id === id); return index >= 0 ? index + 1 : fallback + 1; };
  return <div ref={viewportRef} className="failure-viewport"><section ref={contentRef} className="activity-failure" aria-labelledby="failure-title">
    <header className="failure-heading">
      <p className="failure-japanese" lang="ja">残念</p>
      <h1 id="failure-title">Exercício não concluído</h1>
      <p>{repeated ? <>Esta tentativa de <strong>{activityTitle}</strong> teve erros, mas o que você já tinha conquistado continua salvo.</> : finalRequirement ? <>Para avançar, acerte pelo menos <strong>{finalRequirement.percent}%</strong> ({finalRequirement.minCorrect} de {total}) em <strong>{activityTitle}</strong>.</> : <>Para avançar, acerte <strong>todas as questões</strong> de <strong>{activityTitle}</strong>.</>}</p>
    </header>
    <div className="failure-badge"><Image src="/images/activity-failure.webp" alt="" fill sizes="200px" priority /></div>

    <div className="failure-card failure-summary">
      <div className="failure-stat">
        <span className="failure-stat-icon"><X size={20} strokeWidth={2.6}/></span>
        <div><strong>{incorrect} {incorrect === 1 ? 'erro' : 'erros'}</strong><p>{correct} de {total} {total === 1 ? 'acerto' : 'acertos'}</p></div>
      </div>
      <div className="failure-stat failure-progress">
        <div className="failure-progress-label"><span>Progresso do módulo</span>{steps.length > 0 && <strong>{completed} / {steps.length}</strong>}</div>
        {steps.length > 0 ? <div className="failure-track" role="progressbar" aria-label="Progresso do módulo" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed}><span style={{ width: `${completed / steps.length * 100}%` }}/></div> : <p>Progresso indisponível no momento.</p>}
        <p>{repeated ? 'Seu progresso anterior continua salvo.' : 'Nenhuma etapa avançou nesta tentativa.'}</p>
      </div>
      <div className="failure-stat failure-reward"><div><strong>+0 RP</strong><p>{repeated ? 'Recompensas anteriores preservadas' : 'Nenhum RP recebido nesta tentativa'}</p></div></div>
    </div>

    <div className="failure-card failure-history">
      <h2><ListX size={19} aria-hidden="true"/> Questões que você errou{errors.length > 0 && <span className="failure-count">{errors.length}</span>}</h2>
      {errors.length ? <ul className="failure-error-list" tabIndex={0} aria-label="Questões respondidas incorretamente">{errors.map((item, index) => {
        const question = questions.find(q => q.id === item.questionId);
        return <li className="failure-error" key={item.questionId}>
          <div className="failure-error-head"><small>Questão {questionNumber(item.questionId, index)}</small><strong>{item.prompt || 'Questão de áudio'}</strong></div>
          <dl>
            <div className="is-wrong"><dt><X size={14} strokeWidth={2.8} aria-hidden="true"/>Sua resposta</dt><dd>{displayAnswer(item.selected, question)}</dd></div>
            <div className="is-right"><dt><Check size={14} strokeWidth={2.8} aria-hidden="true"/>Correta</dt><dd>{displayAnswer(item.correct, question)}</dd></div>
          </dl>
        </li>;
      })}</ul> : <p className="failure-empty">Os detalhes dos erros não estão disponíveis nesta tentativa.</p>}
    </div>

    {steps.length > 0 && <div className="failure-card failure-journey"><p className="failure-journey-caption">Sua jornada permanece como estava</p><div className="failure-journey-scroll"><ol style={journeyStyle} aria-label="Etapas do módulo">{steps.map((step, index) => <li key={step.key} className={`${step.completed ? 'is-done' : ''} ${step.key === completion?.stepKey ? 'is-attempted' : ''}`} aria-current={step.key === completion?.stepKey ? 'step' : undefined}>
      <span className="failure-node">{step.completed ? <Check size={16}/> : step.key === completion?.stepKey ? <X size={16}/> : index + 1}</span><span>{step.title}</span><small>{step.key === completion?.stepKey && !step.completed ? `0${step.reward ? ` / ${step.reward}` : ''} RP nesta tentativa` : step.completed ? 'Concluída' : step.reward ? `+${step.reward} RP` : '—'}</small>
    </li>)}</ol></div></div>}

    <div className="failure-actions" data-count={onPractice ? 3 : undefined}>
      <Link href={journeyHref}><ArrowLeft size={18}/>Voltar à jornada</Link>
      {onPractice && <button type="button" onClick={onPractice}><Target size={18}/>Treinar meus erros</button>}
      <button type="button" className="failure-primary" onClick={onRetry}><RotateCcw size={18}/>Tentar novamente</button>
    </div>
  </section></div>;
}
