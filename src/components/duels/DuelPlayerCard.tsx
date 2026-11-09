import type { ReactNode, Ref } from 'react';
import { WifiOff } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';

interface Props {
  name: string;
  avatar: string | null;
  /** `me` = vermelho (você); `rival` = azul (o adversário). */
  side: 'me' | 'rival';
  connected?: boolean;
  /** Ao lado do nome (ex.: bandeiras de vitória, multiplicador de dano). */
  aside?: ReactNode;
  /** Linha de baixo, depois do divisor (ex.: kana/min e precisão, ou a vida). */
  children?: ReactNode;
  /** Sobreposições (ex.: o dano que chega no card). */
  overlay?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * Card de quem está disputando, no topo dos duelos: foto com anel na cor do lado, nome e, abaixo de um divisor fino,
 * os dados de forma mínima. O mesmo card nos dois modos (perguntas e KanaClimb).
 */
export function DuelPlayerCard({ name, avatar, side, connected = true, aside, children, overlay, className = '', ref }: Props) {
  return <div ref={ref} className={`duel-card is-${side} ${className}`}>
    <span className="duel-card-photo"><Avatar src={avatar} name={name} size="lg" /></span>
    <div className="duel-card-info">
      <div className="duel-card-head"><strong>{name}</strong>{!connected && <WifiOff size={14} aria-label="Reconectando" />}{aside && <span className="duel-card-aside">{aside}</span>}</div>
      {children && <div className="duel-card-stats">{children}</div>}
    </div>
    {overlay}
  </div>;
}

/** "— VS —" entre os dois cards. */
export function DuelVersus() {
  return <span className="duel-versus" aria-hidden="true"><i />VS<i /></span>;
}
