'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Lock, Pencil, Play } from 'lucide-react';
import { DAKUTEN_GROUPS, dakutenGroupAvailable } from '@/lib/journey/dakuten';
import './DakutenModule.css';

export function DakutenModule({ stageSlug, stored, isAdmin = false, initialOpen = false, writingUnlocked = false, writtenGroups = [] }: { stageSlug: string; stored: string[]; isAdmin?: boolean; initialOpen?: boolean; writingUnlocked?: boolean; writtenGroups?: string[] }) {
  const [open, setOpen] = useState(initialOpen);
  const panelId = useId();
  const completeCount = stored.includes('learn') ? DAKUTEN_GROUPS.length : DAKUTEN_GROUPS.filter(group => stored.includes(group.key)).length;
  return <div id="dakuten-modulo" className="dakuten-module">
    <button type="button" className="dakuten-module-toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
      <span className="dakuten-module-symbol" lang="ja">が</span>
      <span className="dakuten-module-title"><strong>Dakuten e Handakuten</strong><small>Descubra como as marcas transformam os sons.</small></span>
      <span className="dakuten-module-action">{open ? 'Fechar' : 'Ver subtópicos'}<ChevronDown size={18} className={open ? 'is-open' : ''}/></span>
    </button>
    <div id={panelId} className={`dakuten-expand ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <div className="dakuten-expand-inner">
        <div className="dakuten-group-heading"><strong>Famílias de sons</strong><span>{completeCount} / {DAKUTEN_GROUPS.length} estudadas</span></div>
        <div className="dakuten-group-list">{DAKUTEN_GROUPS.map((group, index) => {
          const done = stored.includes('learn') || stored.includes(group.key);
          const available = dakutenGroupAvailable(group.id, stored, isAdmin);
          const contents = <><span className="dakuten-group-number">{done ? <Check size={15}/> : index + 1}</span><span className="dakuten-group-text"><strong>{group.title}</strong><small lang="ja">{group.kana}</small></span>{available ? <ChevronRight size={18}/> : <Lock size={16}/>}</>;
          return <div key={group.id} className={`dakuten-group ${available ? '' : 'is-locked'}`}>
            {available ? <Link href={`/stage/${stageSlug}/learn/hiragana-dakuten?grupo=${group.id}`} className="dakuten-group-main">{contents}</Link> : <div className="dakuten-group-main" aria-label={`${group.title}, bloqueada`}>{contents}</div>}
            {writingUnlocked && <Link className="dakuten-group-writing" href={`/stage/${stageSlug}/module/hiragana-dakuten/write?grupo=${group.id}`} aria-label={`Caligrafia ${group.title}${writtenGroups.includes(group.id) ? ', concluída' : ''}`}><Pencil size={14}/>{writtenGroups.includes(group.id) ? 'Escrita ✓' : 'Escrita'}</Link>}
          </div>;
        })}</div>
        {!writingUnlocked && <p className="dakuten-writing-note">A caligrafia por família abre após o quiz da jornada.</p>}
        <Link href={`/stage/${stageSlug}/module/hiragana-dakuten`} className="dakuten-journey-link"><Play size={14} fill="currentColor"/> Abrir jornada do módulo <ChevronRight size={15}/></Link>
      </div>
    </div>
  </div>;
}
