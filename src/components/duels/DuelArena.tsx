'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Heart, LoaderCircle, LockKeyhole, Shield, Swords, Timer, Trophy, WifiOff } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { DUEL, KARUTA, type DuelCommand, type DuelMode, type DuelSnapshot, type TypingProgress } from '@/lib/duels/types';
import { KanaClimbArena } from './typing/KanaClimbArena';
import { TugArena } from './TugArena';
import { KarutaArena } from './karuta/KarutaArena';
import { openDuelSignal, type DuelSignal } from '@/lib/duels/signal';
import { DuelPlayerCard, DuelVersus } from './DuelPlayerCard';
import { playSfx } from '@/lib/audio/sfx';
import './DuelArena.css';

type DuelWindow = Window & { __nihongoDuelTab?: string };
const number = (n: number) => Math.round(n).toLocaleString('pt-BR');
const multi = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1 }) + '×';

/** `mode`: o que procurar ao entrar na fila (vem do seletor de modos). Numa partida em andamento quem manda é a própria partida. */
export function DuelArena({ eligible, matchId, mode = 'quiz' }: { eligible: boolean; matchId?: string; mode?: DuelMode }) {
  const router = useRouter();
  const [data, setData] = useState<DuelSnapshot | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const [retryAnswer, setRetryAnswer] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const offset = useRef(0), tab = useRef(''), current = useRef<DuelSnapshot | null>(null);
  const pending = useRef<Extract<DuelCommand, { action: 'answer' }> | null>(null);
  const sending = useRef(false);
  const autoSearch = useRef(!matchId);
  // KanaClimb: posição do seu cursor, enviada junto da consulta periódica (o adversário vê onde você está digitando)
  const typingProgress = useRef<TypingProgress | null>(null);
  const serverNow = useCallback(() => Date.now() + offset.current, []);
  const setTypingProgress = useCallback((progress: TypingProgress | null) => { typingProgress.current = progress; }, []);
  const leftHud = useRef<HTMLDivElement>(null), rightHud = useRef<HTMLDivElement>(null), damageNode = useRef<HTMLDivElement>(null);
  const [trajectory, setTrajectory] = useState({ x: 0, y: 160 });
  // cutucão em tempo real: avisa o adversário quando você faz algo, e consulta na hora quando ele faz
  const signal = useRef<DuelSignal | null>(null);
  const wake = useRef<() => void>(() => undefined);

  const send = useCallback(async (command: DuelCommand) => {
    const start = Date.now();
    const response = await fetch('/api/duels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command), cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Não foi possível atualizar o duelo.');
    const state = payload as DuelSnapshot;
    const previous = current.current;
    if (!previous || state.version > previous.version ||
      (state.version === previous.version && state.serverNow >= previous.serverNow)) {
      offset.current = state.serverNow - (start + Date.now()) / 2;
      current.current = state; setData(state); setNow(Date.now() + offset.current);
    }
    setError('');
    if (command.action !== 'sync') signal.current?.send();   // o adversário consulta na hora, sem esperar o próximo ciclo
    return state;
  }, []);

  useEffect(() => {
    const visual = window.visualViewport;
    if (!visual) return;
    const measure = () => setViewport({ height: Math.round(visual.height), top: visual.offsetTop });
    measure();
    visual.addEventListener('resize', measure); visual.addEventListener('scroll', measure);
    return () => { visual.removeEventListener('resize', measure); visual.removeEventListener('scroll', measure); };
  }, []);

  useEffect(() => {
    if (!eligible) return;
    tab.current = ((window as DuelWindow).__nihongoDuelTab ??= crypto.randomUUID());
    let disposed = false, timer: ReturnType<typeof setTimeout>, polling = false, again = false;
    async function poll() {
      if (polling) { again = true; return; }
      polling = true;
      clearTimeout(timer);
      try {
        const state = await send({ action: 'sync', tab: tab.current, matchId, ...(typingProgress.current ? { progress: typingProgress.current } : {}) });
        if (disposed) return;
        if (!matchId && !state.match && !state.typing && !state.karuta && !state.tug && state.queueSince === null && autoSearch.current) await send({ action: 'join', tab: tab.current, mode });
      } catch (e) { if (!disposed) setError(e instanceof Error ? e.message : 'Falha de conexão.'); }
      polling = false;
      if (again && !disposed) { again = false; void poll(); return; }
      // na corrida de digitação a consulta é mais frequente, para o cursor e a bandeira do adversário andarem com fluidez
      if (!disposed) {
        // Na largada, consulta exatamente na hora (a primeira questão / fase aparece sem esperar o próximo ciclo).
        const k = current.current?.karuta;
        const normal = current.current?.tug?.phase === 'playing' || current.current?.typing?.phase === 'playing' ? 450 : k && (k.phase === 'playing' || k.phase === 'reveal') ? 400 : 900;
        // no karuta, o texto da leitura chega um pouco antes (para a voz tocar junto nas duas telas)
        const start = current.current?.tug?.startsAt || current.current?.match?.startsAt || current.current?.typing?.startsAt || (k?.phase === 'playing' ? k.readAt - KARUTA.leadMs : 0) || 0;
        const untilStart = start - (Date.now() + offset.current);
        timer = setTimeout(() => void poll(), untilStart > 0 && untilStart < normal ? untilStart + 40 : normal);
      }
    }
    void poll();
    wake.current = () => { if (!disposed) void poll(); };
    const tick = setInterval(() => setNow(Date.now() + offset.current), 50);
    return () => { disposed = true; clearTimeout(timer); clearInterval(tick); };
  }, [eligible, matchId, send, mode]);

  const match = data?.match;
  const me = match?.me ?? 0, opponent = 1 - me;
  const result = match?.result;
  const terminal = match?.phase === 'finished' || match?.phase === 'cancelled';
  const intro = !!match && match.phase === 'preparing' && now < match.createdAt + 2500;
  const countdown = !!match?.startsAt && now < match.startsAt;
  const resultElapsed = result ? now - result.at : -1;
  const showingResult = !!result && (match?.phase === 'results' || match?.phase === 'finished') && resultElapsed < DUEL.resultMs;

  const liveId = match?.id ?? data?.typing?.id ?? data?.karuta?.id ?? data?.tug?.id;
  useEffect(() => {
    if (!liveId) return;
    const channel = openDuelSignal(liveId, () => wake.current());
    signal.current = channel;
    return () => { channel.close(); if (signal.current === channel) signal.current = null; };
  }, [liveId]);
  useEffect(() => {
    if (liveId && !matchId) router.replace(`/duels/${liveId}`);
  }, [liveId, matchId, router]);

  useEffect(() => {
    if (!match || match.phase !== 'preparing' || match.players[me].ready || !data?.controller || intro) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        await document.fonts?.ready;
        if (!cancelled) await send({ action: 'ready', tab: tab.current, matchId: match.id });
      })().catch(e => { if (!cancelled) setError(e.message); });
    }, 150);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [match, me, data?.controller, intro, send]);

  useEffect(() => {
    if (pending.current && match?.question?.id !== pending.current.questionId) {
      pending.current = null; setRetryAnswer(false);
    }
  }, [match?.question?.id]);

  useEffect(() => {
    if (!result || result.winner === null) return;
    const target = result.winner === me ? rightHud.current : leftHud.current;
    function measure() {
      const a = damageNode.current?.getBoundingClientRect(), b = target?.getBoundingClientRect();
      if (a && b) setTrajectory({ x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2) });
    }
    measure(); window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [result, me]);

  useEffect(() => {
    if (!match || terminal) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [match, terminal]);

  useEffect(() => {
    if (!confirmExit) return;
    const original = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>('.duel-dialog');
    const buttons = dialog?.querySelectorAll<HTMLButtonElement>('button');
    buttons?.[0]?.focus();
    function keys(event: KeyboardEvent) {
      if (event.key === 'Escape') setConfirmExit(false);
      if (event.key === 'Tab' && buttons?.length) {
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); original?.focus(); };
  }, [confirmExit]);

  async function action(action: 'join' | 'cancel' | 'leave') {
    if (busy) return;
    if (action === 'cancel') autoSearch.current = false;
    if (action === 'join') autoSearch.current = true;
    setBusy(true);
    try {
      const state = await send({ action, tab: tab.current, ...(action === 'leave' ? { matchId: match?.id } : {}), ...(action === 'join' ? { mode } : {}) });
      if (action === 'cancel' && !state.match && !state.typing && !state.karuta && !state.tug) router.push('/duels');
      if (action === 'join') router.push(`/duels/buscar?modo=${mode}`);
      setConfirmExit(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão.'); }
    finally { setBusy(false); }
  }

  async function answer(value?: string) {
    if (sending.current || !match || !data?.controller) return;
    const q = match.question;
    if (!pending.current && q && value !== undefined) pending.current = { action: 'answer', tab: tab.current, matchId: match.id, round: match.round, questionId: q.id, requestId: crypto.randomUUID(), value };
    if (!pending.current) return;
    const submitted = pending.current;
    sending.current = true; setBusy(true); setRetryAnswer(false);
    try { await send(submitted); pending.current = null; }
    catch (e) {
      if (current.current?.match?.question?.id === submitted.questionId) { setError(e instanceof Error ? e.message : 'Falha ao enviar.'); setRetryAnswer(true); }
      else { pending.current = null; setRetryAnswer(false); }
    }
    finally { sending.current = false; setBusy(false); }
  }

  function hud(index: number, own: boolean) {
    if (!match) return null;
    const p = match.players[index];
    let hp = p.hp;
    if (showingResult && result) {
      const progress = Math.max(0, Math.min(1, (resultElapsed - 3400) / 750));
      hp = Math.round(result.hpBefore[index] + (result.hpAfter[index] - result.hpBefore[index]) * progress);
    }
    const hit = showingResult && result?.winner === 1 - index && resultElapsed >= 3400 && resultElapsed < 4150;
    const multiplier = showingResult && result?.winner === index && resultElapsed < 4400 ? Math.max(1, p.multiplier - .5) : p.multiplier;
    return <DuelPlayerCard ref={own ? leftHud : rightHud} name={own ? 'Você' : p.name} avatar={p.avatar} side={own ? 'me' : 'rival'} connected={p.connected}
      className={hit ? 'is-hit' : ''} aside={<span className="duel-multiplier">DMG {multi(multiplier)}</span>}
      overlay={hit ? <b className="duel-hit-label">−{number(result!.effective)} HP</b> : null}>
      <div className="duel-card-hp">
        <div className="duel-hp-label"><Heart size={13} fill="currentColor"/><span>{number(hp)} / 1.000 HP</span></div>
        <div className="duel-hp-track" role="meter" aria-label={`Vida de ${p.name}`} aria-valuemin={0} aria-valuemax={1000} aria-valuenow={hp}>
          <i className="duel-hp-residual" style={{ width: `${(showingResult && result ? result.hpBefore[index] : hp) / 10}%`, opacity: hit ? 1 : 0 }}/><i style={{ width: `${hp / 10}%` }}/>
        </div>
      </div>
    </DuelPlayerCard>;
  }

  const remaining = match ? Math.max(0, Math.ceil((match.deadlineAt - now) / 1000)) : 60;
  const q = match?.question;
  // Feedback de cada resposta (o servidor devolve só se a SUA resposta estava certa; nunca a alternativa correta nem dados do adversário).
  // Aparece sem atrasar a próxima questão, porque o tempo de resposta vale pontos: um brilho verde/vermelho nas bordas da tela,
  // fora da área de leitura, e o anúncio em texto para leitores de tela (a cor sozinha não basta).
  const myAnswers = match?.myAnswers ?? [];
  const seenAnswers = useRef<{ round: number; count: number } | null>(null);
  const [flash, setFlash] = useState<{ correct: boolean; key: number; n: number } | null>(null);
  useEffect(() => {
    if (!match) { seenAnswers.current = null; return; }
    const previous = seenAnswers.current;
    seenAnswers.current = { round: match.round, count: myAnswers.length };
    if (previous && previous.round === match.round && myAnswers.length > previous.count) {
      const correct = myAnswers[myAnswers.length - 1];
      playSfx(correct ? 'correct' : 'wrong');
      setFlash({ correct, key: Date.now(), n: myAnswers.length });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.round, myAnswers.length, !!match]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 850);
    return () => clearTimeout(timer);
  }, [flash]);
  const stats = match?.stats[me];
  const won = match?.winner === match?.players[me].id;
  const finished = terminal && !showingResult;
  // Sons do duelo: contagem, largada, golpe de dano e resultado final.
  const countSecond = match && countdown && match.startsAt - now <= 3000 ? Math.ceil((match.startsAt - now) / 1000) : 0;
  const hitMoment = showingResult && !!result && result.winner !== null && resultElapsed >= 3400;
  const resultKey = match?.phase === 'finished' && finished ? (won ? 'win' : 'lose') : null;
  const wasCounting = useRef(false);
  useEffect(() => { if (countSecond > 0) { playSfx('tick'); wasCounting.current = true; } else if (wasCounting.current && match?.phase === 'playing') { wasCounting.current = false; playSfx('go'); } }, [countSecond, match?.phase]);
  useEffect(() => { if (hitMoment) playSfx('hit'); }, [hitMoment, result?.at]);
  useEffect(() => { if (resultKey) playSfx(resultKey); }, [resultKey]);
  const countProgress = Math.max(0, Math.min(1, resultElapsed / 1800));
  const eased = 1 - Math.pow(1 - countProgress, 3);
  const damageProgress = Math.max(0, Math.min(1, (resultElapsed - 2900) / 500));
  const damageStyle = { '--flight-x': `${trajectory.x * damageProgress}px`, '--flight-y': `${trajectory.y * damageProgress}px`, '--boost': resultElapsed >= 2400 && resultElapsed < 2750 ? '1.22' : '1' } as CSSProperties;

  if (data?.tug) return <TugArena data={data} game={data.tug} now={now} tab={tab.current} send={send} error={error} viewport={viewport} />;
  if (data?.karuta) return <KarutaArena data={data} game={data.karuta} now={now} tab={tab.current} send={send} serverNow={serverNow} error={error} />;
  if (data?.typing) return <KanaClimbArena data={data} race={data.typing} now={now} tab={tab.current} send={send} onProgress={setTypingProgress} error={error} />;

  return <main className={`duel-arena ${match ? 'has-players' : ''} ${!intro && match?.phase === 'preparing' ? 'is-preparing' : ''} ${viewport && viewport.height < 500 ? 'is-compact' : ''}`} style={viewport ? { height: viewport.height, top: viewport.top, bottom: 'auto' } : undefined}>
    <header className="duel-header"><button type="button" className="duel-exit" onClick={() => data && !data.controller ? router.push('/duels') : match && !terminal ? setConfirmExit(true) : data?.queueSince ? void action('cancel') : router.push('/duels')}><ArrowLeft size={21}/><span>{match ? 'Duelo ao vivo' : 'Voltar'}</span></button>
      <div className="duel-title"><h1><Swords size={25}/> Duelo</h1><p>{match?.round ? `Rodada ${match.round}` : 'NihongoClimb'}</p>
        {match && <div className="duel-progress" aria-label={`${match.answered} de 5 questões respondidas`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < match.answered ? `done ${myAnswers[i] === true ? 'right' : myAnswers[i] === false ? 'wrong' : ''}` : i === match.answered ? 'current' : ''}/>)}</div>}
      </div>
      <div className={`duel-clock ${remaining <= 10 && match?.phase === 'playing' && !countdown ? 'is-urgent' : ''}`}><Timer size={23}/><span>{match?.phase === 'playing' && !countdown ? `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}` : '01:00'}</span></div>
    </header>
    {/* quem disputa fica no topo, logo abaixo da barra */}
    {match && <div className="duel-players">{hud(me, true)}<DuelVersus />{hud(opponent, false)}</div>}

    <section className="duel-center">
      {!eligible ? <div className="duel-panel duel-message"><LockKeyhole/><small>ARENA BLOQUEADA</small><h2>O primeiro passo vem antes do duelo.</h2><p>Conclua todas as atividades do primeiro módulo de Hiragana para enfrentar seus amigos.</p><Link href="/dashboard" className="duel-button">Voltar à jornada</Link></div>
      : !match && data && !data.controller ? <div className="duel-panel duel-message"><Shield/><h2>Busca aberta em outra aba</h2><p>Continue na aba original. Se ela foi fechada, esta assume o controle em alguns segundos.</p></div>
      : !match ? <div className="duel-panel duel-message"><div className="duel-search-symbol"><Swords size={60}/><span/></div><small>{(data?.queueMode ?? mode) === 'tug' ? 'CABO DE GUERRA · 綱引き' : (data?.queueMode ?? mode) === 'typing' ? 'KANACLIMB · CORRIDA DE DIGITAÇÃO' : (data?.queueMode ?? mode) === 'karuta' ? 'KARUTA · かるた' : 'ENCONTRE SEU ADVERSÁRIO'}</small><h2>{data?.queueSince !== null && data ? 'Procurando adversário...' : matchId ? 'Recuperando duelo...' : 'Preparando a busca...'}</h2><p>{(data?.queueMode ?? mode) === 'tug' ? 'Acerte para puxar a corda para o seu lado.' : (data?.queueMode ?? mode) === 'typing' ? 'Quem vencer três fases primeiro chega ao topo.' : (data?.queueMode ?? mode) === 'karuta' ? 'Ouça a carta e pegue antes do adversário.' : 'Conhecimento, precisão e um pouco de velocidade.'}</p>
        {data?.queueSince !== null && data && <><strong className="duel-search-time">{Math.max(0, Math.floor((now - data.queueSince) / 1000))}s</strong><button className="duel-button secondary" disabled={busy} onClick={() => void action('cancel')}>Cancelar busca</button></>}
        {error && (matchId ? <Link className="duel-button" href="/dashboard">Voltar ao início</Link> : <button className="duel-button" disabled={busy} onClick={() => void action('join')}>Tentar novamente</button>)}
      </div>
      : intro ? <div className="duel-intro" aria-label="Adversário encontrado"><div><Avatar src={match.players[me].avatar} name={match.players[me].name} size="xl"/><h2>{match.players[me].name}</h2></div><strong>VS</strong><div><Avatar src={match.players[opponent].avatar} name={match.players[opponent].name} size="xl"/><h2>{match.players[opponent].name}</h2></div></div>
      : finished ? <div className="duel-panel duel-message duel-final"><Trophy size={40}/><small>{match.phase === 'cancelled' ? 'PARTIDA CANCELADA' : won ? '勝利' : '敗北'}</small><h2>{match.phase === 'cancelled' ? 'Até o próximo encontro.' : won ? 'Vitória!' : 'Derrota'}</h2><p>{match.reason === 'connection' ? 'A partida terminou por perda de conexão.' : match.reason === 'surrender' ? 'A partida terminou por desistência.' : match.reason === 'preparation' ? 'Não foi possível preparar os dois jogadores a tempo.' : `Um bom confronto com ${match.players[opponent].name}.`}</p>
        {stats && <div className="duel-final-stats"><div><strong>{stats.rounds}</strong><span>Rodadas</span></div><div><strong>{stats.correct}/{stats.total}</strong><span>Acertos</span></div><div><strong>{stats.accuracy}%</strong><span>Precisão</span></div><div><strong>{stats.averageMs === null ? '—' : `${(stats.averageMs / 1000).toFixed(1)}s`}</strong><span>Tempo médio</span></div><div><strong>{number(stats.damage)}</strong><span>Dano causado</span></div><div><strong>{multi(stats.multiplier)}</strong><span>Maior dano ×</span></div></div>}
        <div className="duel-actions"><button className="duel-button" disabled={busy} onClick={() => void action('join')}>Jogar novamente</button><Link className="duel-button secondary" href="/dashboard">Voltar ao início</Link></div>
      </div>
      : !data?.controller ? <div className="duel-panel duel-message"><Shield/><h2>Duelo aberto em outra aba</h2><p>Continue na aba original. Se ela foi fechada, esta assume o controle em alguns segundos.</p></div>
      : match.phase === 'preparing' ? <div className="duel-panel duel-message"><LoaderCircle className="duel-spin"/><small>PREPARANDO A ARENA</small><h2>Aguardando os dois jogadores</h2><p>A rodada começa ao mesmo tempo para vocês.</p><div className="duel-ready">{match.players.map(p => <span key={p.id}>{p.name}: {p.ready ? 'pronto' : 'carregando'}</span>)}</div></div>
      : countdown ? <div className="duel-countdown"><small>PREPARE-SE</small><strong key={Math.ceil((match.startsAt - now) / 1000)}>{match.startsAt - now > 3000 ? '準備' : Math.ceil((match.startsAt - now) / 1000)}</strong><span>As mesmas questões. O seu ritmo.</span></div>
      : match.phase === 'results' && result ? <div className="duel-panel duel-results"><small>RODADA {match.round} · APURAÇÃO</small><h2>{resultElapsed < 1800 ? 'Cada acerto conta.' : result.winner === null ? 'Empate — sem dano' : result.winner === me ? 'Sua vantagem virou ataque.' : 'Prepare a defesa.'}</h2>
        <div className="duel-scoreboard"><div><span>Você</span><strong>{number(result.scores[me] * eased)}</strong></div><Swords/><div><span>{match.players[opponent].name}</span><strong>{number(result.scores[opponent] * eased)}</strong></div></div>
        <div className="duel-damage-origin" ref={damageNode}>{resultElapsed >= 1800 && result.winner !== null && resultElapsed < 3400 && <div className="duel-damage" style={damageStyle}><small>{resultElapsed < 2400 ? 'DIFERENÇA' : 'DANO'}</small><strong>{number(resultElapsed < 2500 ? result.base : result.damage)}</strong>{result.multiplier > 1 && resultElapsed >= 2000 && resultElapsed < 2900 && <b className={resultElapsed >= 2400 ? 'is-colliding' : ''}>×{result.multiplier.toFixed(1)}</b>}</div>}{result.winner === null && <span>As vidas e os multiplicadores foram preservados.</span>}</div>
      </div>
      : q ? <div className={`duel-stage duel-question ${q.format === 'connections' ? 'is-connections' : ''}`} key={q.id}>
        <QuestionStage question={q} serverOnly srTitle={`Questão ${match.answered + 1} de 5`} onAnswer={v => void answer(v)} disabled={busy || retryAnswer || remaining === 0} />
        {busy && <span className="duel-saving" role="status">Enviando resposta...</span>}{retryAnswer && <button className="duel-button" onClick={() => void answer()}>Reenviar a mesma resposta</button>}
      </div>
      : <div className="duel-panel duel-message"><Shield size={40}/><small>{match.answered === 5 ? 'CINCO QUESTÕES CONCLUÍDAS' : 'TEMPO ENCERRADO'}</small><h2>Aguardando o adversário</h2><p>A apuração começa assim que os dois terminarem ou o tempo acabar.</p></div>}
    </section>
    {flash && <div key={flash.key} className={`duel-edge ${flash.correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true"/>}
    <span className="sr-only" role="status" aria-live="polite" data-testid="duel-answer-status">{flash ? `Questão ${flash.n}: ${flash.correct ? 'acertou!' : 'errou.'}` : ''}</span>
    {error && <div className="duel-error" role="alert"><WifiOff size={16}/>{error}</div>}
    {data?.local && <span className="duel-local">Desenvolvimento local · memória deste servidor</span>}
    {confirmExit && <div className="duel-dialog-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="duel-exit-title" className="duel-panel duel-dialog"><h2 id="duel-exit-title">Sair do duelo?</h2>{match?.phase === 'preparing' ? <p>A preparação será cancelada.</p> : <p>O duelo continua em andamento e você pode voltar a ele pelo início. Se ficar fora por mais de um minuto ou desistir, <strong>{match?.players[opponent].name}</strong> vence na hora.</p>}<div className="duel-actions"><button autoFocus className="duel-button" onClick={() => setConfirmExit(false)}>Continuar duelo</button>{match?.phase !== 'preparing' && <button className="duel-button secondary" onClick={() => router.push('/dashboard')}>Sair e voltar depois</button>}<button className="duel-button secondary is-danger" disabled={busy} onClick={() => void action('leave')}>{match?.phase === 'preparing' ? 'Cancelar partida' : 'Desistir'}</button></div></section></div>}
    <span className="sr-only" aria-live="polite">{match?.phase === 'results' ? `Rodada ${match.round} encerrada. Apurando pontuações.` : finished ? won ? 'Você venceu o duelo.' : 'Duelo encerrado.' : ''}</span>
  </main>;
}
