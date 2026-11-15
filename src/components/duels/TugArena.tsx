'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Swords, Timer, WifiOff } from 'lucide-react';
import { DuelResult, countLabel, type DuelOutcome, type DuelResultSide } from './result/DuelResult';
import { JankenTiebreak } from './janken/JankenTiebreak';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { playSfx, preloadTugPull } from '@/lib/audio/sfx';
import { TUG, type DuelCommand, type DuelSnapshot, type PublicTug } from '@/lib/duels/types';
import { isAudioQuestion } from '@/lib/exercises/difficulty';
import { Avatar } from '@/components/ui/Avatar';
import './TugArena.css';

type Answer = Extract<DuelCommand, { action: 'answer' }>;
type Cue = { correct: boolean; answer: number };
type Pull = { position: number; direction: 'left' | 'right' | null; burst: number };
type Submission = { questionId: string; error: string | null };
interface Props {
  data: DuelSnapshot;
  game: PublicTug;
  now: number;
  tab: string;
  send: (command: DuelCommand) => Promise<DuelSnapshot>;
  error: string;
  viewport: { height: number; top: number } | null;
}

function Rope({ position, cue, player, rival }: { position: number; cue: Cue | null; player: PublicTug['players'][number]; rival: PublicTug['players'][number] }) {
  const [pull, setPull] = useState<Pull>({ position, direction: null, burst: 0 });
  if (position !== pull.position) {
    setPull({ position, direction: position > pull.position ? 'left' : 'right', burst: pull.burst + 1 });
  }
  const displacement = { '--pull': -position / TUG.target } as CSSProperties;
  const min = -TUG.target;
  return <div className="tug-rope-field">
    <div className="tug-meter" role="meter" aria-label="Posição da corda"
      aria-valuemin={min} aria-valuemax={TUG.target} aria-valuenow={position}
      aria-valuetext={position === 0 ? 'No centro' : `${Math.abs(position)} de ${TUG.target} passos para ${position > 0 ? 'o seu lado' : 'o lado adversário'}`} />
    <i className="tug-mark is-left" aria-hidden="true" />
    <i className="tug-mark is-center" aria-hidden="true" />
    <i className="tug-mark is-right" aria-hidden="true" />
    <div className="tug-strand-window" aria-hidden="true">
      <div className="tug-carriage" style={displacement}>
        {pull.direction && <div key={pull.burst} className="tug-wind" data-direction={pull.direction}>
          <svg viewBox="0 0 184 80" fill="currentColor" focusable="false">
            <path d="M4 19C44 8 96 9 167 18C105 13 52 14 4 22Z" />
            <path d="M18 30C46 24 81 22 120 25C79 24 46 29 18 32Z" />
            <path d="M8 56C59 62 107 58 180 48C124 62 65 65 8 59Z" />
            <path d="M28 70C59 73 92 68 137 61C99 71 65 75 28 72Z" />
          </svg>
        </div>}
        <div className="tug-rope tug-left" />
        <div className="tug-rope tug-right" />
        <div className="tug-rope tug-knot" />
      </div>
    </div>
    <div className="tug-carriage tug-feedback" style={displacement} aria-hidden="true">
      {cue && <b key={cue.answer} className={`tug-cue ${cue.correct ? 'is-correct' : 'is-wrong'}`}>
        {cue.correct ? 'Acertou! +1 passo' : 'Errou! −1 passo'}
      </b>}
    </div>
    {[player, rival].map((person, index) => <div key={person.id} className={`tug-player ${index === 0 ? 'is-me' : 'is-rival'}`} role="group" aria-label={index === 0 ? 'Seu lado' : 'Lado adversário'}>
      <div className="tug-player-photo">
        <div className="tug-player-picture" aria-hidden="true"><Avatar src={person.avatar} name={person.name} size="lg" /></div>
        {!person.connected && <WifiOff className="tug-player-offline" size={16} role="img" aria-label="Reconectando" />}
      </div>
      <span className="tug-player-name"><strong>{person.name}</strong></span>
    </div>)}
  </div>;
}

function resultOutcome(game: PublicTug, won: boolean): DuelOutcome {
  if (game.phase === 'cancelled') return 'cancelled';
  if (game.reason === 'draw') return 'draw';
  return won ? 'victory' : 'defeat';
}

function resultMessage(game: PublicTug, outcome: DuelOutcome) {
  if (outcome === 'cancelled') return game.reason === 'connection' ? 'A partida foi cancelada por perda de conexão.' : 'A partida não chegou a começar.';
  if (outcome === 'draw') return 'O tempo acabou com a corda no centro.';
  const winner = game.players.find(p => p.id === game.winner), loser = game.players.find(p => p.id !== game.winner);
  const base = `${winner?.name ?? 'Alguém'} venceu o duelo de cabo de guerra.`;
  if (game.reason === 'surrender') return `${loser?.name ?? 'O adversário'} desistiu. ${base}`;
  if (game.reason === 'connection') return `${loser?.name ?? 'O adversário'} perdeu a conexão. ${base}`;
  if (game.reason === 'janken') return `A corda terminou no centro. ${winner?.name ?? 'Alguém'} venceu no jo-ken-pô.`;
  return base;
}

function resultSides(game: PublicTug): [DuelResultSide, DuelResultSide] | undefined {
  if (!game.tally) return undefined;
  const order = [game.me, 1 - game.me];
  const [me, rival] = order.map(index => {
    const person = game.players[index], { correct, wrong } = game.tally![index];
    return { id: person.id, name: person.name, avatar: person.avatar, winner: game.winner === person.id, value: correct,
      label: countLabel(correct, 'acerto', 'acertos'), detail: `${wrong} ${countLabel(wrong, 'erro', 'erros')}` };
  });
  return [me, rival];
}

export function TugArena({ data, game, now, tab, send, error, viewport }: Props) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [controlError, setControlError] = useState('');
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [cue, setCue] = useState<Cue | null>(null);
  const pending = useRef<Answer | null>(null);
  const sending = useRef<Answer | null>(null);
  const previousAnswer = useRef(game.answered);
  const previousPosition = useRef(game.position);
  const wasCounting = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const player = game.players[game.me];
  const rival = game.players[1 - game.me];
  const terminal = game.phase === 'finished' || game.phase === 'cancelled';
  const preparing = game.phase === 'preparing';
  const intro = preparing && now < game.createdAt + 2500;
  const countdown = game.startsAt > now;
  const countSecond = countdown && game.startsAt - now <= 3000 ? Math.ceil((game.startsAt - now) / 1000) : 0;
  const question = game.question;
  const lastCorrect = game.myAnswers.at(-1);
  const remaining = game.deadlineAt
    ? Math.max(0, Math.ceil((game.deadlineAt - (game.finishedAt ?? now)) / 1000))
    : TUG.durationMs / 1000;
  const currentSubmission = submission?.questionId === question?.id ? submission : null;
  const position = game.position * (game.me === 0 ? 1 : -1);
  const won = game.winner === player.id;
  const outcome = resultOutcome(game, won);
  const dialogOpen = confirm && !terminal;

  useEffect(() => {
    if (data.controller && !terminal) preloadTugPull();
  }, [data.controller, terminal]);

  useEffect(() => {
    if (game.phase !== 'playing' || !data.controller) {
      wasCounting.current = false;
      return;
    }
    if (countSecond > 0) {
      wasCounting.current = true;
      playSfx('tick');
    } else if (!countdown && wasCounting.current) {
      wasCounting.current = false;
      playSfx('go');
    }
  }, [countSecond, countdown, data.controller, game.phase]);

  useEffect(() => {
    const moved = previousPosition.current !== game.position;
    previousPosition.current = game.position;
    if (moved && data.controller && game.phase !== 'cancelled') playSfx('tugPull');
  }, [data.controller, game.position, game.phase]);

  useEffect(() => {
    if (!data.controller || (outcome !== 'victory' && outcome !== 'defeat') || !terminal) return;
    const timer = setTimeout(() => playSfx(won ? 'win' : 'lose'), 450);
    return () => clearTimeout(timer);
  }, [data.controller, outcome, terminal, won]);

  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [question?.id]);

  useEffect(() => {
    if (!preparing || intro || player.ready || !data.controller) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function ready() {
      try {
        await send({ action: 'ready', tab, matchId: game.id });
        if (!disposed) setControlError('');
      } catch (e) {
        if (disposed) return;
        setControlError(e instanceof Error ? e.message : 'Falha ao preparar o duelo.');
        timer = setTimeout(() => void ready(), 1500);
      }
    }
    timer = setTimeout(() => void ready(), 150);
    return () => { disposed = true; clearTimeout(timer); };
  }, [preparing, intro, player.ready, data.controller, send, tab, game.id]);

  useEffect(() => {
    if (game.answered <= previousAnswer.current || lastCorrect === undefined) return;
    previousAnswer.current = game.answered;
    if (!data.controller) return;
    playSfx(lastCorrect ? 'correct' : 'wrong');
    const timer = setTimeout(() => {
      setCue({ correct: lastCorrect, answer: game.answered });
    }, 0);
    return () => clearTimeout(timer);
  }, [data.controller, game.answered, lastCorrect]);

  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => setCue(null), 1050);
    return () => clearTimeout(timer);
  }, [cue]);

  useEffect(() => {
    if (terminal) return;
    const prevent = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [terminal]);

  useEffect(() => {
    if (!dialogOpen) return;
    const exitButton = exit.current;
    dialog.current?.querySelector('button')?.focus();
    function keys(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setConfirm(false);
        setControlError('');
      }
      if (event.key !== 'Tab') return;
      const buttons = dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      if (!buttons?.length) return;
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('keydown', keys);
      exitButton?.focus();
    };
  }, [dialogOpen]);

  async function answer(value?: string) {
    if (!question || terminal || !remaining || !data.controller || sending.current?.questionId === question.id) return;
    const command = pending.current?.questionId === question.id ? pending.current
      : value === undefined ? null
      : { action: 'answer', tab, matchId: game.id, round: 1, questionId: question.id, requestId: crypto.randomUUID(), value } satisfies Answer;
    if (!command) return;
    pending.current = command;
    sending.current = command;
    setSubmission({ questionId: question.id, error: null });
    try {
      await send(command);
      if (pending.current === command) { pending.current = null; setSubmission(null); }
    } catch (e) {
      if (pending.current === command) setSubmission({ questionId: question.id, error: e instanceof Error ? e.message : 'Falha ao enviar resposta.' });
    } finally {
      if (sending.current === command) sending.current = null;
    }
  }

  async function leave() {
    setLeaving(true);
    setControlError('');
    try { await send({ action: 'leave', tab, matchId: game.id }); setConfirm(false); }
    catch (e) { setControlError(e instanceof Error ? e.message : 'Falha de conexão.'); }
    finally { setLeaving(false); }
  }

  const clock = countdown ? TUG.durationMs / 1000 : remaining;
  const visibleError = currentSubmission?.error || (preparing || confirm ? controlError : '') || error;
  return <main className={`duel-arena tug-arena ${viewport && viewport.height < 500 ? 'is-compact' : ''}`}
    style={viewport ? { height: viewport.height, top: viewport.top, bottom: 'auto' } : undefined}>
    <header className="duel-header">
      <button ref={exit} type="button" className="duel-exit" aria-label="Sair do duelo"
        onClick={() => terminal || !data.controller ? router.push('/duels') : setConfirm(true)}>
        <ArrowLeft size={21} /><span>Duelo ao vivo</span>
      </button>
      <div className="duel-title"><h1><Swords size={25} /> Cabo de guerra</h1>{data.practice ? <p>Partida de prática</p> : <p lang="ja">綱引き</p>}</div>
      <div className={`duel-clock ${!countdown && !terminal && clock <= 10 ? 'is-urgent' : ''}`} role="timer">
        <Timer size={23} /><span>{`${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`}</span>
      </div>
    </header>
    {terminal ? <section className="duel-center tug-center is-result">
      <DuelResult practice={data.practice} outcome={outcome} message={resultMessage(game, outcome)} sides={resultSides(game)} againHref="/duels/buscar?modo=tug"
        scene={outcome === 'cancelled' ? undefined : <Rope position={position} cue={null} player={player} rival={rival} />} />
    </section> : game.phase === 'janken' && game.janken && data.controller ? <section className="duel-center tug-center">
      <JankenTiebreak matchId={game.id} janken={game.janken} me={game.me} names={game.players.map(p => p.name)}
        tieText="A corda terminou no centro." now={now} tab={tab} send={send} />
    </section> : <section className="duel-center tug-center has-rope">
      <Rope position={position} cue={cue} player={player} rival={rival} />
      <div ref={content} className={`tug-content ${data.controller && !preparing && !countdown && remaining > 0 && question ? 'is-playing' : ''}`}>
      {!data.controller ? <div className="duel-panel duel-message">
        <h2>Duelo aberto em outra aba</h2><p>Continue na aba original ou aguarde esta assumir o controle.</p>
      </div> : preparing ? <div className="duel-panel duel-message">
        <h2>Aguardando os jogadores</h2><p>Prepare-se para puxar a corda!</p>
      </div> : countdown ? <div className="duel-countdown">
        <small>PREPARE-SE</small>
        <strong>{game.startsAt - now > 3000 ? '準備' : Math.ceil((game.startsAt - now) / 1000)}</strong>
        <span>Acertos puxam a corda. Erros cedem um passo.</span>
      </div> : remaining === 0 ? <div className="duel-panel duel-message" role="status">
        <h2>Tempo esgotado</h2><p>Apurando o resultado…</p>
      </div> : question ? <div className="duel-stage duel-question" data-format={question.format}
        data-audio={isAudioQuestion(question.kind) || undefined} key={question.id}>
        <QuestionStage question={question} serverOnly fitViewport={false} srTitle={`Questão ${game.answered + 1}`}
          onAnswer={v => void answer(v)} disabled={!!currentSubmission || !remaining || dialogOpen} />
        {currentSubmission && (currentSubmission.error
          ? <button type="button" className="duel-button" onClick={() => void answer()}>Reenviar resposta</button>
          : <span className="duel-saving">Enviando resposta...</span>)}
      </div> : null}
      </div>
    </section>}
    {cue && <div key={cue.answer} className={`duel-edge ${cue.correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true" />}
    <span className="sr-only" role="status">{cue ? `Questão ${cue.answer}. ${cue.correct ? 'Acerto. Você puxou a corda.' : 'Erro. Você cedeu um passo.'}` : ''}</span>
    {visibleError && <div className="duel-error" role="alert"><WifiOff size={16} />{visibleError}</div>}
    {dialogOpen && <div className="duel-dialog-backdrop">
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="tug-exit-title" className="duel-panel duel-dialog">
        <h2 id="tug-exit-title">Sair do duelo?</h2>
        <p>{preparing ? 'A preparação será cancelada.' : 'A partida continua em andamento. Você pode voltar pelo início.'}</p>
        <div className="duel-actions">
          <button type="button" className="duel-button" onClick={() => { setConfirm(false); setControlError(''); }}>Continuar duelo</button>
          {!preparing && <button type="button" className="duel-button secondary" onClick={() => router.push('/dashboard')}>Sair e voltar depois</button>}
          <button type="button" className="duel-button secondary is-danger" disabled={leaving} onClick={() => void leave()}>
            {preparing ? 'Cancelar partida' : 'Desistir'}
          </button>
        </div>
      </section>
    </div>}
  </main>;
}
