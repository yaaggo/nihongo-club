'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { SPRINGS, S, atRest, createEngine, step } from '@/components/kana-keyboard/springs';

const FAN_SPEED = 1.25;

/** The profile menu's height spring, applied to the width of an inline group. */
export function KanaTypeFan({ id, open, initial = false, onClosed, children }: {
  id: string; open: boolean; initial?: boolean; onClosed?: () => void; children: ReactNode;
}) {
  const shell = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = shell.current!;
    const options = content.current!;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = S(viewport.getBoundingClientRect().width, ...SPRINGS.dropHeight);
    function draw() {
      viewport.style.width = `${Math.max(0, width.x)}px`;
    }
    const engine = createEngine({
      frame: (dt) => step(width, dt * FAN_SPEED),
      render: draw,
      busy: () => open ? !atRest(width) : width.x > 1,
      settle() {
        width.x = width.t;
        width.v = 0;
        if (!open) onClosed?.();
      },
    });
    function resize() {
      width.t = open ? options.offsetWidth : 0;
      if (reduced || atRest(width)) {
        width.x = width.t;
        draw();
        if (!open) onClosed?.();
      } else {
        engine.wake();
      }
    }
    resize();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(options);
    return () => { observer?.disconnect(); engine.stop(); };
  }, [open, onClosed]);

  return (
    <div ref={shell} id={id} className="kanatype-fan" data-open={open || undefined} data-initial={initial || undefined} inert={!open}>
      <div ref={content} className="kanatype-fan-options">{children}</div>
    </div>
  );
}
