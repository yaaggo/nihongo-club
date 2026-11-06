'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { StudyClock } from '@/lib/profile/study';

const ENDPOINT = '/api/profile/presence';
const INTERVAL_MS = 60_000;
const INPUT_THROTTLE_MS = 1_000;
const MIN_GAP_MS = 5_000;
/** Páginas sem conta: não há presença nem tempo a registrar. */
const PUBLIC_PATHS = new Set(['/', '/login', '/register']);
const INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/**
 * Batimento único do site (montado uma vez no layout, sobrevive à navegação): marca a pessoa como online e envia, a cada
 * minuto, os segundos em que ela realmente esteve com a aba aberta e interagindo. Sem timers extras: o cronômetro só
 * guarda carimbos de tempo; ao sair da aba ou fechar a página, um envio final (sendBeacon) garante que nada se perca.
 */
export function PresenceHeartbeat() {
  const pathname = usePathname();
  const state = useRef({ publicPath: PUBLIC_PATHS.has(pathname), blocked: false });
  useEffect(() => { state.current.publicPath = PUBLIC_PATHS.has(pathname); state.current.blocked = false; }, [pathname]);

  useEffect(() => {
    const clock = new StudyClock(document.visibilityState === 'visible');
    clock.input(Date.now());
    let lastInput = 0;
    const onInput = () => { const now = Date.now(); if (now - lastInput >= INPUT_THROTTLE_MS) { lastInput = now; clock.input(now); } };

    let lastPing = 0;
    const ping = () => {
      const now = Date.now();
      if (now - lastPing < MIN_GAP_MS) return;   // abrir a aba dispara visibilitychange logo após o primeiro envio
      lastPing = now;
      const seconds = clock.take(now);
      if (state.current.publicPath || state.current.blocked || document.visibilityState !== 'visible') return;
      void fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seconds }) })
        .then((response) => { if (response.status === 401) state.current.blocked = true; })
        .catch(() => {});
    };
    // Despedida: só o tempo que sobrou, sem renovar a presença.
    const flush = () => {
      const seconds = clock.take(Date.now());
      if (!seconds || state.current.publicPath || state.current.blocked) return;
      const body = JSON.stringify({ seconds, presence: false });
      const sent = typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      if (!sent) void fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    };
    const onVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') { flush(); clock.setVisible(false, now); }
      else { clock.setVisible(true, now); ping(); }
    };

    ping();
    const interval = setInterval(ping, INTERVAL_MS);
    for (const name of INPUT_EVENTS) window.addEventListener(name, onInput, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      clearInterval(interval);
      for (const name of INPUT_EVENTS) window.removeEventListener(name, onInput, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
  return null;
}
