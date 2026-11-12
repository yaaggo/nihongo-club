import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Target, Timer } from 'lucide-react';
import './ExercisePerformance.css';

interface Props {
  time: string;
  correct: number;
  total: number;
  personalRecord: boolean;
  rank: number | null;
  leaderboardBest: string | null;
  rankingHref: string;
}

export function ExercisePerformance({ time, correct, total, personalRecord, rank, leaderboardBest, rankingHref }: Props) {
  const first = rank === 1;
  const accuracy = Math.round(correct / Math.max(total, 1) * 100);
  return (
    <section className="exercise-performance" aria-label="Desempenho no exercício">
      <div className="exercise-performance-metric">
        <span className="exercise-performance-icon"><Timer aria-hidden="true" /></span>
        <div>
          <span className="exercise-performance-label">Seu tempo</span>
          <strong className="exercise-performance-time" data-long={time.length > 7 || undefined}>{time}</strong>
          {personalRecord && <span className="exercise-performance-record"><ArrowUpRight aria-hidden="true" />Recorde pessoal</span>}
        </div>
      </div>
      <div className="exercise-performance-metric">
        <span className="exercise-performance-icon"><Target aria-hidden="true" /></span>
        <div>
          <span className="exercise-performance-label">Acertos</span>
          <strong className="exercise-performance-score">{correct} <span>/ {total}</span></strong>
          <span className="exercise-performance-detail">{accuracy}% de precisão</span>
        </div>
      </div>
      <Link href={rankingHref} className="exercise-performance-ranking" data-first={first || undefined}>
        <Image src={first ? '/images/exercise-trophy-gold.webp' : '/images/exercise-trophy-silver.webp'}
          width={256} height={256} alt="" unoptimized className="exercise-performance-trophy" />
        <div className="exercise-performance-ranking-content">
          <span className="exercise-performance-label">Ranking da etapa</span>
          <div className="exercise-performance-placement">
            {rank === null ? <span className="exercise-performance-unranked">Sem posição</span> : <strong className="exercise-performance-rank">#{rank}</strong>}
            <div className="exercise-performance-leader">
              <span className="exercise-performance-detail">Melhor tempo</span>{' '}
              <strong>{leaderboardBest ?? '—'}</strong>
            </div>
          </div>
        </div>
      </Link>
    </section>
  );
}
