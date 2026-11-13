'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, Globe, Layers, Lock, Menu, Minimize2, Maximize2, Pencil, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { romajiToKana } from '@/lib/exercises/romaji-input';
import { getSfxSettings, setSfxSettings, subscribeSfx } from '@/lib/audio/sfx';
import { FLASH_MODES, type FlashWord } from '@/lib/flashcards/deck';
import type { WordStat } from '@/lib/flashcards/srs';
import type { FlashModule } from '@/lib/flashcards/modules';
import { FlashMorph } from '../FlashMorph';
import { moduleLabel } from '../FlashControls';
import { MODE_INFO, useFlashKeys, useFlashRound } from '../useFlashRound';
import { Face, RevealLine } from '../FlashcardsStudy';
import './MiniFlashcards.css';

export type MiniShell = 'pip' | 'popup' | 'page';
type Panel = 'none' | 'mode' | 'menu' | 'modules';

/** Abaixo desta altura vira a faixa compacta (igual ao app nativo). */
const STRIP_BELOW = 190;
/** Altura mínima para mostrar os painéis; na faixa o menu some. */
const PANEL_MIN_H = 300;

function Key({ k, tone }: { k: '←' | '→' | '↑' | 'Enter'; tone?: 'ok' | 'err' }) {
  const icon = k === '←' ? <ArrowLeft size={12}/> : k === '→' ? <ArrowRight size={12}/> : k === '↑' ? <ArrowUp size={12}/> : 'Enter';
  return <kbd className={tone ? `is-${tone}` : undefined} aria-label={k === '↑' ? 'seta para cima' : k === '←' ? 'seta para a esquerda' : k === '→' ? 'seta para a direita' : 'Enter'}>{icon}</kbd>;
}

/**
 * Janelinha de flashcards (`/flashcards/mini`), no mesmo padrão do app nativo (`desktop/`): barra com a logo, cartão de vidro com
 * flores, modo/placar/escrita no topo do cartão, palavra que se transforma na resposta e faixa compacta quando a janela fica baixa.
 * Mesma rodada da página (`useFlashRound`): mesma conta e mesmas estatísticas. Roda no Picture-in-Picture do Chrome/Edge ou num popup.
 * Confiança: ↑ revela/volta, → acertei, ← não sei. Na faixa a escrita desliga sozinha (não há campo) e religa ao crescer.
 */
export function MiniFlashcards({ words, modules = [], initialStats, userId, shell = 'page' }: { words: FlashWord[]; modules?: FlashModule[]; initialStats: Record<string, WordStat>; userId: string; shell?: MiniShell }) {
  const round = useFlashRound({ words, modules, initialStats, userId });
  const [focused, setFocused] = useState(true);
  const [height, setHeight] = useState(420);
  const [forcedStrip, setForcedStrip] = useState(false);
  const [panelState, setPanel] = useState<Panel>('none');
  // Som dos acertos/erros: a mesma preferência do site inteiro (lib/audio/sfx).
  const sound = useSyncExternalStore(subscribeSfx, () => getSfxSettings().enabled, () => true);
  const writingBeforeStrip = useRef<boolean | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const strip = forcedStrip || height < STRIP_BELOW;
  const canPanel = !strip && height >= PANEL_MIN_H;
  // Na faixa (ou janela baixa) o painel não cabe: some, e o teclado continua valendo.
  const panel: Panel = canPanel ? panelState : 'none';
  useFlashKeys(round, panel === 'none');

  useEffect(() => {
    const update = () => setFocused(document.hasFocus());
    update();
    window.addEventListener('focus', update); window.addEventListener('blur', update);
    return () => { window.removeEventListener('focus', update); window.removeEventListener('blur', update); };
  }, []);
  useEffect(() => {
    const fit = () => setHeight(window.innerHeight);
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Faixa compacta não tem campo: com a escrita ligada as setas não passariam a carta. Desliga sozinha e religa ao crescer.
  const { writing, setWritingTemp } = round;
  useEffect(() => {
    if (strip && writing) { writingBeforeStrip.current = true; setWritingTemp(false); }
    if (!strip && writingBeforeStrip.current) { writingBeforeStrip.current = null; setWritingTemp(true); }
  }, [strip, writing, setWritingTemp]);
  useEffect(() => {
    if (panel === 'none') return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent) { if (event.key === 'Escape') setPanel('none'); return; }
      const target = event.target as HTMLElement;
      if (!panelRef.current?.contains(target) && !target.closest('[data-panel-toggle]')) setPanel('none');
    };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [panel]);

  const close = () => { try { (window.top ?? window).close(); } catch { window.close(); } };
  const toggleStrip = () => {
    const next = !strip;
    setForcedStrip(next);
    // No popup e no Picture-in-Picture o navegador costuma deixar a própria janela mudar de tamanho; se recusar, o layout já muda.
    try { (window.top ?? window).resizeTo(Math.max(window.outerWidth, 320), next ? 150 : 460); } catch { /* sem permissão */ }
  };
  const toggleSound = () => setSfxSettings({ enabled: !sound });

  const { card, phase, queue, revealed, direction, cards } = round;
  const jp = direction === 'jp-pt';
  const state = phase === 'right' ? 'right' : phase === 'wrong' ? 'wrong' : 'idle';
  const progress = cards ? Math.min(round.firstTries, cards) / cards * 100 : 0;
  const synced = round.sync.pending === 0;

  const bar = <div className="mini-bar">
    <span className="mini-brand">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo pequena e fixa, sem otimização de imagem */}
      <img src="/images/logo-sun.png" alt="" width={22} height={18}/>
      <span>Nihongo<b>Climb</b></span>
    </span>
    <span className="mini-bar-actions">
      <span className={`mini-sync ${synced ? '' : 'is-pending'}`} title={synced ? 'Tudo salvo na sua conta' : round.sync.error || 'Salvando na sua conta…'} role="status" aria-label={synced ? 'Sincronizado' : 'Aguardando sincronizar'}/>
      {canPanel && <button type="button" data-panel-toggle className={`mini-icon ${panel === 'menu' || panel === 'modules' ? 'is-open' : ''}`} onClick={() => setPanel((p) => p === 'menu' || p === 'modules' ? 'none' : 'menu')} aria-label="Módulos, som e voz" title="Módulos, som e voz"><Menu size={15}/></button>}
      <button type="button" className="mini-icon" onClick={toggleStrip} aria-label={strip ? 'Voltar à janela inteira' : 'Deixar pequena (faixa)'} title={strip ? 'Voltar à janela inteira' : 'Deixar pequena (faixa)'}>{strip ? <Maximize2 size={13}/> : <Minimize2 size={13}/>}</button>
      {(shell === 'pip' || shell === 'popup') && <button type="button" className="mini-icon is-danger" onClick={close} aria-label="Fechar a janelinha" title="Fechar"><X size={15}/></button>}
    </span>
  </div>;

  const keysConfidence = phase === 'wrong'
    ? <><span><Key k="→"/>próxima</span></>
    : revealed ? <><span><Key k="←" tone="err"/>errei</span><span><Key k="↑"/>voltar</span><span><Key k="→" tone="ok"/>acertei</span></>
      : <><span><Key k="←"/>não sei</span><span><Key k="↑"/>revelar</span><span><Key k="→"/>acertei</span></>;

  if (strip) {
    return <div className="mini is-strip" data-state={state} data-shell={shell}>
      {bar}
      <div className="mini-strip">
        <span className="mini-strip-score"><span className="is-right"><Check size={11} aria-hidden="true"/>{round.firstRight}</span><span className="is-wrong"><X size={11} aria-hidden="true"/>{round.missed.length}</span></span>
        {card && phase !== 'summary'
          ? <FlashMorph revealed={revealed} className="mini-morph is-strip" onClick={round.speak} label={`Ouvir a palavra ${card.word.kana}`} front={<Face word={card.word} japanese={jp}/>} back={<Face word={card.word} japanese={!jp}/>}/>
          : <span className="mini-strip-done">{words.length ? 'Rodada completa · → recomeça' : 'Sem palavras ainda'}</span>}
        <span className="mini-strip-keys"><Key k="←"/><Key k="↑"/><Key k="→"/></span>
      </div>
    </div>;
  }

  let body;
  if (words.length === 0) {
    body = <div className="mini-body mini-center"><p className="mini-title">Ainda sem palavras</p><p className="mini-muted">Chegue à prática com ajuda do nível Palavras de um módulo no site.</p></div>;
  } else if (!queue) {
    body = <div className="mini-body mini-center"><p className="mini-muted" role="status">Preparando as cartas…</p></div>;
  } else if (round.words.length === 0) {
    body = <div className="mini-body mini-center"><p className="mini-muted">Os módulos escolhidos não têm palavras. Abra ☰ → Módulos.</p></div>;
  } else if (phase === 'summary') {
    const missedWords = [...new Map(round.missed.map((word) => [word.id, word])).values()];
    body = <div className="mini-body mini-center">
      <p className="mini-kicker">Rodada completa</p>
      <p className="mini-score-big">{round.firstRight} de {cards}</p>
      <p className="mini-muted">de primeira</p>
      {missedWords.length > 0 ? <ul className="mini-chips">{missedWords.slice(0, 3).map((word) => <li key={word.id}><b lang="ja">{word.kana}</b>{word.meaning}</li>)}{missedWords.length > 3 && <li className="is-more">+{missedWords.length - 3}</li>}</ul>
        : <p className="mini-perfect">Nenhuma palavra errada. Sensacional!</p>}
      <button type="button" className="mini-primary" onClick={round.startRound}><RotateCcw size={14} aria-hidden="true"/>Próxima rodada</button>
      <p className="mini-keys"><Key k="Enter"/></p>
    </div>;
  } else if (card) {
    const position = Math.min(phase !== 'asking' ? round.firstTries : round.firstTries + 1, cards);
    body = <div className="mini-body">
      <p className="mini-count">{card.repeat ? 'Revendo uma que você errou' : `${position} / ${cards}`}</p>
      <FlashMorph revealed={revealed} label={`Ouvir a palavra ${card.word.kana}`} onClick={round.speak} className="mini-morph"
        front={<Face word={card.word} japanese={jp}/>} back={<Face word={card.word} japanese={!jp}/>}/>
      <RevealLine round={round}/>
      {round.writing ? <>
        <form className="mini-field" data-state={state} onSubmit={(event) => { event.preventDefault(); round.submit(); }}>
          <input key={`${queue.length}-${round.pos}-${direction}`} value={phase !== 'asking' ? round.given : round.value} readOnly={phase !== 'asking'} lang={jp ? undefined : 'ja'}
            onChange={(event) => round.setValue(jp ? event.target.value : romajiToKana(event.target.value))} placeholder={jp ? 'Digite a tradução...' : 'Digite em romaji...'}
            aria-label={jp ? 'Tradução em português' : 'Leitura em romaji'} maxLength={512} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}/>
          {phase === 'wrong' ? <button type="button" onClick={round.advance} aria-label="Continuar"><ArrowRight size={17}/></button>
            : <button type="submit" disabled={phase !== 'asking' || round.value.trim() === ''} aria-label="Confirmar"><Check size={17}/></button>}
        </form>
        <p className="mini-note">
          {phase === 'right' ? <span className="is-right">Certo!</span>
            : phase === 'wrong' ? <span className="is-wrong">{round.given ? <>Você escreveu: {round.given} · </> : null}Enter continua</span>
              : <button type="button" className="mini-skip" onClick={round.skip} title="Conta como não sei e mostra a resposta">Pular</button>}
        </p>
      </> : <p className="mini-keys">{keysConfidence}</p>}
    </div>;
  }

  return <div className="mini" data-state={state} data-shell={shell}>
    {bar}
    <div className="mini-progress" role="progressbar" aria-label="Progresso da rodada" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }}/></div>
    <section className="mini-card" aria-label="Flashcard">
      {/* Modo e escrita vêm do navegador: só aparecem depois que as cartas são montadas nele (sem descompasso na hidratação). */}
      {queue && <div className="mini-head">
        <button type="button" data-panel-toggle className={`mini-mode ${panel === 'mode' ? 'is-open' : ''}`} onClick={() => setPanel((p) => p === 'mode' ? 'none' : 'mode')} aria-haspopup="listbox" aria-expanded={panel === 'mode'} aria-label={`Modo dos flashcards: ${MODE_INFO[round.mode].label}. Alterar`}>
          <span lang="ja">{MODE_INFO[round.mode].short}</span><ChevronDown size={13} aria-hidden="true"/>
        </button>
        <span className="mini-head-right">
          <span className="mini-score" aria-label={`${round.firstRight} acertos e ${round.missed.length} erros`}><span className="is-right"><Check size={12} aria-hidden="true"/>{round.firstRight}</span><span className="is-wrong"><X size={12} aria-hidden="true"/>{round.missed.length}</span></span>
          <button type="button" role="switch" aria-checked={round.writing} aria-label="Escrever a resposta" title={round.writing ? 'Escrevendo' : 'Modo de confiança: ↑ revela, setas dão a nota'} className={`mini-switch ${round.writing ? 'is-on' : ''}`} onClick={round.toggleWriting}>
            <Pencil size={13} aria-hidden="true"/><span className="mini-track"><span/></span>
          </button>
        </span>
      </div>}
      {body}
    </section>

    {panel !== 'none' && canPanel && <div className={`mini-panel is-${panel}`} ref={panelRef}>
      {panel === 'mode' && <ul role="listbox" aria-label="Modo dos flashcards">
        {FLASH_MODES.map((item) => <li key={item} role="option" aria-selected={item === round.mode}>
          <button type="button" onClick={() => { round.changeMode(item); setPanel('none'); }}>
            <span><strong>{MODE_INFO[item].label}</strong><small>{MODE_INFO[item].hint}</small></span>{item === round.mode && <Check size={15} aria-hidden="true"/>}
          </button>
        </li>)}
      </ul>}
      {panel === 'menu' && <div role="dialog" aria-label="Módulos, som e voz">
        {modules.length > 0 && <button type="button" className="mini-row" onClick={() => setPanel('modules')}><Layers size={16} aria-hidden="true"/><span>Módulos</span><em>{moduleLabel(modules, round.selectedModules)}</em></button>}
        <button type="button" className="mini-row" role="switch" aria-checked={sound} onClick={toggleSound}>{sound ? <Volume2 size={16} aria-hidden="true"/> : <VolumeX size={16} aria-hidden="true"/>}<span>{sound ? 'Som ligado' : 'Som desligado'}</span></button>
        <button type="button" className="mini-row" role="switch" aria-checked={round.voice} aria-label="Voz automática" onClick={round.toggleVoice}><Volume2 size={16} aria-hidden="true"/><span>Voz automática</span><em>{round.voice ? 'ligada' : 'desligada'}</em></button>
        <a className="mini-row" href="/flashcards" target="_blank" rel="noreferrer"><Globe size={16} aria-hidden="true"/><span>Abrir o site</span></a>
      </div>}
      {panel === 'modules' && <div role="group" aria-label="Módulos das palavras">
        <p className="mini-panel-title">De quais módulos você quer as palavras?</p>
        <ul className="mini-modules">
          {modules.map((module) => {
            const on = round.selectedModules.includes(module.id);
            const toggle = () => round.changeModules(on ? round.selectedModules.filter((id) => id !== module.id) : [...round.selectedModules, module.id]);
            return <li key={module.id}>
              <label className={module.unlocked ? undefined : 'is-locked'} title={module.unlocked ? undefined : 'Chegue à prática com ajuda do nível Palavras deste módulo para liberar'}>
                <input type="checkbox" checked={on} disabled={!module.unlocked} onChange={toggle}/>
                <span className="mini-badge" lang="ja" aria-hidden="true">{module.kana}</span>
                <span className="mini-module-text"><strong>{module.title}</strong><small>{module.unlocked ? `${module.words} palavras` : 'Chegue à prática com ajuda para liberar'}</small></span>
                <span className="mini-check" aria-hidden="true">{module.unlocked ? on && <Check size={12}/> : <Lock size={11}/>}</span>
              </label>
            </li>;
          })}
        </ul>
        <div className="mini-panel-foot">
          <button type="button" className="mini-link" disabled={round.selectedModules.length === 0} onClick={() => round.changeModules([])}>Usar todos</button>
          <button type="button" className="mini-done" onClick={() => setPanel('none')}>Pronto</button>
        </div>
      </div>}
    </div>}

    {!focused && phase !== 'summary' && panel === 'none' && <button type="button" className="mini-veil" onClick={() => window.focus()}>
      <span>Clique para continuar</span>
    </button>}
  </div>;
}
