'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './ViewportFit.css';

/** Fits the real available space below the activity header, including ancestor padding. */
export function ViewportFit({ enabled, fill = true, children }: { enabled?: boolean; /** Com `false`, a moldura ocupa só a altura do conteúdo (sem sobra) e nunca passa do espaço disponível. */ fill?: boolean; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ width:880, height:0, available:0, scale:1 });

  useLayoutEffect(() => {
    if (!enabled || !host.current || !content.current) return;
    const frame = host.current, canvas = content.current;
    let scheduled = 0;
    if (window.scrollY) window.scrollTo(0,0);

    const measure = () => {
      const width = Math.min(880, Math.max(1,frame.clientWidth-4));
      canvas.style.width = `${width}px`;
      const height = canvas.scrollHeight;
      // Dentro da tela de foco (pergunta centralizada), o espaço vem da própria área: não depende de onde a moldura está agora, o que evitaria um ciclo de encolhimento.
      const focus = frame.closest<HTMLElement>('.focus-content');
      if (focus?.firstElementChild instanceof HTMLElement) {
        const area = getComputedStyle(focus), others = (focus.firstElementChild as HTMLElement).offsetHeight - frame.offsetHeight;
        const room = Math.max(1, Math.floor(focus.clientHeight - (parseFloat(area.paddingTop) || 0) - (parseFloat(area.paddingBottom) || 0) - others - 8));
        // Piso de 0.6: em janelas muito baixas a área rola em vez de a resposta sumir.
        const scale = Math.max(0.6, Math.min(1, room / Math.max(1, height)));
        const available = Math.max(room, Math.ceil(height * scale));
        setLayout(previous => previous.width===width && previous.height===height && previous.available===available && previous.scale===scale ? previous : {width,height,available,scale});
        return;
      }
      let bottom = 8;
      for (let ancestor=frame.parentElement;ancestor && ancestor!==document.documentElement;ancestor=ancestor.parentElement) {
        const style = getComputedStyle(ancestor);
        bottom += (parseFloat(style.paddingBottom)||0) + (parseFloat(style.marginBottom)||0) + (parseFloat(style.borderBottomWidth)||0);
      }
      const viewport = window.visualViewport;
      const available = Math.max(1,Math.floor((viewport?.height ?? window.innerHeight) - frame.getBoundingClientRect().top + (viewport?.offsetTop ?? 0) - bottom));
      const scale = Math.min(1,available/Math.max(1,height));
      setLayout(previous => previous.width===width && previous.height===height && previous.available===available && previous.scale===scale
        ? previous : {width,height,available,scale});
    };
    const schedule = () => { cancelAnimationFrame(scheduled); scheduled=requestAnimationFrame(measure); };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(frame); observer?.observe(canvas);
    const focusArea = frame.closest('.focus-content');
    if (focusArea) observer?.observe(focusArea);
    const activity = frame.closest('.connections-runner, .review-runner');
    if (activity) observer?.observe(activity);
    measure();
    window.addEventListener('resize',schedule);
    window.visualViewport?.addEventListener('resize',schedule);
    return () => { cancelAnimationFrame(scheduled);observer?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule); };
  },[enabled]);

  return <div ref={host} className={enabled?'exercise-viewport-fit':'exercise-natural-fit'} style={enabled?{height:(fill ? layout.available : Math.min(layout.available, Math.ceil(layout.height * layout.scale))) || undefined}:undefined}>
    <div className={enabled?'exercise-fit-size':undefined} style={enabled?{width:layout.width*layout.scale,height:layout.height*layout.scale}:undefined}>
      <div ref={content} className={enabled?'exercise-fit-canvas':undefined} style={enabled?{width:layout.width,transform:`scale(${layout.scale})`}:undefined}>{children}</div>
    </div>
  </div>;
}
