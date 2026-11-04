'use client';

import { useState } from 'react';
import { Shield } from 'lucide-react';
import type { Rank } from '@/lib/ranking/config';
import './RankEmblem.css';

export function RankEmblem({ rank, className = '' }: { rank: Rank; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const label = `${rank.romanized} ${rank.division}`;
  return <span className={`rank-emblem ${className}`} style={{ color: rank.color }}>
    {failedSource === rank.image ? <Shield role="img" aria-label={label} /> :
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={rank.image} alt={label} width={320} height={320} onError={() => setFailedSource(rank.image)} />}
  </span>;
}
