import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import './ActivityHeader.css';

interface Props {
  backHref: string;
  backLabel?: string;
  value: number;
  max: number;
  progressLabel: string;
  counter?: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
}

/** Shared navigation; each activity supplies its own meaningful unit of progress. */
export function ActivityHeader({ backHref, backLabel = 'Voltar para o módulo', value, max, progressLabel, counter, actions, status }: Props) {
  const limit = Number.isFinite(max) && max > 0 ? max : 1;
  const current = Math.max(0, Math.min(limit, Number.isFinite(value) ? value : 0));
  return <div className="activity-header">
    <div className="activity-header-back">
      <Link href={backHref}><ArrowLeft size={18}/><span>{backLabel}</span></Link>
      {actions}
    </div>
    <div className="activity-header-progress" role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={current} aria-valuetext={typeof counter === 'string' ? counter : undefined}>
      <div style={{ width: `${current / limit * 100}%` }}/>
    </div>
    <div className="activity-header-status">{status}<span className="activity-header-counter">{counter ?? `${current} / ${limit}`}</span></div>
  </div>;
}
