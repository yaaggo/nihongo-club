'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Minimize2, Maximize2, Pencil, Pin, PinOff, RotateCcw, X } from 'lucide-react';
import { romajiToKana } from '@/lib/exercises/romaji-input';
import type { FlashWord } from '@/lib/flashcards/deck';
import type { WordStat } from '@/lib/flashcards/srs';
import type { FlashModule } from '@/lib/flashcards/modules';
import { FlashMorph } from '../FlashMorph';
import { ModeMenu } from '../FlashControls';
import { runFlashAction, useFlashKeys, useFlashRound, type FlashAction } from '../useFlashRound';
import { Face, RevealLine } from '../FlashcardsStudy';
import './MiniFlashcards.css';

/** Ponte exposta pelo app desktop (Electron, `desktop/preload.js`). Ausente no navegador. */
interface DesktopBridge { close(): void; minimize(): void; setAlwaysOnTop(on: boolean): void; isAlwaysOnTop(): Promise<boolean>; onAction(cb: (action: FlashAction) => void): () => void; openSite(): void }
const desktop = (): DesktopBridge | undefined => (typeof window === 'undefined' ? undefined : (window as Window & { nihongoDesktop?: DesktopBridge }).nihongoDesktop);

export type MiniShell = 'pip' | 'popup' | 'desktop' | 'page';

function Torii() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M2 5c4 1.2 16 1.2 20 0"/><path d="M4 9.5h16"/><path d="M6.5 6.5V21M17.5 6.5V21"/><path d="M12 6.8v2.7"/></svg>;
}

/**
 * Janelinha de flashcards (`/flashcards/mini`): a mesma rodada da página (`useFlashRound`, mesma conta e mesmas estatísticas)
 * num formato de 320 px que fica num canto da tela. Roda dentro do Picture-in-Picture do Chrome/Edge, num popup ou no app desktop.
 * No app desktop, Ctrl+Alt+setas/espaço funcionam mesmo com outro programa em foco.
 */
export function MiniFlashcards({ words, modules = [], initialStats, userId, shell = 'page' }: { words: FlashWord[]; modules?: FlashModule[]; initialStats: Record<string, WordStat>; userId: string; shell?: MiniShell }) {
  const round = useFlashRound({ words, modules, initialStats, userId });
  useFlashKeys(round);
  const roundRef = useRef(round);
  useEffect(() => { roundRef.current = round; });
  const [focused, setFocused] = useState(true);
  const [compact, setCompact] = useState(false);
  const [pinned, setPinned] = useState(true);
  const bridge = shell === 'desktop' ? desktop() : undefined;

  useEffect(() => {
    const update = () => setFocused(document.hasFocus());
    update();
    window.addEventListener('focus', update); window.addEventListener('blur', update);
    return () => { window.removeEventListener('focus', update); window.removeEventListener('blur', update); };
  }, []);
  useEffect(() => {
    const fit = () => setCompact(window.innerHeight < 230);
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  useEffect(() => {
    if (!bridge) return;
    void bridge.isAlwaysOnTop().then(setPinned);
    return bridge.onAction((action) => runFlashAction(roundRef.current, action));
  }, [bridge]);

  const close = () => { if (bridge) bridge.close(); else try { (window.top ?? window).close(); } catch { window.close(); } };
  const togglePin = () => { const next = !pinned; setPinned(next); bridge?.setAlwaysOnTop(next); };

  const { card, phase, queue, writing, revealed, direction, cards } = round;
  const jp = direction === 'jp-pt';
  const state = phase === 'right' ? 'right' : phase === 'wrong' ? 'wrong' : 'idle';
  const progress = cards ? Math.min(round.firstTries, cards) / cards * 100 : 0;
  const synced = round.sync.pending === 0;

  const bar = <div className="mini-bar">
    <span className="mini-brand"><Torii/>NihongoClimb</span>
    <span className="mini-bar-actions">
      <span className={`mini-sync ${synced ? '' : 'is-pending'}`} title={synced ? 'Tudo salvo na sua conta' : round.sync.error || 'Salvando na sua conta…'} role="status" aria-label={synced ? 'Sincronizado' : 'Aguardando sincronizar'}/>
      {bridge && <button type="button" className="mini-icon" onClick={togglePin} aria-label={pinned ? 'Deixar de ficar por cima' : 'Ficar por cima das outras janelas'} title={pinned ? 'Sempre por cima' : 'Fixar por cima'}>{pinned ? <Pin size={13}/> : <PinOff size={13}/>}</button>}
      <button type="button" className="mini-icon" onClick={() => setCompact((value) => !value)} aria-label={compact ? 'Expandir' : 'Compactar'} title={compact ? 'Expandir' : 'Compactar'}>{compact ? <Maximize2 size={13}/> : <Minimize2 size={13}/>}</button>
      {(shell === 'pip' || shell === 'popup') && <button type="button" className="mini-icon" onClick={close} aria-label="Fechar a janelinha" title="Fechar"><X size={14}/></button>}
    </span>
  </div>;

  let body;
  if (words.length === 0) {
    body = <div className="mini-body mini-center"><p className="mini-title">Ainda sem palavras</p><p className="mini-muted">Chegue à prática com ajuda do nível Palavras de um módulo no site.</p></div>;
  } else if (!queue) {
    body = <div className="mini-body mini-center"><p className="mini-muted" role="status">Preparando as cartas…</p></div>;
  } else if (phase === 'summary') {
    const missedWords = [...new Map(round.missed.map((word) => [word.id, word])).values()];
    body = <div className="mini-body mini-center">
      <p className="mini-kicker">Rodada completa</p>
      <p className="mini-title">{round.firstRight} de {cards} de primeira</p>
      {missedWords.length > 0 && <ul className="mini-chips">{missedWords.slice(0, 3).map((word) => <li key={word.id}><b lang="ja">{word.kana}</b>{word.meaning}</li>)}{missedWords.length > 3 && <li className="is-more">+{missedWords.length - 3}</li>}</ul>}
      <button type="button" className="mini-primary" onClick={round.startRound}><RotateCcw size={14} aria-hidden="true"/>Próxima rodada</button>
      <p className="mini-keys"><kbd>Enter</kbd></p>
    </div>;
  } else if (card) {
    const position = Math.min(phase !== 'asking' ? round.firstTries : round.firstTries + 1, cards);
    body = <div className="mini-body">
      <p className="mini-count">{card.repeat ? 'Revendo uma que você errou' : `${position} de ${cards}`}</p>
      <FlashMorph revealed={revealed} label={`Ouvir a palavra ${card.word.kana}`} onClick={round.speak} className="mini-morph"
        front={<Face word={card.word} japanese={jp}/>} back={<Face word={card.word} japanese={!jp}/>}/>
      <RevealLine round={round}/>
      {writing ? <form className="mini-field" data-state={state} onSubmit={(event) => { event.preventDefault(); round.submit(); }}>
        <input key={`${queue.length}-${round.pos}-${direction}`} value={phase !== 'asking' ? round.given : round.value} readOnly={phase !== 'asking'} lang={jp ? undefined : 'ja'}
          onChange={(event) => round.setValue(jp ? event.target.value : romajiToKana(event.target.value))} placeholder={jp ? 'Digite a tradução...' : 'Digite em romaji...'}
          aria-label={jp ? 'Tradução em português' : 'Leitura em romaji'} maxLength={512} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}/>
        {phase === 'wrong' ? <button type="button" onClick={round.advance} aria-label="Continuar"><ArrowRight size={17}/></button>
          : <button type="submit" disabled={phase !== 'asking' || round.value.trim() === ''} aria-label="Confirmar"><Check size={17}/></button>}
      </form> : <p className="mini-keys">
        {phase === 'wrong' ? <span><kbd>→</kbd>próxima</span> : revealed ? <><span><kbd className="is-wrong">←</kbd>errei</span><span><kbd>Espaço</kbd>voltar</span><span><kbd className="is-right">→</kbd>acertei</span></>
          : <><span><kbd>←</kbd>não sei</span><span><kbd>Espaço</kbd>revelar</span><span><kbd>→</kbd>acertei</span></>}
      </p>}
    </div>;
  }

  if (compact && card && phase !== 'summary') {
    return <div className="mini" data-state={state} data-shell={shell}>
      {bar}
      <div className="mini-strip">
        <span className="mini-score"><span className="is-right"><Check size={11}/>{round.firstRight}</span><span className="is-wrong"><X size={11}/>{round.missed.length}</span></span>
        <FlashMorph revealed={revealed} className="mini-morph is-strip" front={<Face word={card.word} japanese={jp}/>} back={<Face word={card.word} japanese={!jp}/>}/>
        <span className="mini-keys"><kbd>←</kbd><kbd>␣</kbd><kbd>→</kbd></span>
      </div>
    </div>;
  }

  return <div className="mini" data-state={state} data-shell={shell}>
    {bar}
    <div className="mini-progress" role="progressbar" aria-label="Progresso da rodada" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }}/></div>
    {/* Modo e escrita vêm do navegador: só aparecem depois que as cartas são montadas nele (sem descompasso na hidratação). */}
    {queue && <div className="mini-head">
      <span className="mini-score" aria-label={`${round.firstRight} acertos e ${round.missed.length} erros`}><span className="is-right"><Check size={12} aria-hidden="true"/>{round.firstRight}</span><span className="is-wrong"><X size={12} aria-hidden="true"/>{round.missed.length}</span></span>
      <ModeMenu mode={round.mode} onChange={round.changeMode} compact/>
      <button type="button" role="switch" aria-checked={writing} aria-label="Escrever a resposta" title={writing ? 'Escrita ligada' : 'Modo de confiança (só teclado)'} className={`mini-switch ${writing ? 'is-on' : ''}`} onClick={round.toggleWriting}>
        <Pencil size={13} aria-hidden="true"/><span className="mini-track"><span/></span>
      </button>
    </div>}
    {body}
    {!focused && phase !== 'summary' && <button type="button" className="mini-veil" onClick={() => window.focus()}>
      <span>{bridge ? 'Ctrl+Alt+setas funcionam de qualquer lugar' : 'Clique para continuar'}</span>
    </button>}
  </div>;
}
