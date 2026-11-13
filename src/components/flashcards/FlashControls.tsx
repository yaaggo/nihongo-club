'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Download, Languages, Layers, Lock, PictureInPicture2, SlidersHorizontal } from 'lucide-react';
import { FLASH_MODES, type FlashMode } from '@/lib/flashcards/deck';
import type { FlashModule } from '@/lib/flashcards/modules';
import { MODE_INFO, type FlashRound } from './useFlashRound';
import { DESKTOP_DOWNLOAD_URL, openMiniWindow } from './mini/openMiniWindow';

/** Fecha um painel ao clicar fora ou apertar Esc. */
function useDismiss(open: boolean, close: () => void) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onEvent = (event: Event) => { if (event instanceof KeyboardEvent ? event.key === 'Escape' : !root.current?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', onEvent); document.addEventListener('keydown', onEvent);
    return () => { document.removeEventListener('pointerdown', onEvent); document.removeEventListener('keydown', onEvent); };
  }, [open, close]);
  return root;
}

/** Chip do modo no topo do cartão: mostra o modo atual e abre a lista dos três. */
export function ModeMenu({ mode, onChange, compact = false }: { mode: FlashMode; onChange: (mode: FlashMode) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  return <div className="fc-mode" ref={root}>
    <button type="button" className="fc-chip fc-mode-button" aria-haspopup="listbox" aria-expanded={open} aria-label={`Modo dos flashcards: ${MODE_INFO[mode].label}. Alterar`} onClick={() => setOpen((value) => !value)}>
      {compact ? <span lang="ja">{MODE_INFO[mode].short}</span> : <><Languages size={20} aria-hidden="true" className="fc-chip-icon"/><span className="fc-mode-long">{MODE_INFO[mode].label}</span><span className="fc-mode-short" lang="ja">{MODE_INFO[mode].short}</span></>}
      {compact && <ChevronDown size={13} aria-hidden="true"/>}
    </button>
    {open && <ul className="fc-pop fc-mode-list" role="listbox" aria-label="Modo dos flashcards">
      {FLASH_MODES.map((item) => <li key={item} role="option" aria-selected={item === mode}>
        <button type="button" onClick={() => { onChange(item); setOpen(false); }}>
          <span><strong>{MODE_INFO[item].label}</strong><small>{MODE_INFO[item].hint}</small></span>{item === mode && <Check size={16} aria-hidden="true"/>}
        </button>
      </li>)}
    </ul>}
  </div>;
}

/** Lista de módulos com caixas de marcar. Nada marcado = todos. */
export function ModulePicker({ modules, selected, onChange }: { modules: readonly FlashModule[]; selected: readonly string[]; onChange: (selected: string[]) => void }) {
  const chosen = new Set(selected);
  const toggle = (id: string) => onChange(chosen.has(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  return <div className="fc-modules-list" role="group" aria-label="Módulos das palavras">
    <ul>
      {modules.map((module) => <li key={module.id}>
        <label className={module.unlocked ? undefined : 'is-locked'} title={module.unlocked ? undefined : 'Chegue à prática com ajuda do nível Palavras deste módulo para liberar'}>
          <input type="checkbox" checked={chosen.has(module.id)} disabled={!module.unlocked} onChange={() => toggle(module.id)}/>
          <span className="fc-modules-kana" lang="ja" aria-hidden="true">{module.kana}</span>
          <span className="fc-modules-text"><strong>{module.title}</strong><small>{module.unlocked ? `${module.words} palavras` : 'Chegue à prática com ajuda para liberar'}</small></span>
          <span className="fc-modules-box" aria-hidden="true">{module.unlocked ? chosen.has(module.id) && <Check size={14}/> : <Lock size={13}/>}</span>
        </label>
      </li>)}
    </ul>
    <button type="button" className="fc-modules-all" disabled={selected.length === 0} onClick={() => onChange([])}>Usar todos os módulos</button>
  </div>;
}

export const moduleLabel = (modules: readonly FlashModule[], selected: readonly string[]) =>
  selected.length === 0 ? 'Todos' : selected.length === 1 ? (modules.find((module) => module.id === selected[0])?.title ?? '1') : `${selected.length} selecionados`;

export function Toggle({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`fc-toggle ${on ? 'is-on' : 'is-off'}`} onClick={onClick}>
    <span className="fc-toggle-text"><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    <span className="fc-toggle-track" aria-hidden="true"><span/></span>
  </button>;
}

/** Botão "Configurações" do cabeçalho e o painel com escrita, voz, ciclo, módulos e a janelinha. */
export function SettingsMenu({ round, extra }: { round: FlashRound; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [showModules, setShowModules] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  return <div className="fc-settings" ref={root}>
    <button type="button" className="fc-settings-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <SlidersHorizontal size={20} aria-hidden="true"/><span>Configurações</span>
    </button>
    {open && <div className="fc-pop fc-settings-panel" role="dialog" aria-label="Configurações dos flashcards">
      <p className="fc-pop-title">Como responder</p>
      <Toggle on={round.writing} label="Escrever a resposta" hint={round.writing ? 'Digite e confirme com Enter' : 'Modo de confiança: espaço revela, setas dão a nota'} onClick={round.toggleWriting}/>
      <Toggle on={round.voice} label="Voz automática" hint="Fala cada palavra em japonês" onClick={round.toggleVoice}/>
      <Toggle on={round.loop} label="Repetir sem parar" hint="Começa a próxima rodada sozinho" onClick={round.toggleLoop}/>
      {round.modules.length > 0 && <>
        <p className="fc-pop-title">Palavras</p>
        <button type="button" className="fc-row-button" aria-expanded={showModules} aria-label={`Módulos das palavras: ${moduleLabel(round.modules, round.selectedModules)}. Alterar`} onClick={() => setShowModules((value) => !value)}>
          <Layers size={18} aria-hidden="true"/><span>Módulos</span><em>{moduleLabel(round.modules, round.selectedModules)}</em><ChevronDown size={16} aria-hidden="true" className={showModules ? 'is-open' : undefined}/>
        </button>
        {showModules && <ModulePicker modules={round.modules} selected={round.selectedModules} onChange={round.changeModules}/>}
      </>}
      <p className="fc-pop-title">Treinar em segundo plano</p>
      <button type="button" className="fc-row-button" onClick={() => { setOpen(false); openMiniWindow(); }}>
        <PictureInPicture2 size={18} aria-hidden="true"/><span>Abrir janelinha flutuante</span>
      </button>
      <a className="fc-row-button" href={DESKTOP_DOWNLOAD_URL} target="_blank" rel="noreferrer">
        <Download size={18} aria-hidden="true"/><span>Baixar app para Windows</span>
      </a>
      {extra}
    </div>}
  </div>;
}
