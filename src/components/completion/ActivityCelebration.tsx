'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Check, Gift, Play, Star } from 'lucide-react';
import type { ActivityCompletion } from '@/lib/journey/completion';
import { playSfx } from '@/lib/audio/sfx';
import './ActivityCelebration.css';

interface Props {
  completion?: ActivityCompletion | null;
  activityTitle: string;
  title?: string;
  character?: string;
  journeyHref: string;
  continueHref?: string;
  continueLabel?: string;
  children?: ReactNode;
}

function RewardCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let frame = 0;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    function tick(now: number) {
      const progress = reduced ? 1 : Math.min(1, Math.max(0, (now - start - 600) / 1000));
      setDisplay(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span aria-hidden="true">+{display} RP</span>;
}

function ModuleBadge({ character }: { character: string }) {
  return <div className="completion-badge" aria-label={`Emblema do módulo: ${character}`}>
    <Image src="/images/completion-frame.webp" alt="" fill sizes="(max-width: 700px) 240px, 300px" className="completion-badge-art" priority/>
    <span lang="ja" className="completion-badge-character">{character}</span>
  </div>;
}

export function ActivityCelebration({ completion, activityTitle, title = 'Atividade concluída!', character = '学', journeyHref, continueHref, continueLabel = 'Continuar', children }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  // Concluir pode ter feito a pessoa subir de elo: pede ao vigia de elo (layout) para conferir.
  useEffect(() => { playSfx('complete'); window.dispatchEvent(new Event('nihongo:rank-check')); }, []);
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    let frame = 0;
    function fit() {
      if (!viewport || !content) return;
      const parentTopPadding = parseFloat(getComputedStyle(viewport.parentElement ?? viewport).paddingTop) || 0;
      viewport.style.marginTop = `${-Math.min(20, parentTopPadding)}px`;
      if (window.innerWidth <= 700) {
        viewport.style.height = 'auto';
        viewport.style.setProperty('--completion-scale', '1');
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
      viewport.style.setProperty('--completion-scale', String(scale));
      viewport.style.setProperty('--completion-center-y', `${content.offsetHeight * scale / 2}px`);
    }
    function scheduleFit() { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); }
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleFit);
    observer?.observe(content);
    observer?.observe(viewport);
    window.addEventListener('resize', scheduleFit);
    return () => { observer?.disconnect(); window.removeEventListener('resize', scheduleFit); cancelAnimationFrame(frame); };
  }, []);
  const steps = completion?.steps ?? [];
  const before = steps.filter((step) => step.wasCompleted).length;
  const after = steps.filter((step) => step.completed).length;
  const advanced = after > before;
  const rp = completion?.awardedRp ?? 0;
  const total = steps.length;
  const progressStyle = { '--progress-before': `${total ? before / total * 100 : 0}%`, '--progress-after': `${total ? after / total * 100 : 0}%` } as CSSProperties;
  const journeyStyle = { '--path-before': total > 1 ? Math.max(0, before - 1) / (total - 1) : 0, '--path-after': total > 1 ? Math.max(0, after - 1) / (total - 1) : 0, '--step-count': total } as CSSProperties;
  return <div ref={viewportRef} className="completion-viewport"><section ref={contentRef} className="activity-completion" aria-labelledby="completion-title">
    <header className="completion-heading">
      <p className="completion-japanese" lang="ja">達成<span>！</span></p>
      <h1 id="completion-title">{title}</h1>
      <p>Você completou <strong>{activityTitle}</strong></p>
    </header>
    <ModuleBadge character={completion?.character ?? character}/>
    <div className="completion-rewards">
      <h2><Gift size={21}/>Recompensas</h2>
      <div className="completion-reward-row">
        <div className={`completion-rp ${rp > 0 ? 'has-reward' : ''}`}><span className="completion-rp-coin">RP</span><div>
          <strong aria-label={`${rp} RP recebidos`}><RewardCounter value={rp}/></strong>
          <p>{!completion ? 'Resumo de RP indisponível' : rp > 0 ? completion.moduleBonusRp > 0 ? `Inclui +${completion.moduleBonusRp} RP por concluir o módulo` : 'Adicionados à sua pontuação' : advanced ? 'Progresso registrado' : 'Recompensa já recebida'}</p>
        </div></div>
        {total > 0 && <div className="completion-progress"><div><span>Progresso do módulo</span><strong>{after}<small> / {total}</small></strong></div>
          <div className="completion-progress-track" role="progressbar" aria-label="Progresso do módulo" aria-valuenow={after} aria-valuemin={0} aria-valuemax={total} style={progressStyle}><span/></div>
          <p>{after === total ? 'Módulo concluído. Uma nova conquista!' : advanced ? 'Mais um passo na sua jornada.' : 'Cada revisão fortalece o que você aprendeu.'}</p>
        </div>}
      </div>
    </div>
    {total > 0 && <div className="completion-journey-panel"><p className="completion-journey-caption">{advanced ? 'Você avançou na jornada' : 'Sua jornada neste módulo'}</p>
      <div className="completion-journey-scroll"><ol className="completion-journey" style={journeyStyle} aria-label="Níveis da jornada">
        {steps.map((step, index) => <li key={step.key} className={`${step.completed ? 'is-complete' : ''} ${step.completed && !step.wasCompleted ? 'is-new' : ''} ${step.key === completion?.stepKey ? 'is-current' : ''}`} aria-current={step.key === completion?.stepKey ? 'step' : undefined}>
          <span className="completion-node">{step.completed ? <Check size={18}/> : index === total - 1 ? <Star size={17}/> : <span>{index + 1}</span>}</span>
          <span className="completion-node-title">{step.title}</span><small>{step.reward > 0 ? `+${step.reward} RP` : '—'}</small>
        </li>)}
      </ol></div>
    </div>}
    {children && <div className="completion-details">{children}</div>}
    <div className="completion-actions"><Link href={journeyHref}><ArrowLeft size={19}/>Voltar</Link><Link className="completion-continue" href={continueHref ?? completion?.nextHref ?? journeyHref}><Play size={18} fill="currentColor"/>{continueLabel}</Link></div>
  </section></div>;
}
