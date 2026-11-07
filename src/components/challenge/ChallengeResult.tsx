'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Gauge, Target, Timer, Trophy, Check, X, RotateCcw } from 'lucide-react';
import { useCompletionFit } from '@/components/completion/use-completion-fit';
import type { ChallengeFinishedResult } from './useChallengeRun';
import '@/components/completion/ActivityCelebration.css';
import './ChallengeResult.css';

interface Props {
  result: ChallengeFinishedResult;
  challengeTitle: string;
  /** Duração total do modo (ms): para mostrar o tempo usado em relação ao limite. */
  timeLimitMs: number;
  exitHref: string;
  leaderboardHref: string;
  onRetry: () => void;
}

/** "42s" ou "1m 05s". */
export function formatPlayTime(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
}

/** Segundos por acerto (uma casa), ou null sem acertos. */
export function secondsPerCorrect(correct: number, ms: number) {
  if (correct <= 0 || ms <= 0) return null;
  return Math.round(ms / correct / 100) / 10;
}

export function accuracyPercent(correct: number, incorrect: number) {
  const total = correct + incorrect;
  return total === 0 ? 0 : Math.round(correct / total * 100);
}

/** Resultado do Modo Tempo: mesma linguagem visual da tela de atividade concluída, com um relógio no lugar do kana. */
export function ChallengeResult({ result, challengeTitle, timeLimitMs, exitHref, leaderboardHref, onRetry }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  useCompletionFit(viewportRef, contentRef);
  useEffect(() => { window.dispatchEvent(new Event('nihongo:rank-check')); }, []);

  const { correctCount, incorrectCount, duration_ms: duration, timedOut, rankPosition, isNewRecord, previousBest } = result;
  const best = result.personalBest;
  const pace = secondsPerCorrect(correctCount, duration);
  const accuracy = accuracyPercent(correctCount, incorrectCount);
  const reference = Math.max(correctCount, previousBest?.correct_answers ?? 0, 1);
  const progressStyle = { '--progress-before': `${(previousBest?.correct_answers ?? 0) / reference * 100}%`, '--progress-after': `${correctCount / reference * 100}%` } as CSSProperties;
  const missing = previousBest ? previousBest.correct_answers - correctCount : 0;
  const message = isNewRecord ? 'Novo recorde pessoal!'
    : !previousBest ? 'Faça o primeiro acerto para abrir o seu recorde.'
    : missing > 0 ? `Faltaram ${missing} ${missing === 1 ? 'acerto' : 'acertos'} para o seu recorde.`
    : 'Você igualou o seu recorde — agora é ganhar no tempo.';

  return <div ref={viewportRef} className="completion-viewport"><section ref={contentRef} className="activity-completion time-result" aria-labelledby="time-result-title">
    <header className="completion-heading">
      <p className="completion-japanese" lang="ja">{timedOut ? '時間切れ' : '終了'}<span>！</span></p>
      <h1 id="time-result-title">{timedOut ? 'Tempo esgotado!' : 'Partida encerrada!'}</h1>
      <p>Você fez <strong>{correctCount} {correctCount === 1 ? 'acerto' : 'acertos'}</strong> em {challengeTitle}</p>
    </header>
    <div className="completion-badge" aria-label="Modo Tempo">
      <Image src="/images/completion-frame.webp" alt="" fill sizes="(max-width: 700px) 240px, 300px" className="completion-badge-art" priority/>
      <span className="completion-badge-character time-result-icon" aria-hidden="true"><Timer strokeWidth={2}/></span>
    </div>
    <div className="completion-rewards">
      <h2><Gauge size={21}/>Desempenho</h2>
      <dl className="time-result-stats">
        <div><dt><Check size={15}/>Acertos</dt><dd>{correctCount}</dd></div>
        <div><dt><Timer size={15}/>Tempo de jogo</dt><dd>{formatPlayTime(duration)}<small> / {formatPlayTime(timeLimitMs)}</small></dd></div>
        <div><dt><Gauge size={15}/>Ritmo</dt><dd>{pace === null ? '—' : <>{pace.toFixed(1).replace('.', ',')}<small> s/acerto</small></>}</dd></div>
        <div><dt>{incorrectCount > 0 ? <X size={15}/> : <Target size={15}/>}Precisão</dt><dd>{accuracy}<small>%</small></dd></div>
      </dl>
      <div className="completion-reward-row">
        <div className={`completion-rp ${rankPosition ? 'has-reward' : ''}`}><span className="completion-rp-coin"><Trophy size={22}/></span><div>
          <strong aria-label={rankPosition ? `Posição ${rankPosition} no ranking` : 'Sem posição no ranking'}>{rankPosition ? `#${rankPosition}` : '—'}</strong>
          <p>{rankPosition ? 'Sua posição no ranking' : 'Ainda fora do ranking'}</p>
        </div></div>
        <div className="completion-progress"><div><span>Recorde pessoal</span><strong>{best ? best.correct_answers : 0}<small> {best?.correct_answers === 1 ? 'acerto' : 'acertos'}</small></strong></div>
          <div className="completion-progress-track" role="progressbar" aria-label="Acertos em relação ao recorde" aria-valuenow={correctCount} aria-valuemin={0} aria-valuemax={reference} style={progressStyle}><span/></div>
          <p>{message}</p>
        </div>
      </div>
    </div>
    <div className="completion-actions">
      <Link href={exitHref}><ArrowLeft size={19}/>Voltar</Link>
      <Link href={leaderboardHref}><Trophy size={18}/>Ranking</Link>
      <button type="button" className="completion-continue" onClick={onRetry}><RotateCcw size={18}/>Jogar novamente</button>
    </div>
  </section></div>;
}
