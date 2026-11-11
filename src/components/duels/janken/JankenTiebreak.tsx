'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { Hand, HandFist } from 'lucide-react';
import { playSfx } from '@/lib/audio/sfx';
import { JANKEN, type DuelCommand, type DuelSnapshot, type JankenPick, type PublicJanken } from '@/lib/duels/types';
import './Janken.css';

type IconProps = { size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' };

/** Mão fazendo "tesoura" (o "dois", チョキ) no mesmo traço dos ícones do lucide — o lucide não tem essa mão. */
function ScissorsHand({ size = 24, strokeWidth = 2, ...rest }: IconProps) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...rest}>
    <path d="M10.2 11.3 7.6 4.4a1.75 1.75 0 0 1 3.3-1.2l2.2 6.3" />
    <path d="M13.1 9.5 14.6 3a1.75 1.75 0 0 1 3.4.8l-1.4 6.4" />
    <path d="M16.6 10.2a1.9 1.9 0 0 1 3.4 1.2v2.8a7.8 7.8 0 0 1-7.8 7.8h-.9a6.3 6.3 0 0 1-6.3-6.3v-2.2a1.9 1.9 0 0 1 3.4-1.1" />
    <path d="M16.6 10.2v3.2" />
    <path d="M8.4 12.4c1.6-1.3 4.4-1.5 6.2 0" />
  </svg>;
}

const PICKS: { id: JankenPick; label: string; kana: string; icon: (props: IconProps) => React.ReactNode }[] = [
  { id: 'rock', label: 'Pedra', kana: 'グー', icon: HandFist },
  { id: 'paper', label: 'Papel', kana: 'パー', icon: Hand },
  { id: 'scissors', label: 'Tesoura', kana: 'チョキ', icon: ScissorsHand },
];
const iconFor = (pick: JankenPick) => PICKS.find((p) => p.id === pick)!.icon;
/** Tempo da animação "じゃん・けん・ぽん" antes de abrir as mãos. */
const SHAKE_MS = 1300;

interface Props {
  matchId: string;
  janken: PublicJanken;
  /** Índice do jogador desta tela. */
  me: number;
  /** Nomes na ordem dos jogadores da partida. */
  names: string[];
  /** Placar empatado mostrado no "EMPATE" (cartas no Karuta). Sem ele, aparece só `tieText`. */
  score?: [number, number];
  /** Frase do "EMPATE" (ex.: "A corda terminou no centro."). */
  tieText?: string;
  now: number;
  tab: string;
  send: (command: DuelCommand) => Promise<DuelSnapshot>;
}

/**
 * Desempate de todos os duelos no jo-ken-pô (Karuta, Cabo de guerra): a tensão do "EMPATE", a escolha sem ver a do outro, as mãos que tremem no
 * "じゃん・けん・ぽん" e abrem juntas. あいこ repete; acaba no primeiro que perder.
 */
export function JankenTiebreak({ matchId, janken: j, me, names, score, tieText, now, tab, send }: Props) {
  const rival = 1 - me;
  const [sending, setSending] = useState<{ round: number; pick: JankenPick } | null>(null);
  const last = j.history.at(-1);
  // a rodada atual já tem resultado (estamos na revelação) quando o histórico alcança o número dela
  const revealed = j.history.length >= j.round ? last ?? null : null;
  const intro = j.round === 1 && !revealed && now < j.startsAt;
  const picking = !revealed && now >= j.startsAt && now < j.deadlineAt;
  const elapsed = revealed ? now - revealed.at : 0;
  const opened = revealed && elapsed >= SHAKE_MS;
  const left = picking ? Math.max(0, j.deadlineAt - now) : 0;
  const urgent = picking && left < 2000;
  const myPick = (sending && sending.round === j.round ? sending.pick : null) ?? j.myPick;

  async function choose(pick: JankenPick) {
    if (!picking || myPick) return;
    setSending({ round: j.round, pick });
    playSfx('tap');
    try { await send({ action: 'janken', tab, matchId, round: j.round, pick }); }
    catch { setSending(null); }
  }

  // batidas de coração na introdução e nos últimos segundos; golpe na revelação
  const beat = intro ? Math.ceil((j.startsAt - now) / 800) : urgent ? Math.ceil(left / 500) : 0;
  useEffect(() => { if (beat > 0) playSfx('tick'); }, [beat]);
  const shakeBeat = revealed && !opened ? Math.min(3, Math.floor(elapsed / (SHAKE_MS / 3)) + 1) : 0;
  useEffect(() => { if (shakeBeat > 0) playSfx('tick'); }, [shakeBeat]);
  useEffect(() => { if (opened) playSfx(revealed!.winner === null ? 'link' : 'hit'); }, [opened, revealed]);

  const outcome = revealed ? (revealed.winner === null ? 'tie' : revealed.winner === me ? 'win' : 'lose') : null;
  const hand = (index: number) => {
    const Icon = opened ? iconFor(revealed!.picks[index]) : HandFist;
    const won = opened && revealed!.winner === index, lost = opened && revealed!.winner === 1 - index;
    return <div className={`janken-hand ${index === me ? 'is-me' : 'is-rival'} ${!opened && revealed ? 'is-shaking' : ''} ${won ? 'is-won' : ''} ${lost ? 'is-lost' : ''}`}>
      <span className="janken-hand-icon"><Icon size={64} strokeWidth={1.6} aria-hidden="true" /></span>
      <strong>{index === me ? 'Você' : names[index]}</strong>
      {opened && <small>{PICKS.find((p) => p.id === revealed!.picks[index])!.label}{revealed!.auto[index] ? ' · no tempo' : ''}</small>}
    </div>;
  };

  return <div className={`janken-stage ${urgent || intro ? 'is-tense' : ''} ${urgent ? 'is-urgent' : ''}`} style={{ '--beat': urgent ? '.5s' : '.8s' } as CSSProperties}>
    <span className="janken-vignette" aria-hidden="true" />
    {intro ? <div className="janken-intro">
        <small lang="ja">引き分け</small>
        <h2>EMPATE</h2>
        {score && <div className="janken-score"><span className="is-me">{score[me]}</span><i>×</i><span className="is-rival">{score[rival]}</span></div>}
        <p>{tieText ? <>{tieText} </> : null}Desempate no jo-ken-pô. Quem perder primeiro sai.</p>
      </div>
    : revealed ? <div className={`janken-reveal is-${outcome}`}>
        <small>DESEMPATE · RODADA {j.round}</small>
        <div className="janken-hands">{hand(me)}<span className="janken-call" lang="ja" key={shakeBeat}>{opened ? (outcome === 'tie' ? 'あいこ' : 'ぽん!') : ['じゃん', 'けん', 'ぽん'][Math.max(0, shakeBeat - 1)]}</span>{hand(rival)}</div>
        <h2>{!opened ? '…' : outcome === 'tie' ? 'Empate de novo. Mais uma.' : outcome === 'win' ? 'Você venceu o desempate!' : `${names[rival]} venceu o desempate`}</h2>
      </div>
    : <div className="janken-pick">
        <small>DESEMPATE · RODADA {j.round}{j.round > 1 ? ' · あいこでしょ' : ''}</small>
        <h2 lang="ja">じゃん けん…</h2>
        <div className="janken-timer" aria-hidden="true"><i style={{ transform: `scaleX(${picking ? left / JANKEN.pickMs : 1})` }} /></div>
        <div className="janken-options" role="group" aria-label="Sua escolha">
          {PICKS.map(({ id, label, kana, icon: Icon }) => <button key={id} type="button" className={`janken-option ${myPick === id ? 'is-picked' : ''} ${myPick && myPick !== id ? 'is-dim' : ''}`}
            disabled={!picking || !!myPick} onClick={() => void choose(id)} aria-pressed={myPick === id}>
            <Icon size={46} strokeWidth={1.7} aria-hidden="true" /><strong>{label}</strong><small lang="ja">{kana}</small>
          </button>)}
        </div>
        <p className="janken-status" role="status">
          {myPick ? <>Você escolheu. </> : null}
          <span className={j.rivalPicked ? 'is-ready' : ''}><i aria-hidden="true" />{j.rivalPicked ? `${names[rival]} já escolheu` : `${names[rival]} está escolhendo…`}</span>
        </p>
      </div>}
  </div>;
}
