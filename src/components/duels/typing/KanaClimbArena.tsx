'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Flag, Gauge, LoaderCircle, Shield, Swords, Timer, Trophy, WifiOff } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { playSfx } from '@/lib/audio/sfx';
import { TYPING, type DuelCommand, type DuelSnapshot, type PublicTyping, type TypingProgress } from '@/lib/duels/types';
import { KanaClimbTrack } from './KanaClimbTrack';
import { KanaClimbText } from './KanaClimbText';
import { formatSeconds, typedCount } from './kana-typing';
import './KanaClimb.css';

/** Você em vermelho (a cor do site), o adversário em azul — as bandeiras, os cursores e os checkpoints. */
export const ME_COLOR = '#ef4444';
export const RIVAL_COLOR = '#5aa9ff';

interface Props {
  data: DuelSnapshot;
  race: PublicTyping;
  now: number;
  tab: string;
  send: (command: DuelCommand) => Promise<DuelSnapshot>;
  /** O DuelArena manda isto junto da consulta periódica: é o cursor que o adversário vê. */
  onProgress: (progress: TypingProgress | null) => void;
  error: string;
}

interface LocalWord { value: string; correct: boolean; requestId: string }

export function KanaClimbArena({ data, race, now, tab, send, onProgress, error }: Props) {
  const router = useRouter();
  const me = race.me, rival = 1 - me;
  const [value, setValue] = useState('');
  const [local, setLocal] = useState<{ stage: number; words: LocalWord[] }>({ stage: race.stage, words: [] });
  const [confirmExit, setConfirmExit] = useState(false);
  const [penalty, setPenalty] = useState<number | null>(null);
  const queue = useRef<{ stage: number; index: number; word: LocalWord }[]>([]);
  const sending = useRef(false);

  const terminal = race.phase === 'finished' || race.phase === 'cancelled';
  const words = race.words;
  // a fase mudou: começa do zero (o campo, as palavras locais e o cursor)
  const stageWords = local.stage === race.stage ? local.words : [];
  if (local.stage !== race.stage) { setLocal({ stage: race.stage, words: [] }); setValue(''); }

  // O que o servidor já confirmou vale mais (ex.: digitação rápida demais conta como erro); o resto é o que você acabou de mandar.
  const commits = stageWords.map((w, i) => race.myCommits[i] ?? w.correct);
  const countdown = race.phase === 'playing' && now < race.startsAt;
  const playing = race.phase === 'playing' && !countdown && !!words && now < race.deadlineAt && commits.length < (words?.length ?? 0);
  const remaining = Math.max(0, race.deadlineAt - now);

  // cursor para o adversário (vai na próxima consulta do DuelArena)
  useEffect(() => {
    onProgress(playing ? { stage: race.stage, word: commits.length, chars: typedCount(value) } : null);
  }, [playing, race.stage, commits.length, value, onProgress]);
  useEffect(() => () => onProgress(null), [onProgress]);

  // pronto assim que a tela carrega (como no duelo de perguntas)
  useEffect(() => {
    if (race.phase !== 'preparing' || race.players[me].ready || !data.controller) return;
    const timer = setTimeout(() => { void send({ action: 'ready', tab, matchId: race.id }).catch(() => undefined); }, 400);
    return () => clearTimeout(timer);
  }, [race.phase, race.players, me, data.controller, send, tab, race.id]);

  async function flush() {
    if (sending.current) return;
    sending.current = true;
    try {
      while (queue.current.length) {
        const next = queue.current[0];
        try { await send({ action: 'type', tab, matchId: race.id, stage: next.stage, index: next.index, requestId: next.word.requestId, value: next.word.value }); queue.current.shift(); }
        catch { await new Promise((resolve) => setTimeout(resolve, 600)); if (queue.current[0] === next && Date.now() > race.deadlineAt + 2000) queue.current.shift(); }
      }
    } finally { sending.current = false; }
  }

  function commit(word: string) {
    if (!words || !playing) return;
    const index = stageWords.length, correct = word === words[index];
    const entry: LocalWord = { value: word, correct, requestId: crypto.randomUUID() };
    setLocal({ stage: race.stage, words: [...stageWords, entry] });
    setValue('');
    playSfx(correct ? 'correct' : 'wrong');
    if (!correct) setPenalty(Date.now());
    queue.current.push({ stage: race.stage, index, word: entry });
    void flush();
  }

  useEffect(() => { if (!penalty) return; const t = setTimeout(() => setPenalty(null), 900); return () => clearTimeout(t); }, [penalty]);

  // sons: contagem, largada, checkpoint e fim
  const countSecond = countdown && race.startsAt - now <= 3000 ? Math.ceil((race.startsAt - now) / 1000) : 0;
  const wasCounting = useRef(false);
  useEffect(() => { if (countSecond > 0) { playSfx('tick'); wasCounting.current = true; } else if (wasCounting.current && race.phase === 'playing') { wasCounting.current = false; playSfx('go'); } }, [countSecond, race.phase]);
  const decided = race.checkpoints.length;
  const lastDecided = useRef(decided);
  useEffect(() => {
    if (decided > lastDecided.current) playSfx(race.checkpoints[decided - 1] === me ? 'link' : 'tap');
    lastDecided.current = decided;
  }, [decided, race.checkpoints, me]);
  const won = race.winner === race.players[me].id;
  useEffect(() => { if (race.phase === 'finished') playSfx(won ? 'win' : 'lose'); }, [race.phase, won]);

  useEffect(() => {
    if (terminal) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [terminal]);

  // posição na trilha: fases já vencidas + quanto andou na atual
  const total = words?.length ?? TYPING.wordsPerStage;
  const position = (index: number) => {
    const done = race.stage - 1;
    if (race.phase === 'break' || terminal) return Math.min(race.totalStages, done + (race.result?.times[index] !== null ? 1 : (race.result?.correct[index] ?? 0) / total));
    if (race.phase !== 'playing' || countdown) return done;
    const p = index === me ? { word: commits.length, chars: typedCount(value) } : race.players[index].progress;
    const wordLen = words?.[p.word] ? [...words[p.word]].length : 1;
    return done + Math.min(1, (p.word + Math.min(1, p.chars / wordLen) * 0.9) / total);
  };
  const owners = useMemo(() => Array.from({ length: race.totalStages }, (_, i) => {
    const w = race.checkpoints[i];
    return w === undefined ? null : w === null ? 'tie' as const : w === me ? ME_COLOR : RIVAL_COLOR;
  }), [race.checkpoints, race.totalStages, me]);

  const rivalPlayer = race.players[rival];
  const breakInfo = race.phase === 'break' && race.result ? race.result : null;
  const nextStart = breakInfo ? breakInfo.at + TYPING.breakMs : 0;
  const breakCount = breakInfo && nextStart - now <= 3000 ? Math.max(1, Math.ceil((nextStart - now) / 1000)) : 0;
  const stats = race.stats[me];

  function hud(index: number, own: boolean) {
    const p = race.players[index];
    return <div className={`duel-hud kc-hud ${own ? '' : 'is-enemy'}`} style={{ '--flag': own ? ME_COLOR : RIVAL_COLOR } as CSSProperties}>
      <Avatar src={p.avatar} name={p.name} size="lg" />
      <div className="duel-hud-info">
        <div className="duel-hud-name"><strong>{own ? 'Você' : p.name}</strong>{!p.connected && <WifiOff size={14} aria-label="Reconectando" />}</div>
        <div className="kc-hud-flags" aria-label={`${p.checkpoints} checkpoints`}>
          {Array.from({ length: race.totalStages }, (_, i) => <Flag key={i} size={15} className={race.checkpoints[i] === index ? 'is-won' : ''} fill={race.checkpoints[i] === index ? 'currentColor' : 'none'} />)}
        </div>
        <span className="kc-hud-speed"><Gauge size={13} aria-hidden="true" />{p.kpm} kana/min</span>
      </div>
    </div>;
  }

  return <main className="duel-arena kc-arena">
    <header className="duel-header">
      <button type="button" className="duel-exit" onClick={() => terminal ? router.push('/duels') : setConfirmExit(true)}><ArrowLeft size={21} /><span>{terminal ? 'Voltar' : 'Duelo ao vivo'}</span></button>
      <div className="duel-title"><h1><Swords size={25} /> Duelo</h1><p>KanaClimb · {terminal ? 'fim da subida' : `Fase ${race.stage} de ${race.totalStages}`}</p>
        <div className="duel-progress kc-progress" aria-label="Checkpoints">{owners.map((o, i) => <i key={i} className={i + 1 === race.stage && !o && !terminal ? 'current' : ''} style={o && o !== 'tie' ? { background: o, boxShadow: `0 0 10px ${o}80` } : o === 'tie' ? { background: '#8e898f' } : undefined} />)}</div>
      </div>
      <div className={`duel-clock ${playing && remaining <= 10_000 ? 'is-urgent' : ''}`}><Timer size={23} /><span>{race.phase === 'playing' && !countdown ? `00:${String(Math.ceil(remaining / 1000)).padStart(2, '0')}` : `00:${TYPING.stageMs / 1000}`}</span></div>
    </header>

    <section className="duel-center kc-center">
      {race.phase === 'preparing' ? <div className="duel-panel duel-message"><LoaderCircle className="duel-spin" /><small>PREPARANDO A SUBIDA</small><h2>Aguardando os dois jogadores</h2><p>A primeira fase começa ao mesmo tempo para vocês.</p></div>
      : terminal ? <div className="duel-panel duel-message duel-final kc-final"><Trophy size={40} /><small>{race.phase === 'cancelled' ? 'PARTIDA CANCELADA' : race.reason === 'draw' ? '引き分け' : won ? '勝利' : '敗北'}</small>
          <h2>{race.phase === 'cancelled' ? 'Até a próxima subida.' : race.reason === 'draw' ? 'Empate no topo' : won ? 'Você chegou ao topo!' : 'Derrota'}</h2>
          <p>{race.reason === 'connection' ? 'A partida terminou por perda de conexão.' : race.reason === 'surrender' ? 'A partida terminou por desistência.' : race.reason === 'preparation' ? 'Não foi possível preparar os dois jogadores a tempo.' : `${race.players[me].checkpoints} × ${rivalPlayer.checkpoints} em checkpoints contra ${rivalPlayer.name}.`}</p>
          {stats && <div className="duel-final-stats"><div><strong>{stats.checkpoints}/{race.totalStages}</strong><span>Checkpoints</span></div><div><strong>{stats.kpm}</strong><span>Kana/min</span></div><div><strong>{stats.accuracy}%</strong><span>Precisão</span></div><div><strong>{stats.correctWords}/{stats.totalWords}</strong><span>Palavras certas</span></div></div>}
          <div className="duel-actions"><Link className="duel-button" href="/duels/buscar?modo=typing">Jogar novamente</Link><Link className="duel-button secondary" href="/duels">Escolher outro modo</Link></div>
        </div>
      : !data.controller ? <div className="duel-panel duel-message"><Shield /><h2>Duelo aberto em outra aba</h2><p>Continue na aba original. Se ela foi fechada, esta assume o controle em alguns segundos.</p></div>
      : <div className="kc-board">
          <KanaClimbTrack stages={race.totalStages} owners={owners} current={race.stage}
            climbers={[{ id: 'rival', name: rivalPlayer.name, color: RIVAL_COLOR, position: position(rival) }, { id: 'me', name: 'Você', color: ME_COLOR, position: position(me) }]} />
          <div className="kc-stage">
            {countdown ? <div className="duel-countdown kc-countdown"><small>FASE {race.stage} · PREPARE-SE</small><strong key={Math.ceil((race.startsAt - now) / 1000)}>{race.startsAt - now > 3000 ? '準備' : Math.ceil((race.startsAt - now) / 1000)}</strong><span>As mesmas palavras. Quem chegar primeiro leva o checkpoint.</span></div>
            : breakInfo ? <div className={`kc-break ${breakInfo.winner === me ? 'is-me' : breakInfo.winner === rival ? 'is-rival' : ''}`}>
                <small>CHECKPOINT {race.stage}</small>
                <h2>{breakInfo.winner === null ? 'Empate — ninguém leva' : breakInfo.winner === me ? 'Você chegou primeiro!' : `${rivalPlayer.name} chegou primeiro`}</h2>
                <div className="kc-break-times">{[me, rival].map((i) => <span key={i} style={{ '--flag': i === me ? ME_COLOR : RIVAL_COLOR } as CSSProperties}><b>{i === me ? 'Você' : rivalPlayer.name}</b>{breakInfo.times[i] === null ? 'não terminou' : formatSeconds(breakInfo.times[i]!)}{breakInfo.wrong[i] > 0 && <em>+{breakInfo.wrong[i]} {breakInfo.wrong[i] === 1 ? 'erro' : 'erros'}</em>}</span>)}</div>
                {race.stage < race.totalStages ? <p>{breakCount ? <>Próxima fase em <strong key={breakCount}>{breakCount}</strong></> : 'Respire…'}</p> : <p>Chegando ao topo…</p>}
              </div>
            : words ? <>
                <p className="kc-kind">{race.kind === 'sentence' ? 'Frase' : 'Palavras'} · cada erro custa {formatSeconds(TYPING.wrongPenaltyMs)}</p>
                <KanaClimbText words={words} commits={commits} value={value} onChange={setValue} onCommit={commit} disabled={!playing} meColor={ME_COLOR} stageKey={`${race.id}-${race.stage}`}
                  rival={{ name: rivalPlayer.name, color: RIVAL_COLOR, word: rivalPlayer.progress.word, chars: rivalPlayer.progress.chars }} />
                {!playing && commits.length >= words.length && <p className="kc-waiting" role="status">Fase concluída — esperando {rivalPlayer.name}…</p>}
                {penalty && <span key={penalty} className="kc-penalty" aria-hidden="true">+{formatSeconds(TYPING.wrongPenaltyMs)}</span>}
                <p className="kc-hint">Digite em romaji · <kbd>Espaço</kbd> manda a palavra · não dá para voltar</p>
              </>
            : <div className="duel-panel duel-message"><LoaderCircle className="duel-spin" /><h2>Carregando a fase…</h2></div>}
          </div>
        </div>}
    </section>

    {race.phase !== 'preparing' && !terminal && <footer className="duel-huds">{hud(me, true)}<strong className="duel-vs">VS</strong>{hud(rival, false)}</footer>}
    {error && <div className="duel-error" role="alert"><WifiOff size={16} />{error}</div>}
    {data.local && <span className="duel-local">Desenvolvimento local · memória deste servidor</span>}
    <span className="sr-only" aria-live="polite">{breakInfo ? (breakInfo.winner === me ? `Checkpoint ${race.stage}: você chegou primeiro.` : breakInfo.winner === null ? `Checkpoint ${race.stage}: empate.` : `Checkpoint ${race.stage}: ${rivalPlayer.name} chegou primeiro.`) : terminal ? (won ? 'Você venceu o duelo.' : 'Duelo encerrado.') : ''}</span>
    {confirmExit && <div className="duel-dialog-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="kc-exit-title" className="duel-panel duel-dialog"><h2 id="kc-exit-title">Sair do duelo?</h2>{race.phase === 'preparing' ? <p>A preparação será cancelada.</p> : <p>Se ficar fora por mais de um minuto ou desistir, <strong>{rivalPlayer.name}</strong> vence na hora.</p>}
      <div className="duel-actions"><button autoFocus className="duel-button" onClick={() => setConfirmExit(false)}>Continuar</button>{race.phase !== 'preparing' && <button className="duel-button secondary" onClick={() => router.push('/dashboard')}>Sair e voltar depois</button>}<button className="duel-button secondary" onClick={() => { void send({ action: 'leave', tab, matchId: race.id }).then(() => router.push('/duels')).catch(() => undefined); }}>{race.phase === 'preparing' ? 'Cancelar' : 'Desistir'}</button></div>
    </section></div>}
  </main>;
}
