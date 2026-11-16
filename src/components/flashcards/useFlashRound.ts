'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playJapaneseText } from '@/lib/audio/speech';
import { usePreloadJapanese } from '@/lib/audio/use-preload-japanese';
import { playSfx } from '@/lib/audio/sfx';
import { finalizeKana } from '@/lib/exercises/romaji-input';
import { FLASH_MODES, buildBothRound, buildRound, isFlashAnswerCorrect, reinsertOffset, type FlashDirection, type FlashMode, type FlashWord } from '@/lib/flashcards/deck';
import { nextStat, type WordStat } from '@/lib/flashcards/srs';
import { FLASH_MODULES_KEY, filterWordsByModules, sanitizeModuleSelection, type FlashModule } from '@/lib/flashcards/modules';
import { ReviewOutbox, type SyncState } from '@/lib/flashcards/outbox';

export interface FlashCard { word: FlashWord; repeat: boolean; coin: number; /** Direção fixa da carta no modo "os dois" (as repetições de erro mantêm a mesma). */ dir?: FlashDirection }
export type FlashPhase = 'asking' | 'right' | 'wrong' | 'summary';

export const MODE_KEY = 'nihongo-flash-mode';
export const VOICE_KEY = 'nihongo-flash-voice';
export const LOOP_KEY = 'nihongo-flash-loop';
export const WRITING_KEY = 'nihongo-flash-writing';

export const MODE_INFO: Record<FlashMode, { label: string; short: string; hint: string }> = {
  'jp-pt': { label: 'Japonês → Português', short: '日 → PT', hint: 'Veja o hiragana e responda em português' },
  'pt-ro': { label: 'Português → Romaji', short: 'PT → あ', hint: 'Veja em português e responda em romaji' },
  both: { label: 'Os dois', short: '日 ⇄ PT', hint: 'Alterna entre os dois modos a cada palavra' },
};

/** Acertou digitando: tempo para ler o "Certo!" antes de seguir. */
const AUTO_ADVANCE_MS = 850;
/** Acertou no modo de confiança: só o brilho verde, para manter o ritmo do teclado. */
const SELF_ADVANCE_MS = 320;

const read = <T,>(fn: () => T, fallback: T): T => { if (typeof window === 'undefined') return fallback; try { return fn(); } catch { return fallback; } };
const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ } };
const readMode = (): FlashMode => { const saved = localStorage.getItem(MODE_KEY); return FLASH_MODES.includes(saved as FlashMode) ? saved as FlashMode : 'jp-pt'; };

export const directionOf = (mode: FlashMode, card: FlashCard): FlashDirection => mode === 'both' ? (card.dir ?? (card.coin < 0.5 ? 'jp-pt' : 'pt-ro')) : mode;

/**
 * Estado de uma rodada de flashcards, compartilhado pela página `/flashcards` e pela janelinha (`/flashcards/mini`).
 * Cada rodada traz TODAS as palavras já vistas dos módulos escolhidos, em ordem enviesada pelas mais erradas (`lib/flashcards/deck.ts`).
 * Errou: a palavra volta de 3 a 5 cartas depois. Só a primeira tentativa de cada palavra na rodada atualiza a repetição espaçada,
 * e cada resposta vai para a `ReviewOutbox` (sobrevive a recarregar e a ficar sem internet).
 *
 * Dois jeitos de responder: escrevendo (`submit`, o servidor confere o texto) ou no modo de confiança (`reveal` + `grade`,
 * o servidor grava a nota informada com `method: 'self'`).
 */
export function useFlashRound({ words: allWords, modules = [], initialStats, userId = 'local', writingOnly = false }: { words: FlashWord[]; modules?: FlashModule[]; initialStats: Record<string, WordStat>; userId?: string; /** Página `/flashcards`: sempre escrevendo (o modo de confiança é só da janelinha). */ writingOnly?: boolean }) {
  const [sync, setSync] = useState<SyncState>({ pending: 0, error: '' });
  const outbox = useRef<ReviewOutbox | null>(null);
  useEffect(() => {
    let storage: Storage | null = null; try { storage = localStorage; } catch { /* Mantém a fila em memória. */ }
    const box = new ReviewOutbox(userId, storage, (review) => fetch('/api/flashcards/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(review), keepalive: true }), setSync);
    outbox.current = box; box.start();
    const online = () => void box.flush(); window.addEventListener('online', online);
    return () => { window.removeEventListener('online', online); box.stop(); outbox.current = null; };
  }, [userId]);

  // As preferências lembradas só aparecem depois que as cartas são montadas no navegador (antes a tela mostra "Preparando").
  const [mode, setModeState] = useState<FlashMode>(() => read(readMode, 'jp-pt'));
  const [voice, setVoice] = useState<boolean>(() => read(() => localStorage.getItem(VOICE_KEY) !== 'off', true));
  const [loop, setLoop] = useState<boolean>(() => read(() => localStorage.getItem(LOOP_KEY) === 'on', false));
  const [writingPref, setWriting] = useState<boolean>(() => read(() => localStorage.getItem(WRITING_KEY) !== 'off', true));
  const writing = writingOnly || writingPref;
  const [selectedModules, setSelectedModules] = useState<string[]>(() => read(() => sanitizeModuleSelection(JSON.parse(localStorage.getItem(FLASH_MODULES_KEY) ?? '[]'), modules), []));
  const words = useMemo(() => filterWordsByModules(allWords, selectedModules), [allWords, selectedModules]);
  const stats = useRef<Record<string, WordStat>>({ ...initialStats });
  const [queue, setQueue] = useState<FlashCard[] | null>(null);
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<FlashPhase>('asking');
  const [revealed, setRevealed] = useState(false);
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
    setPos(0); setPhase('asking'); setRevealed(false); setValue(''); setGiven(''); setFirstRight(0); setMissed([]);
  }, [words, mode]);
  useEffect(() => { if (total > 0) startRound(); }, [startRound, total]);
  useEffect(() => { if (loop && phase === 'summary') startRound(); }, [loop, phase, startRound]);

  const card = queue && phase !== 'summary' ? queue[pos] ?? null : null;
  const direction: FlashDirection = card ? directionOf(mode, card) : 'jp-pt';
  // A próxima palavra já fica baixada: ela é falada assim que aparece.
  usePreloadJapanese([card?.word.kana, queue?.[pos + 1]?.word.kana]);

  const changeMode = useCallback((next: FlashMode) => { setModeState(next); save(MODE_KEY, next); setValue(''); setRevealed(false); }, []);
  const changeModules = useCallback((next: string[]) => { setSelectedModules(next); save(FLASH_MODULES_KEY, JSON.stringify(next)); }, []);
  const toggleLoop = useCallback(() => setLoop((on) => { save(LOOP_KEY, on ? 'off' : 'on'); return !on; }), []);
  const toggleVoice = useCallback(() => setVoice((on) => { save(VOICE_KEY, on ? 'off' : 'on'); return !on; }), []);
  const toggleWriting = useCallback(() => setWriting((on) => { save(WRITING_KEY, on ? 'off' : 'on'); return !on; }), []);
  /** Liga/desliga a escrita sem gravar a preferência (a janelinha desliga sozinha na faixa compacta e religa ao crescer). */
  const setWritingTemp = useCallback((on: boolean) => setWriting(on), []);

  // Fala a palavra quando o hiragana aparece: na pergunta (hiragana → português) ou, na outra direção, quando a resposta o revela.
  useEffect(() => {
    if (!voice || !card) return;
    const showsKana = direction === 'jp-pt' ? phase === 'asking' && !revealed : revealed || phase === 'right' || phase === 'wrong';
    if (showsKana) playJapaneseText(card.word.kana);
  }, [voice, card, phase, direction, revealed]);

  /** Grava a primeira tentativa da palavra e devolve a carta para o fim da fila quando errou. */
  const record = useCallback((correct: boolean, typed: string, method?: 'self') => {
    if (!card || !queue) return;
    playSfx(correct ? 'correct' : 'wrong');
    if (!card.repeat) {
      stats.current[card.word.id] = nextStat(stats.current[card.word.id], correct, Date.now());
      outbox.current?.enqueue({ reviewId: crypto.randomUUID(), wordId: card.word.id, direction, value: typed, correct, at: Date.now(), roundId: roundId.current, ...(method ? { method } : {}) });
      if (correct) setFirstRight((count) => count + 1); else setMissed((list) => [...list, card.word]);
    }
    if (!correct) {
      const at = pos + 1 + reinsertOffset(queue.length - pos - 1);
      setQueue((current) => current && [...current.slice(0, at), { word: card.word, repeat: true, coin: Math.random(), dir: card.dir }, ...current.slice(at)]);
    }
  }, [card, queue, pos, direction]);

  const advance = useCallback(() => {
    if (!queue) return;
    lastWordId.current = queue[pos]?.word.id;
    if (pos + 1 >= queue.length) { setPhase('summary'); return; }
    setPos((index) => index + 1); setPhase('asking'); setRevealed(false); setValue(''); setGiven('');
  }, [queue, pos]);

  /** Escrita: confere o que foi digitado (o servidor confere de novo). */
  const submit = useCallback(() => {
    if (!card || phase !== 'asking' || value.trim() === '') return;
    // Português → romaji: o que se digita vira hiragana ao vivo; vale se o hiragana final for o da palavra (ou o romaji bater).
    const typed = direction === 'pt-ro' ? finalizeKana(value).trim() : value.trim();
    const correct = direction === 'pt-ro' ? typed === card.word.kana || isFlashAnswerCorrect(card.word, direction, value) : isFlashAnswerCorrect(card.word, direction, value);
    setGiven(typed); setPhase(correct ? 'right' : 'wrong'); setRevealed(true);
    record(correct, typed);
  }, [card, phase, value, direction, record]);

  /** "Pular" na escrita: conta como não sei e mostra a resposta. */
  const skip = useCallback(() => {
    if (!card || phase !== 'asking') return;
    setGiven(''); setPhase('wrong'); setRevealed(true);
    record(false, '');
  }, [card, phase, record]);

  /** Confiança: espaço alterna entre a pergunta e a resposta, quantas vezes quiser. */
  const reveal = useCallback(() => { if (card && phase === 'asking') setRevealed((open) => !open); }, [card, phase]);

  /**
   * Confiança: → acertei, ← não sei/errei. Com a carta oculta, ← mostra a resposta e espera a próxima tecla;
   * com a resposta à mostra (depois de um erro), qualquer nota só segue.
   */
  const grade = useCallback((correct: boolean) => {
    if (!card) return;
    if (phase === 'wrong') { advance(); return; }
    if (phase !== 'asking') return;
    if (correct) { setPhase('right'); setRevealed(true); record(true, '', 'self'); return; }
    record(false, '', 'self');
    if (revealed) advance(); else { setPhase('wrong'); setRevealed(true); }
  }, [card, phase, revealed, record, advance]);

  const speak = useCallback(() => { if (card) playJapaneseText(card.word.kana); }, [card]);

  useEffect(() => {
    if (phase !== 'right') return;
    const timer = setTimeout(advance, writing ? AUTO_ADVANCE_MS : SELF_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [phase, advance, writing]);

  return {
    words, total, cards, firstTries, firstRight, missed, queue, pos, card, direction, phase, revealed, value, given,
    mode, voice, loop, writing, selectedModules, modules, sync,
    setValue, changeMode, changeModules, toggleLoop, toggleVoice, toggleWriting, setWritingTemp,
    startRound, advance, submit, skip, reveal, grade, speak, flush: () => void outbox.current?.flush(),
  };
}
export type FlashRound = ReturnType<typeof useFlashRound>;

/**
 * Teclado da rodada. Escrita: Enter continua depois de um erro e começa a próxima rodada no resumo.
 * Confiança (como no app nativo, a mão não sai das setas): ↑ revela/esconde, → acertei, ← não sei, Enter segue. Tocar na palavra fala.
 * Ignora as teclas enquanto se digita num campo ou com Ctrl/Alt/Cmd.
 */
export function useFlashKeys(round: FlashRound, enabled = true) {
  const ref = useRef(round);
  useEffect(() => { ref.current = round; });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const r = ref.current;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === 'Enter' && (r.phase === 'summary' || r.phase === 'wrong')) { event.preventDefault(); if (r.phase === 'summary') r.startRound(); else r.advance(); return; }
      if (typing || r.writing && r.phase !== 'wrong') return;
      if (target?.closest('[role="listbox"],[role="dialog"],[role="group"]')) return;
      const action = event.key === 'ArrowUp' ? 'reveal' : event.key === 'ArrowRight' ? 'right' : event.key === 'ArrowLeft' ? 'left' : null;
      if (!action) return;
      event.preventDefault();
      runFlashAction(r, action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

export type FlashAction = 'reveal' | 'right' | 'left' | 'speak';
export function runFlashAction(r: FlashRound, action: FlashAction) {
  if (r.phase === 'summary') { if (action === 'right') r.startRound(); return; }
  if (action === 'speak') r.speak();
  else if (action === 'reveal') { if (!r.writing) r.reveal(); }
  else if (r.writing) { if (r.phase === 'wrong') r.advance(); }
  else r.grade(action === 'right');
}
