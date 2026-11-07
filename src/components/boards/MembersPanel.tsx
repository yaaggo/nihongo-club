'use client';

import { Crown, PenLine, PenOff, UserX, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import type { BoardUser } from '@/lib/boards/types';

export interface Member extends BoardUser { seen: number }

interface Props {
  members: Member[];
  ownerId: string;
  meId: string;
  muted: Set<string>;
  isOwner: boolean;
  onModerate: (action: 'mute' | 'unmute' | 'kick', userId: string) => void;
  onClose: () => void;
}

/** Lista de quem está no quadro. O dono silencia (impede de desenhar), libera ou expulsa. */
export function MembersPanel({ members, ownerId, meId, muted, isOwner, onModerate, onClose }: Props) {
  return <section className="board-members" aria-label="Pessoas no quadro">
    <header><h2>Pessoas online <span>{members.length}</span></h2>
      <button type="button" className="board-icon-btn" aria-label="Fechar" onClick={onClose}><X size={16} aria-hidden="true"/></button></header>
    <ul>
      {members.map((member) => {
        const owner = member.id === ownerId, silenced = muted.has(member.id), self = member.id === meId;
        return <li key={member.id}>
          <Avatar src={member.avatar} name={member.name} size="md"/>
          <div className="board-member-name">
            <strong>{member.name}{self ? ' (você)' : ''}</strong>
            <small>{owner ? <><Crown size={12} aria-hidden="true"/> Dono do quadro</> : silenced ? <><PenOff size={12} aria-hidden="true"/> Só olhando</> : <><PenLine size={12} aria-hidden="true"/> Pode desenhar</>}</small>
          </div>
          {isOwner && !owner && <div className="board-member-actions">
            <button type="button" aria-label={silenced ? `Permitir que ${member.name} desenhe` : `Impedir ${member.name} de desenhar`} title={silenced ? 'Permitir desenhar' : 'Impedir de desenhar'} onClick={() => onModerate(silenced ? 'unmute' : 'mute', member.id)}>
              {silenced ? <PenLine size={16} aria-hidden="true"/> : <PenOff size={16} aria-hidden="true"/>}
            </button>
            <button type="button" className="is-danger" aria-label={`Remover ${member.name} do quadro`} title="Remover do quadro" onClick={() => { if (window.confirm(`Remover ${member.name} do quadro? A pessoa não poderá voltar.`)) onModerate('kick', member.id); }}><UserX size={16} aria-hidden="true"/></button>
          </div>}
        </li>;
      })}
    </ul>
  </section>;
}
