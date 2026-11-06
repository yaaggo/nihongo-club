'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RANKS, type Rank } from '@/lib/ranking/config';
import { RankUpCelebration } from './RankUpCelebration';
import { RankDownCelebration } from './RankDownCelebration';

const ENDPOINT = '/api/profile/rank-up';
const PUBLIC_PATHS = new Set(['/', '/login', '/register']);
/** Qualquer tela pode pedir uma checagem logo depois de uma conclusão (as telas de resultado fazem isso). */
export const RANK_CHECK_EVENT = 'nihongo:rank-check';
const MIN_GAP_MS = 4_000;

/** Trajeto mostrado, sempre na ordem em que aconteceu: do elo antigo ao novo, para cima ou para baixo (no máximo cinco elos). */
export function rankChangePath(from: number, to: number): Rank[] {
  const all = from <= to ? RANKS.slice(from, to + 1) : RANKS.slice(to, from + 1).reverse();
  return all.length > 5 ? [all[0], ...all.slice(-4)] : all;
}
/** Compatibilidade: trajeto de subida. */
export const rankUpPath = rankChangePath;

type Shown = { path: Rank[]; direction: 'up' | 'down' };
/** Montado uma vez no layout: pergunta ao servidor se o elo da pessoa mudou e, se sim, mostra a tela de subida ou de descida por cima de tudo. */
export function RankUpWatcher() {
  const pathname = usePathname();
  const [shown, setShown] = useState<Shown | null>(null);
  const state = useRef({ busy: false, lastCheck: 0, blocked: false, showing: false, publicPath: PUBLIC_PATHS.has(pathname) });

  const check = useCallback(async (force = false) => {
    const s = state.current;
    if (s.busy || s.showing || s.blocked || s.publicPath || document.visibilityState !== 'visible') return;
    if (!force && Date.now() - s.lastCheck < MIN_GAP_MS) return;
    s.busy = true; s.lastCheck = Date.now();
    try {
      const response = await fetch(ENDPOINT, { cache: 'no-store' });
      if (response.status === 401) { s.blocked = true; return; }
      const data = await response.json() as { rankChange: { from: number; to: number } | null };
      const change = data.rankChange;
      if (change && change.from !== change.to && RANKS[change.from] && RANKS[change.to]) {
        s.showing = true;
        setShown({ path: rankChangePath(change.from, change.to), direction: change.to > change.from ? 'up' : 'down' });
      }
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

  if (!shown) return null;
  const reached = shown.path[shown.path.length - 1].index;
  const close = () => {
    state.current.showing = false; setShown(null);
    void fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: reached }) }).catch(() => {});
  };
  return shown.direction === 'up' ? <RankUpCelebration path={shown.path} onClose={close}/> : <RankDownCelebration path={shown.path} onClose={close}/>;
}
