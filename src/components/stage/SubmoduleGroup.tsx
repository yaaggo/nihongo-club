'use client';

import { useId, useState } from 'react';
import { Check, ChevronDown, Lock, Play } from 'lucide-react';
import { ModuleLink, ReviewBadge, type ModuleReviewInfo } from './ModuleReview';
import './SubmoduleGroup.css';

export interface SubmoduleItem {
  id: string; title: string; kana: string; description: string; unlocked: boolean; done: boolean; review?: ModuleReviewInfo | null;
}

/** Módulo único que agrupa submódulos: o botão vermelho abre a lista, e cada submódulo tem jornada própria. */
export function SubmoduleGroup({ id, symbol, title, subtitle, stageSlug, submodules, initialOpen = false }: { id: string; symbol: string; title: string; subtitle: string; stageSlug: string; submodules: SubmoduleItem[]; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const panelId = useId();
  const locked = !submodules.some(item => item.unlocked);
  const doneCount = submodules.filter(item => item.done).length;
  return <div id={id} className={`submodule-module ${locked ? 'is-locked' : ''}`}>
    <button type="button" className="submodule-module-toggle" aria-expanded={locked ? undefined : open} aria-controls={locked ? undefined : panelId} disabled={locked} onClick={() => setOpen(value => !value)}>
      <span className={`submodule-module-symbol ${[...symbol].length > 1 ? "is-wide" : ""}`} lang="ja">{symbol}</span>
      <span className="submodule-module-title"><strong>{title}</strong><small>{subtitle}</small></span>
      {locked
        ? <span className="submodule-module-lock"><Lock size={16}/> Bloqueado</span>
        : <span className="submodule-module-action">{open ? 'Fechar' : 'Ver submódulos'}<ChevronDown size={18} className={open ? 'is-open' : ''}/></span>}
    </button>
    {!locked && <div id={panelId} className={`submodule-expand ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <div className="submodule-expand-inner">
        <div className="submodule-group-heading"><strong>Submódulos</strong><span>{doneCount} / {submodules.length} concluídos</span></div>
        <div className="submodule-group-list">{submodules.map((item, index) => {
          const contents = <>
            <span className="submodule-group-number">{item.done ? <Check size={15}/> : index + 1}</span>
            <span className={`submodule-group-symbol ${[...item.kana].length > 1 ? "is-wide" : ""}`} lang="ja">{item.kana}</span>
            <span className="submodule-group-text"><strong>{item.title}</strong><small>{item.description}</small></span>
            {item.done && item.review && <ReviewBadge review={item.review} />}
            {item.unlocked
              ? <span className={`submodule-group-action${item.done && !item.review?.due ? ' is-reviewed' : ''}`}><Play size={14} fill="currentColor"/> {item.done ? 'Revisar' : 'Continuar'}</span>
              : <span className="submodule-group-lock"><Lock size={15}/> Bloqueado</span>}
          </>;
          return item.unlocked
            ? <ModuleLink key={item.id} moduleId={item.id} title={item.title} review={item.done ? item.review : null} href={`/stage/${stageSlug}/module/${item.id}`} className="submodule-group"><span className="submodule-group-main">{contents}</span></ModuleLink>
            : <div key={item.id} className="submodule-group is-locked" aria-label={`${item.title}, bloqueado`}><span className="submodule-group-main">{contents}</span></div>;
        })}</div>
      </div>
    </div>}
  </div>;
}
