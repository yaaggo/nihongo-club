'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { BookOpen, Clock3, RotateCw, X } from 'lucide-react';
import './ModuleReview.css';

/** Dados de revisão de um módulo concluído (só existem depois da conclusão). */
export interface ModuleReviewInfo { hours: number; due: boolean; href: string; full: boolean }

/** Selo minimalista ao lado do botão: relógio + horas que faltam (arredondadas para cima). Vencida: só o relógio, em vermelho. */
export function ReviewBadge({ review }: { review: ModuleReviewInfo }) {
  return <span className="review-badge" data-due={review.due || undefined}
    title={review.due ? 'Revisão disponível' : `Revisão em ${review.hours} ${review.hours === 1 ? 'hora' : 'horas'}`}>
    <Clock3 aria-hidden="true" />
    {!review.due && <b>{review.hours}h</b>}
  </span>;
}

/**
 * Card clicável do módulo. Sem revisão pendente é um link comum; com a revisão disponível o clique abre uma
 * pergunta: fazer a revisão ou entrar no conteúdo do módulo.
 */
export function ModuleLink({ href, className, moduleId, title, review, children }: { href: string; className: string; moduleId: string; title: string; review?: ModuleReviewInfo | null; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!review?.due) return <Link href={href} data-module-id={moduleId} className={className}>{children}</Link>;
  return <>
    <div role="button" tabIndex={0} data-module-id={moduleId} className={className} aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dialog.current?.showModal(); } }}>{children}</div>
    <dialog ref={dialog} className="review-choice" aria-labelledby={`review-choice-${moduleId}`}
      onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <button type="button" className="review-choice-close" aria-label="Fechar" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button>
      <h2 id={`review-choice-${moduleId}`}>{title}</h2>
      <p>A revisão deste módulo está disponível. O que você quer fazer?</p>
      <div className="review-choice-actions">
        <Link href={review.href} className="review-choice-primary"><RotateCw size={18} aria-hidden="true" /><span><strong>{review.full ? 'Fazer o teste completo' : 'Fazer a revisão'}</strong><small>{review.full ? 'Exige 100% de acertos' : 'Exige 80% de acertos'}</small></span></Link>
        <Link href={href} className="review-choice-secondary"><BookOpen size={18} aria-hidden="true" /><span><strong>Entrar no módulo</strong><small>Ver o conteúdo e a jornada</small></span></Link>
      </div>
    </dialog>
  </>;
}
