'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Layers, LoaderCircle, MousePointerClick, Shield, Snowflake, Swords, Volume2, WifiOff, X } from 'lucide-react';
import { playSfx } from '@/lib/audio/sfx';
import { playJapaneseText, preloadJapaneseText, prepareJapaneseText } from '@/lib/audio/speech';
import { KARUTA, type DuelCommand, type DuelSnapshot, type PublicKaruta } from '@/lib/duels/types';
import { DuelPlayerCard, DuelVersus } from '../DuelPlayerCard';
import { DuelResult, countLabel, type DuelOutcome, type DuelResultSide } from '../result/DuelResult';
import { JankenTiebreak } from '../janken/JankenTiebreak';
import './Karuta.css';

const ME_COLOR = '#ef4444', RIVAL_COLOR = '#5aa9ff';
const hash = (text: string) => { let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return Math.abs(h); };

interface Props {
  data: DuelSnapshot;
  game: PublicKaruta;
  now: number;
  tab: string;
  send: (command: DuelCommand) => Promise<DuelSnapshot>;
  /** Relógio do servidor (para tocar a voz no mesmo instante nas duas telas). */
  serverNow: () => number;
  error: string;
}

/**
 * Karuta: as cartas ficam numa mesa em perspectiva; a voz lê uma e quem clicar primeiro nela leva (a carta acende na
 * cor de quem pegou e voa para o card dessa pessoa). Clique errado mostra "−1s" e congela por um segundo.
 */
export function KarutaArena({ data, game, now, tab, send, serverNow, error }: Props) {
  const router = useRouter();
  const me = game.me, rival = 1 - me;
  const [pendingGrab, setPendingGrab] = useState<{ cardId: string; turn: number } | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  // Quem chegou pelo botão "Buscar partida" já interagiu com a página: o navegador deixa tocar sem pedir toque.
  // Só quem abre a partida recarregando a página precisa tocar uma vez (regra do próprio navegador).
  const [audioReady, setAudioReady] = useState(() => typeof navigator === 'undefined' || (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive !== false);
  const [preparation, setPreparation] = useState<{key:string;error?:string}>();
  const [audioRetry, setAudioRetry] = useState(0);
  const [testedMatch, setTestedMatch] = useState('');
  const [confirmedMatch, setConfirmedMatch] = useState('');
  const audioKey = JSON.stringify([game.id,audioRetry,...game.cards.map(card=>card.text)]);
  const prepared = preparation?.key === audioKey && !preparation.error;
  const cardsRef = useRef(new Map<string, HTMLButtonElement>());
  const meCard = useRef<HTMLDivElement>(null), rivalCard = useRef<HTMLDivElement>(null);

  const terminal = game.phase === 'finished' || game.phase === 'cancelled';
  const countdown = game.phase === 'playing' && now < game.readAt;
  const reading = game.phase === 'playing' && !countdown;
  const frozen = game.players[me].frozenUntil > now;
  const result = game.result && game.phase === 'reveal' ? game.result : null;
  const remaining = game.cards.filter((c) => c.resolvedAt === null).length;
  // o clique em andamento só vale para a vez em que foi feito
  const pending = pendingGrab && pendingGrab.turn === game.turn ? pendingGrab.cardId : null;

  // som: navegadores só deixam a voz tocar depois de um toque/tecla na página
  useEffect(() => {
    const unlock = () => setAudioReady(true);
    window.addEventListener('pointerdown', unlock, { once: true }); window.addEventListener('keydown', unlock, { once: true });
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);
  // Cada vez nova: o texto chega um pouco antes e a voz é AGENDADA para o instante da leitura (relógio do servidor),
  // então as duas telas falam juntas — em vez de cada uma tocar quando a sua consulta chega.
  const readTurn = useRef(0);
  useEffect(() => {
    if (!game.reading || game.turn === readTurn.current) return;
    readTurn.current = game.turn;
    const text = game.reading;
    preloadJapaneseText(text);   // sem voz japonesa no navegador, o áudio do servidor já fica baixado na hora de tocar
    const timer = setTimeout(() => playJapaneseText(text), Math.max(0, game.readAt - serverNow()));
    return () => clearTimeout(timer);
  }, [game.reading, game.turn, game.readAt, serverNow]);

  // Preparation includes all possible readings; a failed download never marks this player ready.
  useEffect(() => {
    if (game.phase !== 'preparing') return;
    const request = new AbortController();
    let active = true;
    const timeout = setTimeout(()=>request.abort(new Error('O áudio demorou demais. Tente novamente.')),10000);
    const [, , ...texts] = JSON.parse(audioKey) as string[];
    void Promise.all([...new Set(texts)].map(text=>prepareJapaneseText(text,request.signal)))
      .then(()=>{if(active)setPreparation({key:audioKey});})
      .catch(error=>{if(active)setPreparation({key:audioKey,error:error instanceof Error?error.message:'Áudio indisponível.'});})
      .finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);request.abort();};
  }, [audioKey,game.phase]);

  // Only an explicit confirmation after hearing the sample permits the match to start.
  useEffect(() => {
    if (game.phase !== 'preparing' || game.players[me].ready || !data.controller || !prepared || confirmedMatch !== game.id) return;
    const timer = setTimeout(() => { void send({ action: 'ready', tab, matchId: game.id }).catch(() => undefined); }, 400);
    return () => clearTimeout(timer);
  }, [game.phase, game.players, me, data.controller, send, tab, game.id, prepared,confirmedMatch]);

  // a carta pega voa até o card de quem pegou: mede o caminho quando o resultado chega
  // (é uma medida de tela, não estado: vai direto nas variáveis CSS da carta que a animação usa)
  useLayoutEffect(() => {
    if (!result || result.winner === null) return;
    const card = cardsRef.current.get(result.cardId), target = (result.winner === me ? meCard : rivalCard).current;
    if (!card || !target) return;
    const a = card.getBoundingClientRect(), b = target.getBoundingClientRect();
    card.style.setProperty('--fly-x', `${b.left + 40 - (a.left + a.width / 2)}px`);
    card.style.setProperty('--fly-y', `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
  }, [result, me]);

  // sons do resultado e do fim
  const lastResult = useRef('');
  useEffect(() => {
    if (!game.result) return;
    const key = `${game.turn}-${game.result.winner}`;
    if (key === lastResult.current) return;
    lastResult.current = key;
    playSfx(game.result.winner === me ? 'correct' : game.result.winner === null ? 'tap' : 'link');
  }, [game.result, game.turn, me]);
  const countSecond = countdown && game.readAt - now <= 3000 && game.turn === 1 ? Math.ceil((game.readAt - now) / 1000) : 0;
  useEffect(() => { if (countSecond > 0) playSfx('tick'); }, [countSecond]);
  const won = game.winner === game.players[me].id;
  useEffect(() => { if (game.phase === 'finished') playSfx(won ? 'win' : 'lose'); }, [game.phase, won]);

  useEffect(() => {
    if (terminal) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [terminal]);

  async function grab(cardId: string) {
    setAudioReady(true);
    if (!reading || frozen || pending || result) return;
    setPendingGrab({ cardId, turn: game.turn });
    try {
      const state = await send({ action: 'grab', tab, matchId: game.id, turn: game.turn, cardId, requestId: crypto.randomUUID() });
      const after = state.karuta;
      if (after && after.misses.some((m) => m.by === me && m.cardId === cardId)) playSfx('wrong');
    } catch { /* congelado ou cedo demais: o estado seguinte mostra */ }
    finally { setPendingGrab(null); }
  }

  function replay() { setAudioReady(true); if (game.reading) playJapaneseText(game.reading); }

  const timeLeft = reading ? Math.max(0, game.deadlineAt - now) / KARUTA.turnMs : 0;
  const label = countdown ? (game.turn === 1 ? (countSecond ? String(countSecond) : 'prepare-se') : 'próxima carta…')
    : result ? (result.winner === me ? 'Você pegou!' : result.winner === null ? 'Ninguém pegou' : `${game.players[rival].name} pegou`)
    : reading ? (audioReady ? 'ouça…' : 'toque para ouvir') : '';
  const stats = (index: number) => {
    const p = game.players[index];
    return <><span><Layers size={15} aria-hidden="true" />{p.cards} {p.cards === 1 ? 'carta' : 'cartas'}</span><i aria-hidden="true" /><span><X size={15} aria-hidden="true" />{p.wrong} {p.wrong === 1 ? 'erro' : 'erros'}</span></>;
  };
  const outcome: DuelOutcome = game.phase === 'cancelled' ? 'cancelled' : game.reason === 'draw' ? 'draw' : won ? 'victory' : 'defeat';
  const winner = game.players.find(player => player.id === game.winner);
  const loser = game.players.find(player => player.id !== game.winner);
  const resultMessage = outcome === 'cancelled' ? 'Não foi possível preparar os dois jogadores a tempo.'
    : game.reason === 'janken' ? `As cartas empataram. ${won ? 'Você venceu' : `${winner?.name ?? 'O adversário'} venceu`} no jo-ken-pô.`
    : game.reason === 'surrender' ? `${loser?.name ?? 'O adversário'} desistiu.`
    : game.reason === 'connection' ? `${loser?.name ?? 'O adversário'} perdeu a conexão.`
    : outcome === 'draw' ? 'O duelo de Karuta terminou empatado.'
    : won ? 'Você venceu o duelo de Karuta.' : `${winner?.name ?? 'O adversário'} venceu o duelo de Karuta.`;
  const resultSides: [DuelResultSide, DuelResultSide] | undefined = outcome === 'cancelled' ? undefined : [me, rival].map(index => {
    const player = game.players[index];
    return { id: player.id, name: player.name, avatar: player.avatar, winner: game.winner === player.id,
      value: player.cards, label: countLabel(player.cards, 'carta', 'cartas') };
  }) as [DuelResultSide, DuelResultSide];
  const showPlayers = game.phase !== 'preparing' && !terminal;

  return <main className={`duel-arena karuta-arena ${showPlayers ? 'has-players' : ''}`}>
    <header className="duel-header">
      <button type="button" className="duel-exit" onClick={() => terminal ? router.push('/duels') : setConfirmExit(true)}><ArrowLeft size={21} /><span>{terminal ? 'Voltar' : 'Duelo ao vivo'}</span></button>
      <div className="duel-title"><h1><Swords size={25} /> Duelo</h1><p>{data.practice ? 'Prática · ' : ''}Karuta{game.phase === 'janken' ? ' · desempate' : game.turn && !terminal ? ` · ${game.turn}ª leitura` : ''}</p></div>
      <div className="duel-clock karuta-left" aria-label={`${remaining} cartas restantes`}><Layers size={21} /><span><small>Cartas restantes</small>{remaining}</span></div>
    </header>

    {showPlayers && <div className="duel-players">
      <DuelPlayerCard ref={meCard} name="Você" avatar={game.players[me].avatar} side="me" connected={game.players[me].connected}
        className={frozen ? 'is-frozen' : ''} aside={frozen ? <span className="karuta-frozen-chip"><Snowflake size={13} />congelado</span> : null}>{stats(me)}</DuelPlayerCard>
      <DuelVersus />
      <DuelPlayerCard ref={rivalCard} name={game.players[rival].name} avatar={game.players[rival].avatar} side="rival" connected={game.players[rival].connected}
        className={game.players[rival].frozenUntil > now ? 'is-frozen' : ''}>{stats(rival)}</DuelPlayerCard>
    </div>}

    <section className="duel-center karuta-center">
      {game.phase === 'preparing' ? <div className="duel-panel duel-message"><LoaderCircle className="duel-spin" /><small>ARRUMANDO A MESA</small><h2>Confira o áudio antes de jogar</h2><p>As cartas são distribuídas quando os dois confirmarem que conseguem ouvir.</p>
        {preparation?.key===audioKey && preparation.error ? <><p role="alert">{preparation.error}</p><button className="duel-button" onClick={()=>setAudioRetry(value=>value+1)}>Tentar carregar novamente</button></>
        : !prepared ? <p role="status">Carregando as pronúncias…</p>
        : game.players[me].ready || confirmedMatch===game.id ? <p role="status">Você está pronto. Aguardando o outro jogador…</p>
        : <div className="duel-actions"><button className="duel-button secondary" onClick={()=>{setAudioReady(true);if(playJapaneseText(game.cards[0]?.text ?? 'あ'))setTestedMatch(game.id);}}>Testar áudio</button>
          <button className="duel-button" disabled={testedMatch!==game.id || !data.controller} onClick={()=>setConfirmedMatch(game.id)}>Ouvi. Estou pronto</button></div>}
      </div>
      : terminal ? <DuelResult practice={data.practice} outcome={outcome} message={resultMessage} sides={resultSides} againHref="/duels/buscar?modo=karuta"
          headDecoration={<div className="karuta-result-decoration" aria-hidden="true">{[0, 1].map(side => <div className="karuta-result-pair" key={side}>{game.cards.slice(side * 2, side * 2 + 2).map(card => <div className="karuta-result-card" key={card.id} lang="ja"><span className={`karuta-text is-${Math.min([...card.text].length, 5)}`}>{card.text}</span></div>)}</div>)}</div>} />
      : game.phase === 'janken' && data.controller ? <JankenTiebreak matchId={game.id} janken={game.janken!} me={game.me} names={game.players.map((p) => p.name)} score={[game.players[0].cards, game.players[1].cards]} now={now} tab={tab} send={send} />
      : !data.controller ? <div className="duel-panel duel-message"><Shield /><h2>Duelo aberto em outra aba</h2><p>Continue na aba original. Se ela foi fechada, esta assume o controle em alguns segundos.</p></div>
      : <div className="karuta-board">
          <div className={`karuta-reader ${reading && now - game.readAt < 1800 ? 'is-speaking' : ''} ${result ? (result.winner === me ? 'is-me' : result.winner === null ? 'is-none' : 'is-rival') : ''}`}>
            <span className="karuta-waves" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>
            <button type="button" className={`karuta-speaker ${reading && !audioReady ? 'needs-tap' : ''}`} onClick={replay} disabled={!game.reading} aria-label="Ouvir de novo">
              <svg className="karuta-timer" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1" style={{ strokeDashoffset: 1 - timeLeft }} /></svg>
              <Volume2 size={30} aria-hidden="true" />
            </button>
            <span className="karuta-waves" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': 8 - i } as CSSProperties} />)}</span>
            <p className="karuta-label" role="status" key={label}>{label}</p>
          </div>

          <div className="karuta-table-wrap">
            <div className={`karuta-table ${frozen ? 'is-frozen' : ''}`}>
              {game.cards.map((card, i) => {
                const taking = result && result.cardId === card.id;
                const gone = card.resolvedAt !== null && !taking;
                const miss = game.misses.find((m) => m.cardId === card.id);
                const h = hash(card.id);
                const style = {
                  '--tilt': `${(h % 7) - 3}deg`, '--nudge': `${(h % 5) - 2}px`, '--deal': `${i * 70}ms`,
                  '--owner': taking && result!.winner !== null ? (result!.winner === me ? ME_COLOR : RIVAL_COLOR) : undefined,
                } as CSSProperties;
                const size = [...card.text].length;
                return <div key={card.id} className="karuta-slot">
                  <button type="button" ref={(el) => { if (el) cardsRef.current.set(card.id, el); else cardsRef.current.delete(card.id); }}
                    className={`karuta-card ${gone ? 'is-gone' : ''} ${taking ? (result!.winner === null ? 'is-missed' : 'is-taken') : ''} ${pending === card.id ? 'is-pending' : ''} ${miss ? 'is-wrong' : ''}`}
                    style={style} disabled={gone || !reading || frozen || !!result} onClick={() => void grab(card.id)} aria-label={`Carta ${card.text}`} lang="ja">
                    <span className={`karuta-text is-${Math.min(size, 5)}`}>{card.text}</span>
                    {taking && result!.winner !== null && <b className="karuta-badge">✓ {result!.winner === me ? 'Você pegou!' : `${game.players[rival].name} pegou!`}</b>}
                    {miss && <b className={`karuta-miss ${miss.by === me ? 'is-me' : 'is-rival'}`}><X size={13} />−1s</b>}
                  </button>
                </div>;
              })}
              {frozen && <span className="karuta-freeze" aria-live="polite"><Snowflake size={18} />Congelado</span>}
            </div>
          </div>
          <p className="karuta-hint"><MousePointerClick size={16} aria-hidden="true" />Clique na carta que você ouviu · erro congela 1 segundo</p>
        </div>}
    </section>

    {error && <div className="duel-error" role="alert"><WifiOff size={16} />{error}</div>}
    {data.local && <span className="duel-local">Desenvolvimento local · memória deste servidor</span>}
    {confirmExit && <div className="duel-dialog-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="karuta-exit-title" className="duel-panel duel-dialog"><h2 id="karuta-exit-title">Sair do duelo?</h2>{game.phase === 'preparing' ? <p>A preparação será cancelada.</p> : <p>Se ficar fora por mais de um minuto ou desistir, <strong>{game.players[rival].name}</strong> vence na hora.</p>}
      <div className="duel-actions"><button autoFocus className="duel-button" onClick={() => setConfirmExit(false)}>Continuar</button>{game.phase !== 'preparing' && <button className="duel-button secondary" onClick={() => router.push('/dashboard')}>Sair e voltar depois</button>}<button className="duel-button secondary" onClick={() => { void send({ action: 'leave', tab, matchId: game.id }).then(() => router.push('/duels')).catch(() => undefined); }}>{game.phase === 'preparing' ? 'Cancelar' : 'Desistir'}</button></div>
    </section></div>}
  </main>;
}
