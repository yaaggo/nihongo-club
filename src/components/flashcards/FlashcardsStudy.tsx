'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, Layers, Lock, SquareStack, RotateCcw, Repeat, Volume2, VolumeX, X } from 'lucide-react';
import { FocusScreen } from '@/components/ui/FocusScreen';
import { playJapaneseText } from '@/lib/audio/speech';
import { playSfx } from '@/lib/audio/sfx';
import { finalizeKana, romajiToKana } from '@/lib/exercises/romaji-input';
import { FLASH_MODES, buildBothRound, buildRound, isFlashAnswerCorrect, reinsertOffset, type FlashDirection, type FlashMode, type FlashWord } from '@/lib/flashcards/deck';
import { nextStat, type WordStat } from '@/lib/flashcards/srs';
import { FLASH_MODULES_KEY, filterWordsByModules, sanitizeModuleSelection, type FlashModule } from '@/lib/flashcards/modules';
import './FlashcardsStudy.css';
import { ReviewOutbox, type SyncState } from '@/lib/flashcards/outbox';

interface Card { word: FlashWord; repeat: boolean; coin: number; /** Direção fixa da carta no modo "os dois" (as repetições de erro mantêm a mesma). */ dir?: FlashDirection }
type Phase = 'asking' | 'right' | 'wrong' | 'summary';
const MODE_KEY = 'nihongo-flash-mode';
const VOICE_KEY = 'nihongo-flash-voice';
const LOOP_KEY = 'nihongo-flash-loop';
function readLoop(): boolean {
  try { return localStorage.getItem(LOOP_KEY) === 'on'; } catch { return false; }
}
function readVoice(): boolean {
  try { return localStorage.getItem(VOICE_KEY) !== 'off'; } catch { return true; }
}
const MODE_INFO: Record<FlashMode, { label: string; short: string; hint: string }> = {
  'jp-pt': { label: 'Japonês → Português', short: '日 → PT', hint: 'Veja o hiragana e escreva em português' },
  'pt-ro': { label: 'Português → Romaji', short: 'PT → Ro', hint: 'Veja em português e escreva em romaji' },
  both: { label: 'Os dois', short: '日 ⇄ PT', hint: 'Alterna entre os dois modos a cada palavra' },
};
const AUTO_ADVANCE_MS = 850;

const directionOf = (mode: FlashMode, card: Card): FlashDirection => mode === 'both' ? (card.dir ?? (card.coin < 0.5 ? 'jp-pt' : 'pt-ro')) : mode;

function readMode(): FlashMode {
  try { const saved = localStorage.getItem(MODE_KEY); if (FLASH_MODES.includes(saved as FlashMode)) return saved as FlashMode; } catch { /* sem armazenamento */ }
  return 'jp-pt';
}

/** Seletor discreto de modo: um botão no topo que abre a lista dos três modos. */
function ModeMenu({ mode, onChange }: { mode: FlashMode; onChange: (mode: FlashMode) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => { if (event instanceof KeyboardEvent ? event.key === 'Escape' : !root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return <div className="fc-mode" ref={root}>
    <button type="button" className="fc-mode-button" aria-haspopup="listbox" aria-expanded={open} aria-label={`Modo dos flashcards: ${MODE_INFO[mode].label}. Alterar`} onClick={() => setOpen((value) => !value)}>
      <span className="fc-mode-prefix">Modo:</span><span className="fc-mode-long">{MODE_INFO[mode].label}</span><span className="fc-mode-short" lang="ja">{MODE_INFO[mode].short}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <ul className="fc-mode-list" role="listbox" aria-label="Modo dos flashcards">
      {FLASH_MODES.map((item) => <li key={item} role="option" aria-selected={item === mode}>
        <button type="button" onClick={() => { onChange(item); setOpen(false); }}>
          <span><strong>{MODE_INFO[item].label}</strong><small>{MODE_INFO[item].hint}</small></span>{item === mode && <Check size={16} aria-hidden="true"/>}
        </button>
      </li>)}
    </ul>}
  </div>;
}

function readModules(modules: readonly FlashModule[]): string[] {
  try { return sanitizeModuleSelection(JSON.parse(localStorage.getItem(FLASH_MODULES_KEY) ?? '[]'), modules); } catch { return []; }
}

/** Seletor de módulos ao lado do modo: marque de quais módulos quer as palavras. Nada marcado = todos. */
function ModuleMenu({ modules, selected, onChange }: { modules: readonly FlashModule[]; selected: readonly string[]; onChange: (selected: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => { if (event instanceof KeyboardEvent ? event.key === 'Escape' : !root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const chosen = new Set(selected);
  const label = selected.length === 0 ? 'Todos' : selected.length === 1 ? (modules.find((module) => module.id === selected[0])?.title ?? '1') : `${selected.length} selecionados`;
  const toggle = (id: string) => onChange(chosen.has(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  return <div className="fc-mode fc-modules" ref={root}>
    <button type="button" className="fc-mode-button" aria-haspopup="true" aria-expanded={open} aria-label={`Módulos das palavras: ${label}. Alterar`} onClick={() => setOpen((value) => !value)}>
      <Layers size={16} aria-hidden="true" className="fc-modules-icon"/><span className="fc-mode-prefix">Módulos:</span><span className="fc-modules-label">{label}</span><span className="fc-mode-short">{selected.length || 'Todos'}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <div className="fc-mode-list fc-modules-list" role="group" aria-label="Módulos das palavras">
      <p className="fc-modules-head">De quais módulos você quer as palavras?</p>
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
    </div>}
  </div>;
}

/**
 * Flashcards de palavras: um laço sem fim de rodadas. Cada rodada traz TODAS as palavras já vistas (chegou à prática com ajuda do nível Palavras) dos módulos escolhidos no seletor, em
 * ordem aleatória enviesada pelas que você mais erra ou treina pouco (`lib/flashcards/deck.ts`). Errou: mostra a resposta certa e
 * espera o toque; a palavra volta de 3 a 5 cartas depois. Só a primeira tentativa de cada palavra na rodada atualiza a repetição espaçada.
 */
export function FlashcardsStudy({ words: allWords, modules = [], initialStats, backHref, userId='local' }: { words: FlashWord[]; modules?: FlashModule[]; initialStats: Record<string, WordStat>; backHref: string; userId?:string }) {
  const [sync,setSync]=useState<SyncState>({pending:0,error:''});
  const outbox=useRef<ReviewOutbox|null>(null);
  useEffect(()=>{
    let storage:Storage|null=null;try{storage=localStorage;}catch{/* Keep the in-memory queue available. */}
    const box=new ReviewOutbox(userId,storage,review=>fetch('/api/flashcards/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(review),keepalive:true}),setSync);
    outbox.current=box;box.start();
    const online=()=>void box.flush();window.addEventListener('online',online);
    return()=>{window.removeEventListener('online',online);box.stop();outbox.current=null;};
  },[userId]);
  const syncNotice=sync.pending>0&&sync.error?<p className="fc-sub" role="status">{sync.error}<button type="button" className="profile-text-button" onClick={()=>void outbox.current?.flush()}>Tentar sincronizar</button></p>:null;
  // O modo lembrado só aparece depois que as cartas são montadas no navegador (antes disso a tela mostra "Preparando"), então não há descompasso na hidratação.
  const [mode, setModeState] = useState<FlashMode>(() => (typeof window === 'undefined' ? 'jp-pt' : readMode()));
  // Voz automática (interruptor): ligada, a palavra em hiragana é falada sozinha sempre que aparece. Lembrada entre visitas.
  const [voice, setVoice] = useState<boolean>(() => (typeof window === 'undefined' ? true : readVoice()));
  // Ciclo contínuo (interruptor no canto superior direito): ligado, ao fim da rodada já começa a próxima, sem tela de resumo nem Enter.
  const [loop, setLoop] = useState<boolean>(() => (typeof window === 'undefined' ? false : readLoop()));
  // Módulos escolhidos no seletor (vazio = todos), lembrados no navegador. Só as palavras deles entram nas rodadas.
  const [selectedModules, setSelectedModules] = useState<string[]>(() => (typeof window === 'undefined' ? [] : readModules(modules)));
  const words = useMemo(() => filterWordsByModules(allWords, selectedModules), [allWords, selectedModules]);
  const stats = useRef<Record<string, WordStat>>({ ...initialStats });
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<Phase>('asking');
  const [value, setValue] = useState('');
  const [given, setGiven] = useState('');
  const [firstRight, setFirstRight] = useState(0);
  const [missed, setMissed] = useState<FlashWord[]>([]);
  const lastWordId = useRef<string | undefined>(undefined);
  const roundId = useRef<string | undefined>(undefined);

  const total = words.length;
  // "Os dois" = duas passagens (uma em cada direção), então a rodada tem o dobro de cartas.
  const cards = mode === 'both' ? total * 2 : total;
  const firstTries = firstRight + missed.length;
  const startRound = useCallback(() => {
    roundId.current = crypto.randomUUID();
    if (mode === 'both') setQueue(buildBothRound(words, stats.current, Date.now(), Math.random, lastWordId.current).map(({ word, dir }) => ({ word, dir, repeat: false, coin: Math.random() })));
    else setQueue(buildRound(words, stats.current, Date.now(), Math.random, lastWordId.current).map((word) => ({ word, repeat: false, coin: Math.random() })));
    setPos(0); setPhase('asking'); setValue(''); setGiven(''); setFirstRight(0); setMissed([]);
  }, [words, mode]);

  useEffect(() => { if (total > 0) startRound(); }, [startRound, total]);

  function changeMode(next: FlashMode) {
    setModeState(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* ignora */ }
    if (phase === 'asking') setValue('');
  }

  const card = queue && phase !== 'summary' ? queue[pos] : null;
  const direction = card ? directionOf(mode, card) : 'jp-pt';

  function changeModules(next: string[]) {
    setSelectedModules(next);
    try { localStorage.setItem(FLASH_MODULES_KEY, JSON.stringify(next)); } catch { /* ignora */ }
  }

  function toggleLoop() {
    const next = !loop;
    setLoop(next);
    try { localStorage.setItem(LOOP_KEY, next ? 'on' : 'off'); } catch { /* ignora */ }
  }
  useEffect(() => { if (loop && phase === 'summary') startRound(); }, [loop, phase, startRound]);

  function toggleVoice() {
    const next = !voice;
    setVoice(next);
    try { localStorage.setItem(VOICE_KEY, next ? 'on' : 'off'); } catch { /* ignora */ }
  }
  // Fala a palavra quando o hiragana aparece: na pergunta (hiragana → português) ou, na outra direção, quando a resposta o revela.
  useEffect(() => {
    if (!voice || !card) return;
    const showsKana = direction === 'jp-pt' ? phase === 'asking' : phase === 'right' || phase === 'wrong';
    if (showsKana) playJapaneseText(card.word.kana);
  }, [voice, card, phase, direction]);

  function submit() {
    if (!card || phase !== 'asking' || !queue || value.trim() === '') return;
    // Português → romaji: o que se digita vira hiragana ao vivo; vale se o hiragana final for o da palavra (ou o romaji bater).
    const typed = direction === 'pt-ro' ? finalizeKana(value).trim() : value.trim();
    const correct = direction === 'pt-ro' ? typed === card.word.kana || isFlashAnswerCorrect(card.word, direction, value) : isFlashAnswerCorrect(card.word, direction, value);
    setGiven(typed); setPhase(correct ? 'right' : 'wrong'); playSfx(correct ? 'correct' : 'wrong');
    if (!card.repeat) {
      stats.current[card.word.id] = nextStat(stats.current[card.word.id], correct, Date.now());
      outbox.current?.enqueue({reviewId:crypto.randomUUID(),wordId:card.word.id,direction,value:typed,correct,at:Date.now(),roundId:roundId.current});
      if (correct) setFirstRight((count) => count + 1); else setMissed((list) => [...list, card.word]);
    }
    if (!correct) {
      const remaining = queue.length - pos - 1;
      const at = pos + 1 + reinsertOffset(remaining);
      setQueue((current) => current && [...current.slice(0, at), { word: card.word, repeat: true, coin: Math.random(), dir: card.dir }, ...current.slice(at)]);
    }
  }

  const advance = useCallback(() => {
    if (!queue) return;
    lastWordId.current = queue[pos]?.word.id;
    if (pos + 1 >= queue.length) { setPhase('summary'); return; }
    setPos((index) => index + 1); setPhase('asking'); setValue(''); setGiven('');
  }, [queue, pos]);

  // Acertou: segue sozinho em instantes. Errou (ou fim da rodada): espera o toque ou o Enter.
  useEffect(() => {
    if (phase !== 'right') return;
    const timer = setTimeout(advance, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [phase, advance]);
  useEffect(() => {
    if (phase === 'asking') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat) return;
      event.preventDefault();
      if (phase === 'summary') startRound(); else advance();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, advance, startRound]);

  const frame = useMemo(() => ({ backHref, backLabel: 'Voltar para a jornada', progressLabel: 'Progresso da rodada' }), [backHref]);

  if (total === 0) {
    return <FocusScreen {...frame} value={0} max={1} progress={false}>
      <section className="fc-stage fc-empty"><SquareStack size={34} aria-hidden="true"/><h1>Seus flashcards ainda estão vazios</h1>
        <p>Eles usam as palavras dos módulos que você já viu: chegue à <strong>prática com ajuda</strong> do nível Palavras de algum módulo e volte aqui para treinar.</p>
        <Link className="fc-primary" href={backHref}>Voltar para a jornada</Link></section>
    </FocusScreen>;
  }
  if (!queue) return <FocusScreen {...frame} value={0} max={total} progress={false}><div role="status" className="fc-stage fc-loading">Preparando as cartas…</div></FocusScreen>;

  const header = <div className="fc-controls"><ModeMenu mode={mode} onChange={changeMode}/>{modules.length > 0 && <ModuleMenu modules={modules} selected={selectedModules} onChange={changeModules}/>}</div>;
  const loopSwitch = <button type="button" role="switch" aria-checked={loop} className={`fc-loop ${loop ? 'is-on' : 'is-off'}`} aria-label="Repetir sem parar" title={loop ? 'Ciclo contínuo ligado: recomeça sozinho ao terminar' : 'Ciclo contínuo desligado'} onClick={toggleLoop}><Repeat size={18} aria-hidden="true"/></button>;
  const score = <span className="fc-score" aria-label={`${firstRight} acertos e ${missed.length} erros nesta rodada`}><span className="is-right"><Check size={14} aria-hidden="true"/>{firstRight}</span><span className="is-wrong"><X size={14} aria-hidden="true"/>{missed.length}</span></span>;

  if (phase === 'summary') {
    // No modo "os dois" a mesma palavra pode errar nas duas direções: a lista mostra cada uma uma vez.
    const missedWords = [...new Map(missed.map((word) => [word.id, word])).values()];
    const hit = cards ? Math.round(firstRight / cards * 100) : 0;
    return <FocusScreen {...frame} value={cards} max={cards} center={header} right={<span className="fc-top-right">{score}{loopSwitch}</span>}>
      <section className="fc-stage fc-summary" aria-labelledby="fc-summary-title">
        {syncNotice}
        <p className="fc-kicker"><span>Rodada completa</span></p>
        <h1 id="fc-summary-title">{firstRight} de {cards} de primeira</h1>
        <p className="fc-sub">{hit}% de acerto na primeira tentativa. {missedWords.length ? 'Estas voltam com mais frequência:' : 'Nenhuma palavra errada. Sensacional!'}</p>
        {missedWords.length > 0 && <ul className="fc-missed">{missedWords.slice(0, 8).map((word) => <li key={word.id}><span lang="ja">{word.kana}</span><small>{word.meaning}</small></li>)}{missedWords.length > 8 && <li className="fc-more">+{missedWords.length - 8}</li>}</ul>}
        <button type="button" className="fc-primary" onClick={startRound}><RotateCcw size={18} aria-hidden="true"/>Próxima rodada</button>
      </section>
    </FocusScreen>;
  }

  const current = card!;
  const jp = direction === 'jp-pt';
  const answer = jp ? current.word.meaning : current.word.kana;
  const extras = jp ? current.word.aliases.slice(0, 2) : [];
  const state = phase === 'right' ? 'right' : phase === 'wrong' ? 'wrong' : 'idle';
  const answered = phase !== 'asking';
  return <FocusScreen {...frame} value={Math.min(firstTries, cards)} max={cards} center={header} right={<span className="fc-top-right">{score}{loopSwitch}</span>}>
    <section className="fc-stage" data-direction={direction} aria-label="Flashcard">
      <p className="fc-kicker"><span>Flashcards</span></p>
      <p className="fc-meta"><SquareStack size={18} aria-hidden="true"/>{current.repeat ? 'Revendo uma que você errou' : `Palavra ${Math.min(answered ? firstTries : firstTries + 1, cards)} de ${cards}`}</p>
      <div className="fc-prompt">
        {jp ? <span className="fc-kana" lang="ja">{current.word.kana}</span> : <span className="fc-pt">{current.word.meaning}</span>}
      </div>
      <button type="button" role="switch" aria-checked={voice} className={`fc-speaker ${voice ? 'is-on' : 'is-off'}`} aria-label="Voz automática" title={voice ? 'Voz ligada: fala cada palavra em japonês' : 'Voz desligada'} onClick={toggleVoice}>{voice ? <Volume2 size={24} aria-hidden="true"/> : <VolumeX size={24} aria-hidden="true"/>}</button>
      <form className="fc-form" data-state={state} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <input key={`${queue.length}-${pos}-${direction}`} className="fc-input" value={answered ? given : value} readOnly={answered} onChange={(event) => setValue(jp ? event.target.value : romajiToKana(event.target.value))} lang={jp ? undefined : 'ja'} data-kana={jp ? undefined : 'true'}
          placeholder={jp ? 'Digite a tradução...' : 'Digite em romaji...'} aria-label={jp ? 'Tradução em português' : 'Leitura em romaji'}
          maxLength={512} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" />
        {!answered && <button type="submit" className="fc-verify" disabled={value.trim() === ''}><ArrowRight size={18} aria-hidden="true"/>Verificar</button>}
      </form>
      {phase === 'right' && <p className="fc-result is-right" role="status"><Check size={20} aria-hidden="true"/>Certo! <span>{jp ? `${current.word.kana} · ${current.word.romaji}` : current.word.kana}</span></p>}
      {phase === 'wrong' && <div className="fc-result is-wrong" role="alert">
        <p className="fc-result-title"><X size={20} aria-hidden="true"/>Resposta certa</p>
        <p className="fc-answer">{answer}</p>
        {extras.length > 0 && <p className="fc-also">também: {extras.join(' · ')}</p>}
        <p className="fc-reading"><span lang="ja">{current.word.kana}</span> · {current.word.romaji}
          <button type="button" className="fc-speaker is-small" aria-label={`Ouvir a palavra ${current.word.kana}`} onClick={() => playJapaneseText(current.word.kana)}><Volume2 size={16} aria-hidden="true"/></button></p>
        <p className="fc-typed">Você escreveu: <s>{given}</s></p>
        <button type="button" className="fc-primary" onClick={advance}>Continuar<ArrowRight size={18} aria-hidden="true"/></button>
        <p className="fc-hint">ou aperte Enter</p>
      </div>}
      <span className="sr-only" aria-live="polite">{phase === 'right' ? 'Certo.' : phase === 'wrong' ? `Errado. A resposta certa é ${answer}.` : ''}</span>
    </section>
  </FocusScreen>;
}
