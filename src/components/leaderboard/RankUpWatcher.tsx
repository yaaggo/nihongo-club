'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RANKS, type Rank } from '@/lib/ranking/config';
import { RankUpCelebration } from './RankUpCelebration';

const ENDPOINT = '/api/profile/rank-up';
const PUBLIC_PATHS = new Set(['/', '/login', '/register']);
/** Qualquer tela pode pedir uma checagem logo depois de uma conclusão (as telas de resultado fazem isso). */
export const RANK_CHECK_EVENT = 'nihongo:rank-check';
const MIN_GAP_MS = 4_000;

/** Trajeto mostrado: do elo antigo ao novo; se houve vários, mostra cada evolução (no máximo as quatro últimas). */
export function rankUpPath(from: number, to: number): Rank[] {
  const all = RANKS.slice(from, to + 1);
  return all.length > 5 ? [all[0], ...all.slice(-4)] : all;
}

/** Montado uma vez no layout: pergunta ao servidor se a pessoa subiu de elo e, se sim, mostra a tela de comemoração por cima de tudo. */
export function RankUpWatcher() {
  const pathname = usePathname();
  const [path, setPath] = useState<Rank[] | null>(null);
  const state = useRef({ busy: false, lastCheck: 0, blocked: false, showing: false, publicPath: PUBLIC_PATHS.has(pathname) });

  const check = useCallback(async (force = false) => {
    const s = state.current;
    if (s.busy || s.showing || s.blocked || s.publicPath || document.visibilityState !== 'visible') return;
    if (!force && Date.now() - s.lastCheck < MIN_GAP_MS) return;
    s.busy = true; s.lastCheck = Date.now();
    try {
      const response = await fetch(ENDPOINT, { cache: 'no-store' });
      if (response.status === 401) { s.blocked = true; return; }
      const data = await response.json() as { rankUp: { from: number; to: number } | null };
      if (data.rankUp && data.rankUp.to > data.rankUp.from && RANKS[data.rankUp.to]) { s.showing = true; setPath(rankUpPath(data.rankUp.from, data.rankUp.to)); }
    } catch { /* sem rede: tenta de novo na próxima navegação */ }
    finally { s.busy = false; }
  }, []);

  useEffect(() => {
    state.current.publicPath = PUBLIC_PATHS.has(pathname); state.current.blocked = false;
    const timer = setTimeout(() => void check(), 1_200);   // dá tempo de o servidor registrar o que acabou de ser concluído
    return () => clearTimeout(timer);
  }, [pathname, check]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onCheck = () => { clearTimeout(timer); timer = setTimeout(() => void check(true), 1_200); };
    window.addEventListener(RANK_CHECK_EVENT, onCheck);
    return () => { clearTimeout(timer); window.removeEventListener(RANK_CHECK_EVENT, onCheck); };
  }, [check]);

  if (!path) return null;
  const reached = path[path.length - 1].index;
  return <RankUpCelebration path={path} onClose={() => {
    state.current.showing = false; setPath(null);
    void fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: reached }) }).catch(() => {});
  }} />;
}
