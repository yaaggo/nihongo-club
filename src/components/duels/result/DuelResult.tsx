import Link from 'next/link';
import type { ReactNode } from 'react';
import { Crown, House, RotateCw, X } from 'lucide-react';
import './DuelResult.css';

export type DuelOutcome = 'victory' | 'defeat' | 'draw' | 'cancelled';

export interface DuelResultSide {
  id: string;
  name: string;
  /** Marca a coroa ao lado do nome. */
  winner?: boolean;
  /** Número em destaque dentro da caixa (ex.: acertos). */
  value: number;
  /** Rótulo do número, já no singular/plural certo (ex.: "acertos"). */
  label: string;
  /** Linha pequena sob a caixa (ex.: "3 erros"). */
  detail?: string;
}

interface Props {
  outcome: DuelOutcome;
  /** Frase sob o título (ex.: "Aiko venceu o duelo de cabo de guerra."). */
  message: string;
  /** Cena do modo, parada no estado final (a corda, a mesa de cartas, a montanha...). */
  scene?: ReactNode;
  /** Você primeiro (lado vermelho), adversário depois (lado azul). Sem placar, o quadro não aparece. */
  sides?: [DuelResultSide, DuelResultSide];
  againHref: string;
  backHref?: string;
}

const BANNER: Record<DuelOutcome, { src?: string; kanji: string; alt: string }> = {
  victory: { src: '/images/duels/result-victory.webp', kanji: '勝利!', alt: 'Shōri! Vitória' },
  defeat: { src: '/images/duels/result-defeat.webp', kanji: '敗北', alt: 'Haiboku. Derrota' },
  draw: { kanji: '引き分け', alt: 'Hikiwake. Empate' },
  cancelled: { kanji: '中止', alt: 'Chūshi. Cancelada' },
};

/** Rótulo no singular ou plural para o número do placar ("1 acerto", "12 acertos"). */
export const countLabel = (n: number, one: string, many: string) => n === 1 ? one : many;

/**
 * PADRÃO da tela de fim de todos os duelos (comece pelo Cabo de guerra):
 *  1. faixa em japonês (勝利 / 敗北 em imagem; empate e cancelada em texto no mesmo estilo);
 *  2. título "Você venceu!/perdeu!" e uma frase curta;
 *  3. a cena do modo congelada no momento da decisão;
 *  4. quadro "Resultado do duelo": você à esquerda (vermelho), adversário à direita (azul), coroa no vencedor;
 *  5. "Jogar novamente" (contorno) e "Voltar aos duelos" (vermelho).
 * O fundo e o cabeçalho continuam os de cada arena.
 */
export function DuelResult({ outcome, message, scene, sides, againHref, backHref = '/duels' }: Props) {
  const banner = BANNER[outcome];
  return <div className="duel-result" data-outcome={outcome}>
    <div className="duel-result-head">
      <div className="duel-result-banner">
        {banner.src
          // eslint-disable-next-line @next/next/no-img-element -- arte fixa e pequena, sem ganho com next/image aqui
          ? <img src={banner.src} alt={banner.alt} width={900} height={278} draggable={false} />
          : <span className="duel-result-kanji" lang="ja" role="img" aria-label={banner.alt}>{banner.kanji}</span>}
      </div>
      <h2 className="duel-result-title" role="status">
        {outcome === 'victory' ? <>Você <em>venceu!</em></>
          : outcome === 'defeat' ? 'Você perdeu!'
          : outcome === 'draw' ? 'Empate!' : 'Partida cancelada'}
      </h2>
      <p className="duel-result-message">{message}</p>
    </div>
    {scene && <div className="duel-result-scene">{scene}</div>}
    {sides && <section className="duel-result-card" aria-labelledby="duel-result-card-title">
      <h3 id="duel-result-card-title">Resultado do duelo</h3>
      <div className="duel-result-sides">
        {sides.map((side, index) => <div key={side.id} className={`duel-result-side ${index === 0 ? 'is-me' : 'is-rival'}`}>
          <span className="duel-result-name">
            <strong>{side.name}</strong>
            {side.winner && <Crown className="duel-result-crown" size={22} fill="currentColor" role="img" aria-label="Vencedor" />}
          </span>
          <span className="duel-result-score"><b>{side.value}</b> {side.label}</span>
          {side.detail && <small>{side.detail}</small>}
        </div>).flatMap((node, index) => index === 0 ? [node, <X key="versus" className="duel-result-versus" size={26} aria-hidden="true" />] : [node])}
      </div>
    </section>}
    <div className="duel-result-actions">
      <Link className="duel-result-button is-again" href={againHref}><RotateCw size={20} aria-hidden="true" />Jogar novamente</Link>
      <Link className="duel-result-button is-back" href={backHref}><House size={20} aria-hidden="true" />Voltar aos duelos</Link>
    </div>
  </div>;
}
