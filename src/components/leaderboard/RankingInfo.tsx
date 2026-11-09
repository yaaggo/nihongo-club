'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Info, X, BookOpen } from 'lucide-react';
import { RANKS, type Rank } from '@/lib/ranking/config';
import { RankEmblem } from './RankEmblem';
import './RankingInfo.css';

interface RankingInfoProps {
  current: Rank;
  pending: { track: string; completed: number; required: number }[];
  label?: string;
  objectives?: boolean;
}

/** A modal keeps explanations out of the page's measured layout. */
export function RankingInfo({ current, pending, label = 'Como funciona a progressão?', objectives = false }: RankingInfoProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previousOverflow = useRef('');
  const [tier, setTier] = useState(Math.floor(current.index / 3));
  const ranks = RANKS.slice(tier * 3, tier * 3 + 3);
  useEffect(() => {
    const element = dialog.current;
    return () => { if (element?.open) document.body.style.overflow = previousOverflow.current; };
  }, []);

  function open() {
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.showModal();
  }
  function close() { dialog.current?.close(); }

  return <>
    <button type="button" className={objectives ? 'ranking-objectives-button' : 'ranking-info-button'} aria-label={label} title={label} onClick={open}>
      {objectives ? <><BookOpen size={13}/>{label}</> : <Info size={19}/>}
    </button>
    <dialog ref={dialog} className="ranking-info-dialog" aria-label={label}
      onClose={() => { document.body.style.overflow = previousOverflow.current; }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="ranking-info-content">
        <header><div><p>NIHONGOCLIMB</p><h2>{objectives ? 'Seu próximo objetivo' : 'Cada conquista, um novo elo'}</h2></div><button type="button" onClick={close} aria-label="Fechar explicação"><X size={21}/></button></header>
        {pending.length > 0 && <section className="ranking-requirements"><h3><BookOpen size={16}/>Objetivos de aprendizado pendentes</h3><ul>{pending.map((item) => <li key={item.track}>{item.track}: {item.completed}/{item.required} módulos completos</li>)}</ul><p>Seus pontos estão preservados. Complete os objetivos para avançar.</p></section>}
        <p className="ranking-info-intro">São sete elos, cada um com três divisões. Avance de I a III e continue sua jornada até Nippon.</p>
        <div className="ranking-info-tiers" role="tablist" aria-label="Elos" onKeyDown={(event) => {
          const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          if (!direction && event.key !== 'Home' && event.key !== 'End') return;
          event.preventDefault();
          const selected = event.key === 'Home' ? 0 : event.key === 'End' ? 6 : (tier + direction + 7) % 7;
          setTier(selected);
          event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[selected]?.focus();
        }}>{RANKS.filter((rank) => rank.division === 'I').map((rank, index) =>
          <button key={rank.id} type="button" role="tab" aria-label={rank.romanized} tabIndex={tier === index ? 0 : -1} id={`rank-tab-${objectives ? 'objectives' : 'scale'}-${index}`} aria-selected={tier === index} aria-controls={`rank-panel-${objectives ? 'objectives' : 'scale'}`} onClick={() => setTier(index)} style={{ '--rank-color': rank.color } as CSSProperties}><RankEmblem rank={rank}/><span>{rank.romanized}</span></button>
        )}</div>
        <div className="ranking-info-divisions" role="tabpanel" id={`rank-panel-${objectives ? 'objectives' : 'scale'}`} aria-labelledby={`rank-tab-${objectives ? 'objectives' : 'scale'}-${tier}`}>
          {ranks.map((rank) => <div key={rank.id} style={{ '--rank-color': rank.color } as CSSProperties}><RankEmblem rank={rank}/><strong>{rank.romanized} {rank.division}</strong><span lang="ja">{rank.japanese} {rank.division}</span><small>{rank.minimum.toLocaleString('pt-BR')}+ RP</small></div>)}
        </div>
        <div className="ranking-info-rules"><section><h3>Seu avanço</h3><p>O RP total define seu elo. A partir de Shihandai, também é necessário concluir objetivos de aprendizado. Revisões vencidas suspendem RP até a aprovação. Bônus temporários podem expirar e reduzir sua classificação.</p></section><section><h3>A disputa global</h3><p>A tabela é ordenada por RP base. O Top 3 recebe +500, +350 e +200 RP enquanto mantiver a posição. Contas com zero RP ainda não recebem bônus.</p></section></div>
      </div>
    </dialog>
  </>;
}
