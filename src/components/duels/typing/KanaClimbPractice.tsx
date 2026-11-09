'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Dumbbell, Flag, Gauge, LoaderCircle, RotateCw, Target, Timer, Trophy } from 'lucide-react';
import { DuelPlayerCard, DuelVersus } from '../DuelPlayerCard';
import { playSfx } from '@/lib/audio/sfx';
import { TYPING, type TypingStage } from '@/lib/duels/types';
import { KanaClimbTrack } from './KanaClimbTrack';
import { KanaClimbText } from './KanaClimbText';
import { formatClock, formatSeconds, kanaPerMinute, readRecord, saveRecord, typedCount, type PracticeRecord } from './kana-typing';
import { ME_COLOR } from './KanaClimbArena';
import '../DuelArena.css';
import './KanaClimb.css';

const GHOST_COLOR = '#d9d4da';
const COUNTDOWN_MS = 3500;
const BREAK_MS = 3500;

type Phase = 'loading' | 'countdown' | 'playing' | 'break' | 'finished' | 'error';
interface StageResult { time: number | null; correct: number; wrong: number; kana: number; activeMs: number }

/**
 * Treino do KanaClimb: as mesmas cinco fases do duelo, sozinho, com os módulos que você concluiu. O adversário é o
 * seu recorde (uma bandeira "fantasma" que sobe no ritmo da sua melhor subida). Fica tudo neste navegador.
 */
export function KanaClimbPractice({ me }: { me?: { name: string; avatar: string | null } }) {
  const router = useRouter();
  const [stages, setStages] = useState<Pick<TypingStage, 'kind' | 'words'>[]>([]);
  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [startsAt, setStartsAt] = useState(0);
  const [commits, setCommits] = useState<boolean[]>([]);
  const [value, setValue] = useState('');
  const [results, setResults] = useState<StageResult[]>([]);
  const [now, setNow] = useState(0);
  const [record, setRecord] = useState<PracticeRecord | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [penalty, setPenalty] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const breakUntil = useRef(0);

  // o recorde é lido depois de montar (o HTML do servidor não conhece o localStorage)
  useEffect(() => { const t = setTimeout(() => setRecord(readRecord()), 0); return () => clearTimeout(t); }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/duels/practice', { cache: 'no-store' }).then(async (res) => {
      const data = await res.json() as { stages?: Pick<TypingStage, 'kind' | 'words'>[]; error?: string };
      if (cancelled) return;
      if (!res.ok || !data.stages) { setError(data.error || 'Não foi possível montar o treino.'); setPhase('error'); return; }
      setStages(data.stages); setIndex(0); setCommits([]); setResults([]); setValue(''); setNewRecord(false);
      setStartsAt(Date.now() + COUNTDOWN_MS); setPhase('countdown');
    }).catch(() => { if (!cancelled) { setError('Sem conexão para montar o treino.'); setPhase('error'); } });
    return () => { cancelled = true; };
  }, [round]);


  const stage = stages[index];
  const deadline = startsAt + TYPING.stageMs;

  const endStage = useCallback((finishedAt: number | null, finalCommits: boolean[]) => {
    if (!stage) return;
    const wrong = finalCommits.filter((c) => !c).length;
    const correctKana = stage.words.reduce((sum, w, i) => sum + (finalCommits[i] ? [...w].length : 0), 0);
    const end = finishedAt ?? deadline;
    setResults((prev) => [...prev, { time: finishedAt === null ? null : end - startsAt + wrong * TYPING.wrongPenaltyMs, correct: finalCommits.filter(Boolean).length, wrong, kana: correctKana, activeMs: end - startsAt }]);
    breakUntil.current = Date.now() + BREAK_MS;
    setPhase('break');
  }, [stage, deadline, startsAt]);

  // Relógio da fase (largada, tempo esgotado e fim da pausa): roda no próprio timer, que lê sempre o estado mais novo.
  const tick = useRef<(t: number) => void>(() => undefined);
  useEffect(() => {
    tick.current = (t) => {
      if (phase === 'countdown' && t >= startsAt) { setPhase('playing'); playSfx('go'); }
      if (phase === 'playing' && t >= deadline) endStage(null, commits);
      if (phase === 'break' && t >= breakUntil.current) {
        if (index + 1 >= stages.length) setPhase('finished');
        else { setIndex(index + 1); setCommits([]); setValue(''); setStartsAt(t + 3000); setPhase('countdown'); }
      }
    };
  });
  useEffect(() => { const id = setInterval(() => { const t = Date.now(); setNow(t); tick.current(t); }, 50); return () => clearInterval(id); }, []);

  const countSecond = phase === 'countdown' && startsAt - now <= 3000 ? Math.ceil((startsAt - now) / 1000) : 0;
  useEffect(() => { if (countSecond > 0) playSfx('tick'); }, [countSecond]);
  useEffect(() => { if (!penalty) return; const t = setTimeout(() => setPenalty(null), 900); return () => clearTimeout(t); }, [penalty]);

  function commit(word: string) {
    if (phase !== 'playing' || !stage) return;
    const correct = word === stage.words[commits.length];
    const next = [...commits, correct];
    setCommits(next); setValue('');
    playSfx(correct ? 'correct' : 'wrong');
    if (!correct) setPenalty(Date.now());
    if (next.length === stage.words.length) endStage(Date.now(), next);
  }

  // fim: compara com o recorde e guarda se melhorou (só subidas completas valem recorde)
  const summary = useMemo(() => {
    if (phase !== 'finished' || results.length !== stages.length) return null;
    const complete = results.every((r) => r.time !== null);
    const totalMs = results.reduce((sum, r) => sum + (r.time ?? TYPING.stageMs + 5000), 0);
    const kana = results.reduce((sum, r) => sum + r.kana, 0), active = results.reduce((sum, r) => sum + r.activeMs, 0);
    const words = results.reduce((sum, r) => sum + r.correct + r.wrong, 0), correct = results.reduce((sum, r) => sum + r.correct, 0);
    return { complete, totalMs, kpm: kanaPerMinute(kana, active), accuracy: words ? Math.round(correct / words * 100) : 0, correct, total: stages.reduce((sum, s) => sum + s.words.length, 0) };
  }, [phase, results, stages]);
  const saved = useRef(false);
  useEffect(() => {
    if (!summary || saved.current) return;
    saved.current = true;
    const best = summary.complete && (!record || summary.totalMs < record.totalMs);
    if (best) { const next = { totalMs: summary.totalMs, stageMs: results.map((r) => r.time!), kpm: summary.kpm, at: Date.now() }; saveRecord(next); }
    const t = setTimeout(() => { setNewRecord(best); playSfx(best ? 'win' : 'complete'); }, 0);
    return () => clearTimeout(t);
  }, [summary, record, results]);

  function restart() { saved.current = false; setPhase('loading'); setRecord(readRecord()); setRound((n) => n + 1); }

  // checkpoints: seu (vermelho) se bateu o tempo do recorde nessa fase; do recorde (claro) se não
  const owners = Array.from({ length: TYPING.stages }, (_, i) => {
    const r = results[i];
    if (!r) return null;
    const ghost = record?.stageMs[i];
    if (r.time === null) return ghost !== undefined ? GHOST_COLOR : 'tie' as const;
    return ghost === undefined || r.time <= ghost ? ME_COLOR : GHOST_COLOR;
  });
  const elapsed = phase === 'playing' ? now - startsAt : 0;
  const myPosition = index + (phase === 'break' || phase === 'finished' ? (results[index]?.time !== null ? 1 : (results[index]?.correct ?? 0) / (stage?.words.length ?? 1))
    : phase === 'playing' && stage ? Math.min(1, (commits.length + Math.min(1, typedCount(value) / Math.max(1, [...(stage.words[commits.length] ?? ' ')].length)) * 0.9) / stage.words.length) : 0);
  const ghostMs = record?.stageMs[index];
  const ghostPosition = ghostMs === undefined ? null : index + (phase === 'playing' ? Math.min(1, elapsed / ghostMs) : phase === 'break' || phase === 'finished' ? 1 : 0);
  const remaining = Math.max(0, deadline - now);
  const last = results[index];

  const showPlayers = phase !== 'loading' && phase !== 'error' && phase !== 'finished';
  const doneKana = results.reduce((s, r) => s + r.kana, 0), doneMs = results.reduce((s, r) => s + r.activeMs, 0);
  const doneWords = results.reduce((s, r) => s + r.correct + r.wrong, 0) + commits.length, okWords = results.reduce((s, r) => s + r.correct, 0) + commits.filter(Boolean).length;
  return <main className={`duel-arena kc-arena ${showPlayers ? 'has-players' : ''}`}>
    <header className="duel-header">
      <button type="button" className="duel-exit" onClick={() => router.push('/duels')}><ArrowLeft size={21} /><span>Voltar</span></button>
      <div className="duel-title"><h1><Dumbbell size={25} /> Treino</h1><p>KanaClimb · {phase === 'finished' ? 'fim da subida' : `Fase ${index + 1} de ${TYPING.stages}`}</p>
        <div className="duel-progress kc-progress" aria-label="Checkpoints">{owners.map((o, i) => <i key={i} className={i === index && !o && phase !== 'finished' ? 'current' : ''} style={o && o !== 'tie' ? { background: o, boxShadow: `0 0 10px ${o}80` } : o === 'tie' ? { background: '#8e898f' } : undefined} />)}</div>
      </div>
      <div className={`duel-clock ${phase === 'playing' && remaining <= 10_000 ? 'is-urgent' : ''}`}><Timer size={23} /><span>{phase === 'playing' ? `00:${String(Math.ceil(remaining / 1000)).padStart(2, '0')}` : `00:${TYPING.stageMs / 1000}`}</span></div>
    </header>
    {showPlayers && <div className="duel-players">
      <DuelPlayerCard name="Você" avatar={me?.avatar ?? null} side="me" aside={<span className="kc-card-flags">{owners.map((o, i) => <Flag key={i} size={15} className={o === ME_COLOR ? 'is-won' : ''} fill={o === ME_COLOR ? 'currentColor' : 'none'} />)}</span>}>
        <span><Gauge size={15} aria-hidden="true" />{kanaPerMinute(doneKana, doneMs)} kana/min</span><i aria-hidden="true" /><span><Target size={15} aria-hidden="true" />{doneWords ? Math.round(okWords / doneWords * 100) : 100}%</span>
      </DuelPlayerCard>
      <DuelVersus />
      <DuelPlayerCard name="Seu recorde" avatar={null} side="rival" className="is-ghost">
        <span><Trophy size={15} aria-hidden="true" />{record ? formatClock(record.totalMs) : 'sem recorde'}</span>{record && <><i aria-hidden="true" /><span><Gauge size={15} aria-hidden="true" />{record.kpm} kana/min</span></>}
      </DuelPlayerCard>
    </div>}

    <section className="duel-center kc-center">
      {phase === 'loading' ? <div className="duel-panel duel-message"><LoaderCircle className="duel-spin" /><small>MONTANDO A SUBIDA</small><h2>Separando palavras que você já sabe…</h2></div>
      : phase === 'error' ? <div className="duel-panel duel-message"><small>TREINO INDISPONÍVEL</small><h2>{error}</h2><div className="duel-actions"><button className="duel-button" onClick={restart}>Tentar de novo</button><Link className="duel-button secondary" href="/duels">Voltar aos duelos</Link></div></div>
      : phase === 'finished' && summary ? <div className="duel-panel duel-message duel-final kc-final"><Trophy size={40} /><small>{newRecord ? '新記録' : '練習'}</small>
          <h2>{newRecord ? 'Novo recorde!' : summary.complete ? 'Subida concluída' : 'Faltou chegar ao topo'}</h2>
          <p>{summary.complete ? <>Tempo total {formatClock(summary.totalMs)}{record && !newRecord ? ` · recorde ${formatClock(record.totalMs)}` : ''}</> : 'Termine as cinco fases dentro do tempo para valer recorde.'}</p>
          <div className="duel-final-stats"><div><strong>{summary.complete ? formatClock(summary.totalMs) : '—'}</strong><span>Tempo</span></div><div><strong>{summary.kpm}</strong><span>Kana/min</span></div><div><strong>{summary.accuracy}%</strong><span>Precisão</span></div><div><strong>{summary.correct}/{summary.total}</strong><span>Palavras certas</span></div></div>
          <div className="duel-actions"><button className="duel-button" onClick={restart}><RotateCw size={16} />Treinar de novo</button><Link className="duel-button secondary" href="/duels/buscar?modo=typing">Buscar duelo</Link></div>
        </div>
      : <div className="kc-board">
          <KanaClimbTrack stages={TYPING.stages} owners={owners} current={index + 1}
            climbers={[...(ghostPosition !== null ? [{ id: 'ghost', name: 'Recorde', color: GHOST_COLOR, position: ghostPosition, ghost: true }] : []), { id: 'me', name: 'Você', color: ME_COLOR, position: myPosition, trail: true }]} />
          <div className="kc-stage">
            {phase === 'countdown' ? <div className="duel-countdown kc-countdown"><small>FASE {index + 1} · PREPARE-SE</small><strong key={countSecond}>{countSecond || '準備'}</strong><span>{record ? `Seu recorde: ${formatClock(record.totalMs)}` : 'Primeira subida: ela vira o seu recorde.'}</span></div>
            : phase === 'break' && last ? <div className={`kc-break ${owners[index] === ME_COLOR ? 'is-me' : ''}`}>
                <small>CHECKPOINT {index + 1}</small>
                <h2>{last.time === null ? 'O tempo acabou' : owners[index] === ME_COLOR ? (ghostMs !== undefined ? 'Mais rápido que o recorde!' : 'Checkpoint!') : 'O recorde chegou antes'}</h2>
                <div className="kc-break-times"><span style={{ '--flag': ME_COLOR } as CSSProperties}><b>Você</b>{last.time === null ? 'não terminou' : formatSeconds(last.time)}{last.wrong > 0 && <em>+{last.wrong} {last.wrong === 1 ? 'erro' : 'erros'}</em>}</span>
                  {ghostMs !== undefined && <span style={{ '--flag': GHOST_COLOR } as CSSProperties}><b>Recorde</b>{formatSeconds(ghostMs)}</span>}</div>
                <p>{index + 1 < TYPING.stages ? 'Próxima fase…' : 'Chegando ao topo…'}</p>
              </div>
            : stage ? <>
                <p className="kc-kind">{stage.kind === 'sentence' ? 'Frase' : 'Palavras'} · cada erro custa {formatSeconds(TYPING.wrongPenaltyMs)}</p>
                <KanaClimbText words={stage.words} commits={commits} value={value} onChange={setValue} onCommit={commit} disabled={phase !== 'playing'} meColor={ME_COLOR} stageKey={`${round}-${index}`} />
                {penalty && <span key={penalty} className="kc-penalty" aria-hidden="true">+{formatSeconds(TYPING.wrongPenaltyMs)}</span>}
              </> : null}
          </div>
        </div>}
    </section>

  </main>;
}
