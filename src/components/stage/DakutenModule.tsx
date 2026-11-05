'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Check, ChevronDown, Lock, Play } from 'lucide-react';
import './DakutenModule.css';

export interface DakutenSubmodule {
  id: string; title: string; kana: string; description: string; unlocked: boolean; done: boolean;
}

/** Módulo único de Dakuten e Handakuten: o botão vermelho abre os submódulos, cada um com jornada própria. */
export function DakutenModule({ stageSlug, submodules, initialOpen = false }: { stageSlug: string; submodules: DakutenSubmodule[]; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const panelId = useId();
  const locked = !submodules.some(item => item.unlocked);
  const doneCount = submodules.filter(item => item.done).length;
  return <div id="dakuten-modulo" className={`dakuten-module ${locked ? 'is-locked' : ''}`}>
    <button type="button" className="dakuten-module-toggle" aria-expanded={locked ? undefined : open} aria-controls={locked ? undefined : panelId} disabled={locked} onClick={() => setOpen(value => !value)}>
      <span className="dakuten-module-symbol" lang="ja">が</span>
      <span className="dakuten-module-title"><strong>Dakuten e Handakuten</strong><small>Descubra como as marcas transformam os sons. {submodules.length} submódulos · 300 RP.</small></span>
      {locked
        ? <span className="dakuten-module-lock"><Lock size={16}/> Bloqueado</span>
        : <span className="dakuten-module-action">{open ? 'Fechar' : 'Ver submódulos'}<ChevronDown size={18} className={open ? 'is-open' : ''}/></span>}
    </button>
    {!locked && <div id={panelId} className={`dakuten-expand ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <div className="dakuten-expand-inner">
        <div className="dakuten-group-heading"><strong>Submódulos</strong><span>{doneCount} / {submodules.length} concluídos</span></div>
        <div className="dakuten-group-list">{submodules.map((item, index) => {
          const contents = <>
            <span className="dakuten-group-number">{item.done ? <Check size={15}/> : index + 1}</span>
            <span className="dakuten-group-symbol" lang="ja">{item.kana}</span>
            <span className="dakuten-group-text"><strong>{item.title}</strong><small>{item.description}</small></span>
            {item.unlocked
              ? <span className="dakuten-group-action"><Play size={14} fill="currentColor"/> {item.done ? 'Revisar' : 'Continuar'}</span>
              : <span className="dakuten-group-lock"><Lock size={15}/> Bloqueado</span>}
          </>;
          return item.unlocked
            ? <Link key={item.id} href={`/stage/${stageSlug}/module/${item.id}`} className="dakuten-group"><span className="dakuten-group-main">{contents}</span></Link>
            : <div key={item.id} className="dakuten-group is-locked" aria-label={`${item.title}, bloqueado`}><span className="dakuten-group-main">{contents}</span></div>;
        })}</div>
      </div>
    </div>}
  </div>;
}
