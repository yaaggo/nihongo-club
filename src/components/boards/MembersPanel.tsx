'use client';

import { useState } from 'react';
import { Crown, Eye, EyeOff, PenLine, PenOff, UserX, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { CURSOR_COLORS } from '@/lib/boards/cursors';
import type { BoardUser } from '@/lib/boards/types';

export type Member = BoardUser;

interface Props {
  members: Member[];
  /** Cor de cursor final de cada pessoa (já sem repetições). */
  colors: Map<string, string>;
  ownerId: string;
  meId: string;
  muted: Set<string>;
  isOwner: boolean;
  following: string | null;
  onModerate: (action: 'mute' | 'unmute' | 'kick', userId: string) => void;
  onSpectate: (userId: string | null) => void;
  onColor: (color: string) => void;
  onClose: () => void;
}

/** Lista de quem está no quadro, com a cor do cursor de cada um. Qualquer um pode espectar; o dono silencia, libera ou expulsa. */
export function MembersPanel({ members, colors, ownerId, meId, muted, isOwner, following, onModerate, onSpectate, onColor, onClose }: Props) {
  const [picking, setPicking] = useState(false);
  const usedBy = new Map<string, string>();
  for (const member of members) if (member.id !== meId) { const c = colors.get(member.id); if (c) usedBy.set(c, member.name); }
  const myColor = colors.get(meId);

  return <section className="board-members" aria-label="Pessoas no quadro">
    <header><h2>Pessoas online <span>{members.length}</span></h2>
      <button type="button" className="board-icon-btn" aria-label="Fechar" onClick={onClose}><X size={16} aria-hidden="true"/></button></header>
    <ul>
      {members.map((member) => {
        const owner = member.id === ownerId, silenced = muted.has(member.id), self = member.id === meId;
        const color = colors.get(member.id) ?? '#9ca3af', watching = following === member.id;
        return <li key={member.id} className={self ? 'is-self' : undefined}>
          <div className="board-member-row">
            <span className="board-member-avatar" style={{ '--cursor': color } as React.CSSProperties}><Avatar src={member.avatar} name={member.name} size="md"/></span>
            <div className="board-member-name">
              <strong>{member.name}{self ? ' (você)' : ''}</strong>
              <small>{owner ? <><Crown size={12} aria-hidden="true"/> Dono do quadro</> : silenced ? <><PenOff size={12} aria-hidden="true"/> Só olhando</> : <><PenLine size={12} aria-hidden="true"/> Pode desenhar</>}</small>
            </div>
            <div className="board-member-actions">
              {self
                ? <button type="button" className="board-member-color" aria-expanded={picking} aria-label="Mudar a cor do meu cursor" title="Mudar a cor do meu cursor" onClick={() => setPicking((p) => !p)}><span style={{ background: color }} /></button>
                : <button type="button" className={watching ? 'is-active' : ''} aria-pressed={watching} aria-label={watching ? `Parar de espectar ${member.name}` : `Espectar ${member.name}`} title={watching ? 'Parar de espectar' : 'Espectar (ir até o cursor e seguir)'} onClick={() => onSpectate(watching ? null : member.id)}>
                  {watching ? <EyeOff size={16} aria-hidden="true"/> : <Eye size={16} aria-hidden="true"/>}
                </button>}
              {isOwner && !owner && <>
                <button type="button" aria-label={silenced ? `Permitir que ${member.name} desenhe` : `Impedir ${member.name} de desenhar`} title={silenced ? 'Permitir desenhar' : 'Impedir de desenhar'} onClick={() => onModerate(silenced ? 'unmute' : 'mute', member.id)}>
                  {silenced ? <PenLine size={16} aria-hidden="true"/> : <PenOff size={16} aria-hidden="true"/>}
                </button>
                <button type="button" className="is-danger" aria-label={`Remover ${member.name} do quadro`} title="Remover do quadro" onClick={() => { if (window.confirm(`Remover ${member.name} do quadro? A pessoa não poderá voltar.`)) onModerate('kick', member.id); }}><UserX size={16} aria-hidden="true"/></button>
              </>}
            </div>
          </div>
          {self && picking && <div className="board-cursor-colors" role="group" aria-label="Cor do meu cursor">
            {CURSOR_COLORS.map((c) => {
              const taken = usedBy.get(c);
              return <button key={c} type="button" className={`board-swatch ${myColor === c ? 'is-active' : ''}`} style={{ background: c }} disabled={!!taken}
                aria-pressed={myColor === c} aria-label={taken ? `Cor em uso por ${taken}` : `Usar a cor ${c}`} title={taken ? `Em uso por ${taken}` : undefined}
                onClick={() => { onColor(c); setPicking(false); }} />;
            })}
          </div>}
        </li>;
      })}
    </ul>
  </section>;
}
