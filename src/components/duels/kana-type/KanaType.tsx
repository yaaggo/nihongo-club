'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import Link from 'next/link';
import { ChevronDown, Globe2, History, Keyboard, List, LockKeyhole, Quote, RotateCcw, Timer } from 'lucide-react';
import { PageHeading } from '@/components/ui/PageHeading';
import {
  extendKanaTypeDeck, kanaTypeInput, KANA_TYPE_LOOKAHEAD, shuffleKanaTypeWords,
  type KanaTypeAmount, type KanaTypeDuration, type KanaTypeMode, type KanaTypeScript, type KanaTypeWord,
} from '@/lib/duels/kana-type';
import { createKanaTypeTrace, KANA_TYPE_AMOUNTS, KANA_TYPE_DURATIONS, KANA_TYPE_SCRIPTS,
  type KanaTypeConfig, type KanaTypeResult as Result } from '@/lib/duels/kana-type-result';
import { KanaTypeFan } from './KanaTypeFan';
import { KanaTypeHistory } from './KanaTypeHistory';
import { KanaTypeResult, type SaveStatus } from './KanaTypeResult';
import { KanaTypeWords } from './KanaTypeWords';
import './KanaType.css';
import './KanaTypeResult.css';

interface Attempt {
  words: KanaTypeWord[];
  text: string;
  startedAt: number | null;
  round: number;
}

interface FinishedAttempt { id: string; result: Result }

export function KanaType({ bank, initialDeck }: { bank: KanaTypeWord[]; initialDeck: KanaTypeWord[] }) {
  const [mode, setMode] = useState<KanaTypeMode>('time');
  const [expandedMode, setExpandedMode] = useState<KanaTypeMode>('time');
  const [duration, setDuration] = useState<KanaTypeDuration>(10);
  const [amount, setAmount] = useState<KanaTypeAmount>(10);
  const [script, setScript] = useState<KanaTypeScript>('romaji');
  const [languageOpen, setLanguageOpen] = useState(false);
  const [seconds, setSeconds] = useState(10);
  const [attempt, setAttempt] = useState<Attempt>({ words: initialDeck, text: '', startedAt: null, round: 0 });
  const [completed, setCompleted] = useState<FinishedAttempt | null>(null);
  const [save, setSave] = useState<SaveStatus>({ kind: 'saving' });
  const [historyOpen, setHistoryOpen] = useState(false);
  const latest = useRef(attempt);
  const trace = useRef<ReturnType<typeof createKanaTypeTrace> | null>(null);
  const saveId = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const languageButton = useRef<HTMLButtonElement>(null);
  const canType = bank.length > 0;
  const finished = completed !== null;
  const startedAt = attempt.startedAt;
  const deadline = mode === 'time' && startedAt !== null ? startedAt + duration * 1_000 : null;
  const parts = useMemo(() => attempt.text.split(' '), [attempt.text]);
  const activeIndex = parts.length - 1;
  const target = attempt.words[activeIndex]?.[script];
  const visibleWords = useMemo(() => attempt.words.slice(0, activeIndex + KANA_TYPE_LOOKAHEAD), [attempt.words, activeIndex]);
  const config = useMemo<KanaTypeConfig>(() => mode === 'time'
    ? { script, mode, goal: duration } : { script, mode, goal: amount }, [script, mode, duration, amount]);

  const storeAttempt = useCallback((next: Attempt) => {
    latest.current = next;
    setAttempt(next);
  }, []);

  const saveAttempt = useCallback(async (session: FinishedAttempt) => {
    setSave({ kind: 'saving' });
    try {
      const body = JSON.stringify(session);
      const response = await fetch('/api/duels/kana-type', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 20_000,
      });
      if (!response.ok) throw new Error();
      const receipt = await response.json() as { previousBest: number | null };
      if (saveId.current === session.id) setSave({ kind: 'saved', previousBest: receipt.previousBest });
    } catch {
      if (saveId.current === session.id) setSave({ kind: 'error' });
    }
  }, []);

  const finish = useCallback((now: number) => {
    const played = latest.current;
    const telemetry = trace.current;
    if (!telemetry || played.startedAt === null) return;
    trace.current = null;
    const result = telemetry.finish(played.text, played.words, config, now - played.startedAt);
    const session = { id: crypto.randomUUID(), result };
    saveId.current = session.id;
    setCompleted(session);
    void saveAttempt(session);
  }, [config, saveAttempt]);

  useEffect(() => {
    if (finished || historyOpen) {
      intro.current?.focus({ preventScroll: true });
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    } else if (canType && window.matchMedia?.('(pointer: fine)').matches) {
      input.current?.focus({ preventScroll: true });
    }
  }, [canType, finished, historyOpen]);

  useEffect(() => {
    if (deadline === null || finished) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((deadline - performance.now()) / 1_000)));
    const ticker = window.setInterval(update, 100);
    const completion = window.setTimeout(() => {
      update();
      if (latest.current.startedAt === startedAt) finish(deadline);
    }, Math.max(0, deadline - performance.now()));
    return () => { window.clearInterval(ticker); window.clearTimeout(completion); };
  }, [deadline, finish, finished, startedAt]);

  const onTimeClosed = useCallback(() => setExpandedMode((expanded) => expanded === 'time' ? 'words' : expanded), []);
  const onWordsClosed = useCallback(() => setExpandedMode((expanded) => expanded === 'words' ? 'time' : expanded), []);

  function restart(nextMode = mode, nextAmount = amount, nextDuration = duration) {
    const prior = latest.current;
    const firstPass = shuffleKanaTypeWords(bank, prior.words[0]);
    const goal = nextMode === 'time' ? KANA_TYPE_LOOKAHEAD : nextAmount === 'all' ? bank.length : nextAmount;
    const words = extendKanaTypeDeck(firstPass, bank, goal);
    trace.current = null;
    saveId.current = null;
    storeAttempt({ words: nextMode === 'time' ? words : words.slice(0, goal), text: '', startedAt: null, round: prior.round + 1 });
    setCompleted(null);
    setHistoryOpen(false);
    setSeconds(nextDuration);
    setLanguageOpen(false);
  }

  function replay(next: KanaTypeConfig) {
    setMode(next.mode);
    setScript(next.script);
    if (next.mode === 'time') setDuration(next.goal); else setAmount(next.goal);
    restart(next.mode, next.mode === 'words' ? next.goal : amount, next.mode === 'time' ? next.goal : duration);
  }

  function focusAfterClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail && window.matchMedia?.('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
  }

  function changeMode(next: KanaTypeMode, event: MouseEvent<HTMLButtonElement>) {
    if (mode !== next) {
      setMode(next);
      restart(next);
    }
    focusAfterClick(event);
  }

  function changeLanguage(next: KanaTypeScript, event: MouseEvent<HTMLButtonElement>) {
    if (script !== next) {
      setScript(next);
      restart();
    } else {
      setLanguageOpen(false);
    }
    languageButton.current?.focus();
    focusAfterClick(event);
  }

  function type(value: string) {
    if (finished || !canType) return;
    const current = latest.current;
    const text = value.toLowerCase().replace(/[^ -~]/g, '').trimStart().replace(/ {2,}/g, ' ');
    if (text === current.text) return;
    const now = performance.now();
    if (deadline !== null && now >= deadline) {
      setSeconds(0);
      finish(deadline);
      return;
    }
    const rawWords = text.split(' ');
    const index = rawWords.length - 1;
    let words = current.words;
    if (mode === 'time') {
      words = extendKanaTypeDeck(words, bank, index + KANA_TYPE_LOOKAHEAD);
    }
    const last = words.length - 1;
    const end = mode === 'words' && (index > last
      || (index === last && kanaTypeInput(rawWords[index], words[last], script, true) === words[last][script]));
    const started = current.startedAt ?? now;
    trace.current ??= createKanaTypeTrace();
    trace.current.update(text, words, script, now - started);
    storeAttempt({ ...current, words, text, startedAt: started });
    if (end) finish(now);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Tab' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (!event.repeat) restart();
    }
    if (event.key === 'Escape') input.current?.blur();
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat && attempt.text && !attempt.text.endsWith(' ')) type(`${attempt.text} `);
    }
    if (event.key === 'Home' || event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'End') {
      event.preventDefault();
    }
  }

  return (
    <main className="kanatype" data-view={historyOpen ? 'history' : finished ? 'result' : 'practice'}>
      <div className="kanatype-intro" ref={intro} tabIndex={-1}>
        <PageHeading icon={Keyboard} kicker="タイピング" title="KanaType"
          description={historyOpen ? 'Histórico de treinos' : finished ? 'Resultado da sessão' : 'Pratique a digitação com as palavras que você já aprendeu.'} />
        {historyOpen ? <button type="button" className="kanatype-action" onClick={() => setHistoryOpen(false)}>
          {finished ? 'Voltar ao resultado' : 'Voltar ao treino'}
        </button> : !finished && <button type="button" className="kanatype-action" disabled={startedAt !== null} onClick={() => setHistoryOpen(true)}>
          <History aria-hidden="true" />Histórico
        </button>}
      </div>
      {historyOpen ? <KanaTypeHistory current={config} replay={replay} />
        : completed ? <KanaTypeResult result={completed.result} save={save} retrySave={() => void saveAttempt(completed)}
          restart={() => restart()} openHistory={() => setHistoryOpen(true)} />
        : canType ? (
        <section className="kanatype-test" aria-label="Treino de digitação">
          <div className="kanatype-modes" role="group" aria-label="Modo de jogo">
            <div className="kanatype-mode-slot">
              <button type="button" className="kanatype-mode" aria-pressed={mode === 'time'} aria-controls="kanatype-durations"
                onClick={(event) => changeMode('time', event)}><Timer aria-hidden="true" />Tempo</button>
              <KanaTypeFan id="kanatype-durations" initial open={mode === 'time' && expandedMode === 'time'} onClosed={onTimeClosed}>
                {KANA_TYPE_DURATIONS.map((option) => (
                  <button type="button" key={option} aria-pressed={duration === option} aria-label={`${option} segundos`}
                    onClick={(event) => {
                      if (duration !== option) {
                        setDuration(option);
                        restart('time', amount, option);
                      }
                      focusAfterClick(event);
                    }}>{option}s</button>
                ))}
              </KanaTypeFan>
            </div>
            <div className="kanatype-mode-slot">
              <button type="button" className="kanatype-mode" aria-pressed={mode === 'words'} aria-controls="kanatype-amounts"
                onClick={(event) => changeMode('words', event)}><List aria-hidden="true" />Palavras</button>
              <KanaTypeFan id="kanatype-amounts" open={mode === 'words' && expandedMode === 'words'} onClosed={onWordsClosed}>
                {KANA_TYPE_AMOUNTS.map((option) => (
                  <button type="button" key={option} aria-pressed={amount === option}
                    aria-label={option === 'all' ? `Todas as ${bank.length} palavras` : `${option} palavras`}
                    onClick={(event) => {
                      if (amount !== option) {
                        setAmount(option);
                        restart('words', option);
                      }
                      focusAfterClick(event);
                    }}>{option === 'all' ? 'Todas' : option}</button>
                ))}
              </KanaTypeFan>
            </div>
            <button type="button" className="kanatype-mode" title="Frases em breve" disabled>
              <Quote aria-hidden="true" />Frases<LockKeyhole className="kanatype-lock" aria-hidden="true" />
            </button>
          </div>

          <div className="kanatype-board" data-script={script}>
            <div className="kanatype-board-head">
              <output className="kanatype-meter" aria-live="off" aria-label={mode === 'time' ? 'Tempo restante' : 'Progresso'} data-running={startedAt !== null || undefined}>
                {mode === 'time' ? `${seconds}s` : `${activeIndex} / ${attempt.words.length}`}
              </output>
              <div className="kanatype-language" onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setLanguageOpen(false);
              }} onKeyDown={(event) => {
                if (languageOpen && event.key === 'Escape') {
                  setLanguageOpen(false);
                  languageButton.current?.focus();
                }
              }}>
                <button ref={languageButton} type="button" className="kanatype-language-trigger" aria-expanded={languageOpen}
                  aria-controls="kanatype-languages" onClick={() => setLanguageOpen(!languageOpen)}>
                  <Globe2 aria-hidden="true" /><span>Japonês <span aria-hidden="true">·</span> <strong>{KANA_TYPE_SCRIPTS[script]}</strong></span>
                  <ChevronDown className="kanatype-language-chevron" aria-hidden="true" />
                </button>
                <KanaTypeFan id="kanatype-languages" open={languageOpen}>
                  <button type="button" aria-pressed={script === 'romaji'} onClick={(event) => changeLanguage('romaji', event)}>Romaji</button>
                  <button type="button" aria-pressed={script === 'hiragana'} onClick={(event) => changeLanguage('hiragana', event)}>Hiragana</button>
                  <button type="button" title="Katakana em breve" disabled><LockKeyhole aria-hidden="true" />Katakana</button>
                  <button type="button" title="Kanji em breve" disabled><LockKeyhole aria-hidden="true" />Kanji</button>
                </KanaTypeFan>
              </div>
            </div>
            <div className="kanatype-entry">
              <span id="kanatype-current" className="sr-only" lang={script === 'hiragana' ? 'ja' : undefined}>{target}</span>
              <KanaTypeWords key={attempt.round} script={script} words={visibleWords} parts={parts} />
              <input ref={input} className="kanatype-input" aria-label="Digite as palavras em romaji"
                aria-describedby="kanatype-current kanatype-instructions"
                aria-keyshortcuts="Tab Escape" type="text" inputMode="text" autoCapitalize="none" autoCorrect="off"
                autoComplete="off" spellCheck={false} value={attempt.text}
                onChange={(event) => type(event.target.value)} onKeyDown={handleKey}
                onFocus={() => setLanguageOpen(false)}
                onPaste={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()}
                onClick={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
              />
            </div>
          </div>
          <div className="kanatype-footer">
            <p id="kanatype-instructions">
              {script === 'hiragana' ? 'Digite em romaji para formar o hiragana.' : 'Comece a digitar para iniciar o treino.'}
              {' '}<span>Use espaço entre as palavras.</span>
            </p>
            <button type="button" className="kanatype-restart" onClick={(event) => { restart(); focusAfterClick(event); }}>
              <RotateCcw aria-hidden="true" />Reiniciar <kbd>Tab</kbd>
            </button>
          </div>
        </section>
      ) : (
        <section className="kanatype-empty">
          <p>Aprenda as primeiras palavras na jornada para começar o treino.</p>
          <Link href="/stage/hiragana">Voltar à jornada</Link>
        </section>
      )}
    </main>
  );
}
