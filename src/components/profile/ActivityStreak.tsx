'use client';

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { flameLevel, type DashboardActivity } from '@/lib/profile/dashboard-activity';
import { ActivityChart } from './ActivityChart';
import './ActivityStreak.css';

const labels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const fullLabels = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function Flame({ level }: { level: number }) {
  const gradient = useId();
  return <svg className="activity-flame" data-level={level} viewBox="0 0 36 42" aria-hidden="true">
    <defs><linearGradient id={gradient} x1="0" y1="0" x2=".24" y2="1">
      <stop className="activity-flame-tip"/><stop className="activity-flame-base" offset="1"/>
    </linearGradient></defs>
    <path className="activity-flame-body" fill={`url(#${gradient})`} d="M19 2c1 8 10 11 10 19 2-2 2-5 2-6 3 4 4 8 4 12 0 8-7 13-17 13S2 35 2 27c0-6 4-10 8-14-1 5 1 7 2 8 0-8 7-10 7-19Z"/>
    <path className="activity-flame-core" d="M19 20c0 5 7 7 7 12 0 4-3 7-8 7s-8-3-8-7c0-3 2-5 4-7 0 3 1 4 2 4 0-4 3-5 3-9Z"/>
  </svg>;
}

export function ActivityStreak() {
  const [activity, setActivity] = useState<DashboardActivity>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const weekly = !expanded && !dismissed && (hover || focused);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch('/api/profile/activity', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Activity unavailable');
      setActivity(await response.json() as DashboardActivity);
      setStatus('ready');
    } catch {
      if (!signal?.aborted) setStatus('error');
    }
  }, []);

  useEffect(() => {
    let request: AbortController | undefined;
    const load = () => {
      request?.abort();
      request = new AbortController();
      void refresh(request.signal);
    };
    load();
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    const interval = window.setInterval(onVisible, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { request?.abort(); window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);

  useEffect(() => {
    if (!expanded && !weekly) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        setExpanded(false);
        setDismissed(true);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (expanded && root.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
      setExpanded(false);
      setDismissed(true);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [expanded, weekly]);

  const streak = activity?.streak ?? 0;
  const message = <p className="activity-streak-message" role="status">{status === 'error' ? 'Atividade indisponível no momento.' : 'Carregando atividade…'}</p>;
  return <div className="activity-streak" ref={root}
    onPointerEnter={event => { if (event.pointerType === 'mouse') { setHover(true); setDismissed(false); } }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHover(false); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <button ref={trigger} className="activity-streak-trigger" type="button" data-level={flameLevel(streak)}
      aria-label={activity ? `Sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'}. Ver atividade` : 'Ver atividade'}
      aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) { setFocused(true); setDismissed(false); } }}
      onClick={() => { setDismissed(expanded); setExpanded(!expanded); }}>
      <Flame level={flameLevel(streak)}/><span>{activity ? streak : '—'}</span>
    </button>
    <div className="activity-streak-position" data-expanded data-visible={expanded || undefined} inert={!expanded}>
      <section id={panelId} className="activity-streak-panel" aria-label="Atividade recente">
        <div className="activity-streak-content">
        <button type="button" className="activity-streak-close" aria-label="Fechar atividade" onClick={() => {
          trigger.current?.focus({ preventScroll: true });
          setExpanded(false);
          setDismissed(true);
        }}><X size={16}/></button>
        {activity ? <ActivityChart points={activity.points}/> : message}
        </div>
      </section>
    </div>
    <div className="activity-streak-position" data-visible={weekly || undefined} inert={!weekly}>
      <section aria-label="Sua sequência nesta semana">
        {activity ? <ol className="activity-streak-week">
          {activity.week.map(({ day, streak: dayStreak, today }, index) => <li key={day} data-level={flameLevel(dayStreak)}
            data-today={today || undefined} style={{ '--day-index': index } as CSSProperties}
            aria-label={`${fullLabels[index]}${today ? ', hoje' : ''}: ${dayStreak ? `${dayStreak} dias de sequência` : 'sem atividade'}`}>
            <span className="activity-streak-day"><Flame level={flameLevel(dayStreak)}/></span><span>{labels[index]}</span>
          </li>)}
        </ol> : message}
      </section>
    </div>
  </div>;
}
