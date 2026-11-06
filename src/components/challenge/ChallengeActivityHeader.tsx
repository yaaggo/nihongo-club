'use client';

import { memo, useEffect, useState } from 'react';

/** Contagem regressiva do desafio. O relógio atualiza só este trecho, não a pergunta inteira. */
export const ChallengeClock = memo(function ChallengeClock({ timeLimitMs, deadline, active, onExpire }: { timeLimitMs: number; deadline: number | null; active: boolean; onExpire: () => void }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null || !active) return;
    let expired = false;
    const tick = () => {
      const left = Math.max(0, deadline - Date.now()); setRemaining(left);
      if (left === 0 && !expired) { expired = true; onExpire(); }
    };
    const first = setTimeout(tick, 0), timer = setInterval(tick, 100);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [deadline, active, onExpire]);
  const left = remaining ?? timeLimitMs;
  const urgent = left <= 10_000;
  return <span className={`font-mono font-semibold tabular-nums text-[26px] sm:text-[34px] tracking-tight ${urgent ? 'text-[#F87171]' : ''}`} role="timer" aria-label="Tempo restante">{Math.ceil(left / 1000)}s</span>;
});
