'use client';

import React, { useRef, useState } from 'react';
import { Check, CornerDownLeft, Delete, Eraser, X } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { ViewportFit } from './ViewportFit';
import { ConnectionsAnswer } from './ConnectionsAnswer';
import { WiresAnswer } from './WiresAnswer';
import { WordSearchAnswer } from './WordSearchAnswer';
import { isWiresKind, isWordSearchKind } from '@/lib/exercises/difficulty';
import { hashAnswer } from '@/lib/exercises/answers';
import './ChoiceFeedback.css';

export interface QuestionAnswerProps {
  question: ClientQuestion;
  onAnswer: (value: string) => void;
  /** Reports the first failed board while the student repairs its connections. */
  onIncorrectAttempt?: (value: string) => void;
  disabled?: boolean;
  fitViewport?: boolean;
  /** Competitive mode submits once and leaves correction exclusively to the server. */
  serverOnly?: boolean;
  /** Resposta selecionada/enviada para feedback visual imediato (verde para acerto, vermelho para erro). */
  highlight?: { value: string; isCorrect?: boolean } | null;
}

/** Área de resposta de uma pergunta: clicar numa opção, escrever ou montar como teclado virtual. */
function AnswerBody({ question, onAnswer, onIncorrectAttempt, disabled, highlight, fitViewport, serverOnly }: QuestionAnswerProps) {
  if (isWordSearchKind(question.kind) && question.wordSearch) {
    return <WordSearchAnswer key={question.id} question={question} onAnswer={onAnswer} disabled={disabled} fitViewport={fitViewport} serverOnly={serverOnly} />;
  }
  if (question.format === 'connections' && question.connections && isWiresKind(question.kind)) {
    return <WiresAnswer key={question.id} question={question} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt} disabled={disabled} fitViewport={fitViewport} serverOnly={serverOnly} />;
  }
  if (question.format === 'connections' && question.connections) {
    return <ConnectionsAnswer key={question.id} question={question} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt} disabled={disabled} fitViewport={fitViewport} serverOnly={serverOnly} />;
  }
  if (question.format === 'typed') {
    return <TypedAnswer question={question} onAnswer={onAnswer} disabled={disabled} highlight={highlight} />;
  }
  if (question.format === 'tiles') {
    return <TilesAnswer question={question} onAnswer={onAnswer} disabled={disabled} highlight={highlight} />;
  }

  // Detecta se as alternativas são palavras/frases (ex: significados em português ou palavras em romaji)
  const isWordGrid = question.options.some((opt) => opt.length > 3 || opt.includes(' ') || opt.includes('/'));
  const hasVeryLongText = question.options.some((opt) => opt.length > 12);
  const isKana = question.options.some((opt) => /[\u3040-\u309F\u30A0-\u30FF]/.test(opt));

  // Layout adaptável: palavras usam 2 colunas; caracteres de módulo (ex: 5 vogais) usam 5 colunas em linha
  const gridClass = isWordGrid
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
    : question.options.length === 5
      ? 'grid grid-cols-5 gap-2 sm:gap-3'
      : question.options.length === 4
        ? 'grid grid-cols-4 gap-2.5 sm:gap-3'
        : 'grid grid-cols-2 sm:grid-cols-5 gap-2.5';

  // Tipografia adaptável: caracteres ficam enormes e palavras ficam proporcionais
  const textClass = isWordGrid
    ? hasVeryLongText
      ? 'text-sm sm:text-base px-4 py-3 min-h-[58px] leading-snug break-words'
      : 'text-base sm:text-lg px-4 py-3.5 min-h-[60px] leading-snug break-words'
    : isKana
      ? 'text-3xl sm:text-4xl font-bold font-sans-jp h-[68px] sm:h-[76px]'
      : 'text-2xl sm:text-3xl font-semibold font-mono h-[64px] sm:h-[72px]';

  // Depois de responder: o acerto "estoura" em verde; no erro, a escolha errada treme em vermelho e a resposta certa
  // aparece em verde ao lado dela (só quando o cliente tem os hashes; em duelos a correção fica com o servidor).
  const answered = !!highlight && highlight.isCorrect !== undefined;
  const revealed = answered && highlight?.isCorrect === false && question.acceptedHashes
    ? question.options.find((option) => question.acceptedHashes!.includes(hashAnswer(option, question.format)))
    : undefined;

  return (
    <div className={`${gridClass} ${isWordGrid ? "choice-grid-words" : "choice-grid-chars"}`}>
      {question.options.map((option, idx) => {
        const isSelected = highlight?.value === option;
        const isRevealed = !isSelected && revealed === option;
        let state: 'correct' | 'wrong' | 'reveal' | 'pending' | undefined;
        if (isSelected) state = highlight?.isCorrect === false ? 'wrong' : highlight?.isCorrect === true ? 'correct' : 'pending';
        else if (isRevealed) state = 'reveal';
        const base = 'bg-[rgba(18,18,24,0.32)] hover:bg-[rgba(255,255,255,0.08)] backdrop-blur-md border border-white/[0.09] hover:border-white/[0.22] text-white shadow-[0_8px_20px_rgba(0,0,0,0.35)]';
        const style = state === 'pending' ? 'bg-[#EF4444] text-white border-[#EF4444] scale-95 shadow-[0_0_18px_rgba(239,68,68,0.6)]' : state ? '' : base;
        return (
          <button
            key={`${option}_${idx}`}
            onClick={() => onAnswer(option)}
            disabled={disabled}
            data-state={state}
            data-dim={answered && !state ? 'true' : undefined}
            className={`choice-option rounded-[18px] font-medium transition-all flex items-center justify-center text-center relative ${textClass} ${style} cursor-pointer active:scale-90 active:border-[#EF4444]`}
          >
            <span className="w-full text-center select-none">{option}</span>
            {state === 'correct' && <Check className="choice-badge" strokeWidth={3.4} aria-label="Resposta certa" />}
            {state === 'reveal' && <Check className="choice-badge" strokeWidth={3.4} aria-label="Esta era a resposta certa" />}
            {state === 'wrong' && <X className="choice-badge" strokeWidth={3.4} aria-label="Resposta errada" />}
          </button>
        );
      })}
    </div>
  );
}

function TypedAnswer({ question, onAnswer, disabled, highlight }: QuestionAnswerProps) {
  const [value, setValue] = useState('');
  const sent = useRef(false);

  function submit() {
    if (disabled || sent.current || value.trim() === '') return;
    sent.current = true;
    onAnswer(value.trim());
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex gap-2.5 w-full"
    >
      <input
        key={question.id}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Digite sua resposta..."
        aria-label="Sua resposta"
        className={`flex-1 min-w-0 h-14 px-5 rounded-[16px] bg-[rgba(18,18,24,0.35)] backdrop-blur-md border outline-none text-xl font-mono text-white placeholder:text-[#6B7280] shadow-inner transition-all ${
          highlight?.isCorrect === false
            ? 'border-[#EF4444] bg-[#EF4444]/15 ring-2 ring-[#EF4444]/60'
            : highlight?.isCorrect === true
              ? 'border-[#4CAF50] bg-[#2E7D32]/20 ring-2 ring-[#4CAF50]/60'
              : 'border-white/[0.12] focus:border-[#EF4444]/80'
        }`}
      />
      <button
        type="submit"
        disabled={disabled || value.trim() === ''}
        className="h-14 px-6 rounded-[16px] bg-gradient-to-b from-[#EF4444] to-[#C23439] hover:brightness-110 active:scale-95 text-white font-semibold inline-flex items-center gap-2 shadow-[0_0_16px_rgba(239,68,68,0.4)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shrink-0"
      >
        <CornerDownLeft className="w-4 h-4" />
        Responder
      </button>
    </form>
  );
}

/** Teclado Virtual: as teclas não desaparecem nem ficam opacas, apenas têm animação de toque */
function TilesAnswer({ question, onAnswer, disabled, highlight }: QuestionAnswerProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const sent = useRef(false);

  // Teclas únicas ordenadas/disponíveis como teclado virtual
  const uniqueKeys = Array.from(new Set(question.options));
  const built = picked.join('');

  function handleAddChar(ch: string) {
    if (disabled || sent.current) return;
    setPicked((prev) => [...prev, ch]);
  }

  function handleBackspace() {
    if (disabled || sent.current || picked.length === 0) return;
    setPicked((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    if (disabled || sent.current || picked.length === 0) return;
    setPicked([]);
  }

  function submit() {
    if (disabled || sent.current || picked.length === 0) return;
    sent.current = true;
    onAnswer(built);
  }

  return (
    <div className="w-full flex flex-col items-center">
      {/* Área superior: Display da palavra digitada com feedback verde/vermelho sutil */}
      <div
        className={`w-full min-h-[68px] mb-4 rounded-[18px] border bg-[rgba(18,18,24,0.3)] backdrop-blur-md px-4 sm:px-5 py-2 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-3xl sm:text-4xl md:text-5xl font-sans-jp font-bold text-white tracking-widest shadow-inner select-none transition-all ${
          highlight?.isCorrect === false
            ? 'border-[#EF4444] bg-[#EF4444]/20 shadow-[0_0_20px_rgba(239,68,68,0.5)]'
            : highlight?.isCorrect === true
              ? 'border-[#4CAF50] bg-[#2E7D32]/20 shadow-[0_0_20px_rgba(76,175,80,0.5)]'
              : 'border-white/[0.1]'
        }`}
        aria-live="polite"
        aria-label="Palavra montada"
      >
        {picked.length === 0 ? (
          <span className="text-sm sm:text-base text-[#6B7280] font-sans font-normal">
            Toque nos caracteres do teclado abaixo
          </span>
        ) : (
          picked.map((ch, idx) => (
            <span
              key={`${ch}_${idx}`}
              className="inline-block px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/10 shadow-sm animate-fade"
            >
              {ch}
            </span>
          ))
        )}
      </div>

      {/* Teclado Virtual: Teclas completas do módulo sem sumir nem dar dica visual */}
      <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5 md:gap-3 mb-4">
        {uniqueKeys.map((tile, i) => (
          <button
            key={`${tile}_${i}`}
            type="button"
            disabled={disabled}
            onClick={() => handleAddChar(tile)}
            className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-[14px] sm:rounded-[16px] bg-[rgba(18,18,24,0.35)] hover:bg-[rgba(255,255,255,0.1)] active:scale-85 active:bg-[#EF4444]/25 active:border-[#EF4444] border border-white/[0.1] hover:border-white/[0.25] text-white text-2xl sm:text-3xl font-bold font-sans-jp flex items-center justify-center transition-transform duration-75 shadow-[0_6px_16px_rgba(0,0,0,0.35)] cursor-pointer select-none"
          >
            {tile}
          </button>
        ))}
      </div>

      {/* Ações: Apagar, Limpar e Confirmar */}
      <div className="question-tile-actions flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={handleBackspace}
          disabled={disabled || picked.length === 0}
          aria-label="Apagar a última peça"
          className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/[0.1] text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <Delete className="w-4 h-4" />
          Apagar
        </button>

        <button
          type="button"
          onClick={handleClear}
          disabled={disabled || picked.length === 0}
          aria-label="Limpar tudo"
          className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/[0.1] text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <Eraser className="w-4 h-4" />
          Limpar
        </button>

        <button
          type="button"
          onClick={submit}
          disabled={disabled || picked.length === 0}
          className="h-11 px-6 rounded-xl bg-gradient-to-b from-[#EF4444] to-[#C23439] hover:brightness-110 active:scale-95 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_14px_rgba(239,68,68,0.4)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-all"
        >
          <CornerDownLeft className="w-4 h-4" />
          Confirmar
        </button>
      </div>
    </div>
  );
}

/** Escolha, digitação e montagem encolhem para caber na tela (a página nunca rola); conexões já se ajustam sozinhas. */
export function QuestionAnswer(props: QuestionAnswerProps) {
  const body = <AnswerBody {...props} />;
  if (!props.fitViewport || (props.question.format === 'connections' && props.question.connections) || props.question.wordSearch) return body;
  return <ViewportFit enabled>{body}</ViewportFit>;
}
