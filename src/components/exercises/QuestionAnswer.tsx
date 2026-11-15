'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Check, CornerDownLeft, Delete, Eraser, X } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { ViewportFit } from './ViewportFit';
import { ConnectionsAnswer } from './ConnectionsAnswer';
import { WiresAnswer } from './WiresAnswer';
import { WordSearchAnswer } from './WordSearchAnswer';
import { usePointerTap } from './use-pointer-tap';
import { useChoiceShortcut } from './use-choice-shortcut';
import { isWiresKind, isWordSearchKind } from '@/lib/exercises/difficulty';
import { hashAnswer, openSealedAnswer } from '@/lib/exercises/answers';
import { KanaKeyboard } from '@/components/kana-keyboard/KanaKeyboard';
import { fitsKanaKeyboard, keyboardFeatures, keyboardKana } from '@/components/kana-keyboard/learned';
import { getKanaKeyboardEnabled, subscribeKanaKeyboard } from '@/lib/exercises/kana-keyboard-settings';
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
  /** Digitação errada com o gabarito na tela: Enter chama isto para seguir sem esperar o tempo de leitura. */
  onSkipReveal?: () => void;
}

/** Tempo mínimo com o gabarito na tela antes de o Enter valer (o Enter que enviou a resposta não pode pular a leitura). */
export const SKIP_REVEAL_GUARD_MS = 250;

/** Área de resposta de uma pergunta: clicar numa opção, escrever ou montar como teclado virtual. */
function AnswerBody({ question, onAnswer, onIncorrectAttempt, disabled, highlight, fitViewport, serverOnly, onSkipReveal }: QuestionAnswerProps) {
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
    return <TypedAnswer question={question} onAnswer={onAnswer} disabled={disabled} highlight={highlight} onSkipReveal={onSkipReveal} />;
  }
  if (question.format === 'tiles') {
    return <TilesAnswer question={question} onAnswer={onAnswer} disabled={disabled} highlight={highlight} />;
  }
  return <ChoiceAnswer question={question} onAnswer={onAnswer} disabled={disabled} highlight={highlight} />;
}

/** Alternativas: clicar ou apertar o número da posição (1–9, 0 para a décima). */
function ChoiceAnswer({ question, onAnswer, disabled, highlight }: QuestionAnswerProps) {
  useChoiceShortcut(question.options, onAnswer, !disabled);

  // Detecta se as alternativas são palavras/frases (ex: significados em português ou palavras em romaji)
  // Palavras curtas só em kana (ex.: こうこう × ここ, nas regras de leitura) ficam em teclas grandes, como os caracteres.
  const kanaWords = question.options.every((opt) => /^[぀-ゟ]+$/.test(opt) && [...opt].length <= 6);
  const isWordGrid = !kanaWords && question.options.some((opt) => opt.length > 3 || opt.includes(' ') || opt.includes('/'));
  const isKana = question.options.some((opt) => /[぀-ゟ゠-ヿ]/.test(opt));
  const many = question.options.length > 5;
  // Combinações (きゃ) e romaji de 3 letras (kya) são mais largos que um caractere: ficam numa linha só, com fonte e colunas ajustadas.
  const longest = Math.max(...question.options.map((opt) => [...opt].length));
  const wide = !isWordGrid && longest >= (isKana ? 2 : 3) ? (isKana ? 'kana' : 'romaji') : undefined;

  // Palavras: uma ou duas colunas de botões largos, numerados. Caracteres: teclas quadradas em linha (5 colunas quando são muitos).
  const gridClass = isWordGrid ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : 'flex flex-wrap justify-center';
  // Teclas de caracteres: o número de colunas vem de variáveis CSS e a última fileira (incompleta) fica centralizada.
  const count = question.options.length;
  const cols = count <= 3 ? Math.max(1, count) : count === 4 ? 4 : wide === 'kana' ? 4 : 5;
  const colsSm = count <= 3 ? Math.max(1, count) : count === 4 ? 4 : 5;
  const gridStyle = isWordGrid ? undefined : ({ '--cols': cols, '--cols-sm': colsSm } as React.CSSProperties);
  const textClass = isWordGrid
    ? 'text-[17px] sm:text-[19px] px-5 min-h-[68px] leading-snug break-words text-left'
    : isKana
      ? `${wide ? 'text-[30px] sm:text-[36px]' : 'text-[34px] sm:text-[38px]'} font-bold font-sans-jp whitespace-nowrap ${many ? 'h-[76px] sm:h-[84px]' : 'h-[84px] sm:h-[96px]'}`
      : `${wide ? 'text-[20px] sm:text-[26px]' : 'text-[26px] sm:text-[30px]'} font-semibold font-mono whitespace-nowrap ${many ? 'h-[72px] sm:h-[84px]' : 'h-[84px] sm:h-[96px]'}`;

  // Depois de responder: o acerto fica verde; no erro, a escolha errada fica vermelha e a resposta certa aparece em verde
  // (só quando o cliente tem os hashes; em duelos a correção fica com o servidor).
  const answered = !!highlight && highlight.isCorrect !== undefined;
  const revealed = answered && highlight?.isCorrect === false && question.acceptedHashes
    ? question.options.find((option) => question.acceptedHashes!.includes(hashAnswer(option, question.format)))
    : undefined;

  return (
    <div className={`${gridClass} ${isWordGrid ? 'choice-grid-words' : 'choice-grid-chars'} w-full`} data-wide={wide} style={gridStyle}>
      {question.options.map((option, idx) => {
        const isSelected = highlight?.value === option;
        const isRevealed = !isSelected && revealed === option;
        let state: 'correct' | 'wrong' | 'reveal' | 'pending' | undefined;
        if (isSelected) state = highlight?.isCorrect === false ? 'wrong' : highlight?.isCorrect === true ? 'correct' : 'pending';
        else if (isRevealed) state = 'reveal';
        return (
          <button
            key={`${option}_${idx}`}
            onClick={() => onAnswer(option)}
            disabled={disabled}
            data-state={state}
            data-dim={answered && !state ? 'true' : undefined}
            className={`choice-option group rounded-2xl font-medium transition-colors flex items-center gap-4 ${isWordGrid ? '' : 'justify-center'} relative ${textClass} cursor-pointer active:scale-[0.98]`}
          >
            {isWordGrid && <span className="choice-index w-8 h-8 rounded-lg grid place-items-center text-[14px] font-bold tabular-nums shrink-0" aria-hidden>{idx + 1}</span>}
            {!isWordGrid && idx < 10 && <span className="choice-key" aria-hidden>{(idx + 1) % 10}</span>}
            <span className={`select-none ${isWordGrid ? 'flex-1 text-left' : 'w-full text-center'}`}>{option}</span>
            {state === 'correct' && <Check className="choice-badge" strokeWidth={3.4} aria-label="Resposta certa" />}
            {state === 'reveal' && <Check className="choice-badge" strokeWidth={3.4} aria-label="Esta era a resposta certa" />}
            {state === 'wrong' && <X className="choice-badge" strokeWidth={3.4} aria-label="Resposta errada" />}
          </button>
        );
      })}
    </div>
  );
}

function TypedAnswer({ question, onAnswer, disabled, highlight, onSkipReveal }: QuestionAnswerProps) {
  const [value, setValue] = useState('');
  const sent = useRef(false);
  const skip = useRef(onSkipReveal);
  useEffect(() => { skip.current = onSkipReveal; });

  function submit() {
    if (disabled || sent.current || value.trim() === '') return;
    sent.current = true;
    onAnswer(value.trim());
  }

  const state = highlight?.isCorrect === false ? 'wrong' : highlight?.isCorrect === true ? 'correct' : 'idle';
  // Erro com gabarito disponível: o que a pessoa escreveu fica riscado em vermelho e a resposta certa aparece em verde logo abaixo
  // (mesmo padrão das alternativas). Em duelos não há gabarito no cliente, então só a cor muda.
  const reveal = state === 'wrong' ? openSealedAnswer(question.revealSealed) : undefined;
  // Com o gabarito na tela, Enter segue para a próxima sem esperar o tempo de leitura.
  const skippable = !!reveal && !!onSkipReveal;
  useEffect(() => {
    if (!skippable) return;
    const shownAt = performance.now();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (performance.now() - shownAt < SKIP_REVEAL_GUARD_MS) return;
      event.preventDefault();
      skip.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skippable]);
  // No computador o botão fica dentro do campo (uma peça só); no celular o campo ocupa a linha e o botão vem abaixo.
  // Classes literais (o Tailwind só gera o que encontra escrito por inteiro).
  const form = {
    idle: 'sm:ring-white/[0.12] sm:bg-white/[0.05] sm:focus-within:ring-[#EF4444]/70',
    wrong: 'sm:ring-[#EF4444]/80 sm:bg-[#EF4444]/[0.16]',
    correct: 'sm:ring-[#4ADE80]/80 sm:bg-[#22C55E]/[0.14]',
  }[state];
  const field = {
    idle: 'max-sm:ring-white/[0.12] max-sm:bg-white/[0.05] max-sm:focus:ring-[#EF4444]/70',
    wrong: 'max-sm:ring-[#EF4444]/80 max-sm:bg-[#EF4444]/[0.16]',
    correct: 'max-sm:ring-[#4ADE80]/80 max-sm:bg-[#22C55E]/[0.14]',
  }[state];
  return (
    <div className="w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        data-state={reveal ? 'wrong' : undefined}
        className={`typed-form flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-0 w-full sm:h-[68px] sm:rounded-2xl sm:ring-1 sm:pr-2 transition-shadow ${form}`}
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
          aria-label="Sua resposta"
          className={`flex-none sm:flex-1 min-w-0 h-[64px] sm:h-full px-5 sm:px-6 rounded-2xl sm:rounded-none outline-none text-[22px] font-mono text-white placeholder:text-[#6B7280] max-sm:ring-1 sm:bg-transparent ${reveal ? 'typed-given' : ''} ${field}`}
        />
        {reveal ? (
          <span className="typed-mark hidden sm:grid" aria-hidden><X strokeWidth={3.4} /></span>
        ) : (
          <button
            type="submit"
            disabled={disabled || value.trim() === ''}
            title="Responder (Enter)"
            className="h-[56px] sm:h-10 w-full sm:w-12 px-6 sm:px-0 justify-center rounded-xl sm:rounded-lg bg-[#EF4444] hover:brightness-110 active:scale-95 text-white font-semibold inline-flex items-center gap-2 disabled:bg-white/[0.08] disabled:text-[#6B7280] disabled:cursor-not-allowed cursor-pointer transition-all shrink-0"
          >
            <CornerDownLeft className="w-4 h-4" />
            <span className="sm:sr-only">Responder</span>
          </button>
        )}
      </form>
      {reveal && (
        <div className="typed-reveal" role="status">
          <span className="typed-reveal-label">Resposta certa</span>
          <span className="typed-reveal-value">{reveal}</span>
          <Check className="typed-reveal-check" strokeWidth={3.4} aria-hidden />
          <span className="sr-only">. Você escreveu {highlight?.value ?? value}.</span>
        </div>
      )}
      {skippable && <p className="typed-skip-hint"><kbd>Enter</kbd> para continuar</p>}
    </div>
  );
}

/** Teclado Virtual: as teclas não desaparecem nem ficam opacas, apenas têm animação de toque */
function TilesAnswer({ question, onAnswer, disabled, highlight }: QuestionAnswerProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const sent = useRef(false);

  // Teclas únicas ordenadas/disponíveis como teclado virtual
  const uniqueKeys = Array.from(new Set(question.options));
  // Montar frases usa peças de palavra inteira (ex.: いきます): teclas mais largas, em três colunas no celular.
  const longTiles = uniqueKeys.some((tile) => [...tile].length > 2);
  const built = picked.join('');
  // Teclado de kana no lugar da grade de peças (que só cresce a cada módulo). Frases e questões sem a lista de kana liberados
  // seguem com a grade. O aluno pode voltar à grade em Perfil → Editar perfil.
  const keyboardOn = useSyncExternalStore(subscribeKanaKeyboard, getKanaKeyboardEnabled, () => true);
  const kanaKeyboard = keyboardOn && question.keyboard && fitsKanaKeyboard(question.keyboard) ? question.keyboard : null;
  const learned = useMemo(() => (kanaKeyboard ? keyboardKana(kanaKeyboard) : undefined), [kanaKeyboard]);
  const features = useMemo(() => (kanaKeyboard ? keyboardFeatures(kanaKeyboard) : { dakuten: false, small: false }), [kanaKeyboard]);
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

  // Toques rápidos no teclado nunca se perdem, mesmo com a tecla encolhendo ao apertar (ver use-pointer-tap.ts).
  const tap = usePointerTap((index) => handleAddChar(uniqueKeys[Number(index)]), !disabled);

  const state = highlight?.isCorrect === false ? 'wrong' : highlight?.isCorrect === true ? 'correct' : 'idle';
  const strip = state === 'wrong' ? 'ring-[#EF4444]/80 bg-[#EF4444]/[0.16]' : state === 'correct' ? 'ring-[#4ADE80]/80 bg-[#22C55E]/[0.14]' : 'ring-white/[0.1] bg-white/[0.04]';
  const action = 'h-12 px-5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] ring-1 ring-white/[0.1] text-[#D1D5DB] hover:text-white inline-flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition-all cursor-pointer';

  return (
    <div className="w-full flex flex-col items-center">
      {/* Faixa com a palavra montada */}
      <div
        className={`w-full min-h-[84px] rounded-2xl ring-1 px-4 py-3 flex flex-wrap items-center justify-center gap-2.5 text-[34px] sm:text-[38px] font-sans-jp font-bold text-white select-none transition-colors ${strip}`}
        aria-live="polite"
        aria-label="Palavra montada"
      >
        {picked.length === 0 ? (
          <span className="text-sm sm:text-base text-[#6B7280] font-sans font-normal">
            {kanaKeyboard ? 'Escreva com o teclado abaixo' : 'Toque nos caracteres do teclado abaixo'}
          </span>
        ) : (
          picked.map((ch, idx) => (
            <span
              key={`${ch}_${idx}`}
              className="min-w-[56px] h-[60px] px-2 grid place-items-center whitespace-nowrap rounded-xl bg-white/[0.08] animate-fade"
            >
              {ch}
            </span>
          ))
        )}
      </div>

      {kanaKeyboard ? (
        // Teclado de kana: as linhas se abrem em leque; o que ainda não foi aprendido aparece apagado.
        <div className="mt-5 w-full">
          <KanaKeyboard value={built} onChange={(next) => !disabled && !sent.current && setPicked([...next])} learned={learned} dakuten={features.dakuten} small={features.small} maxLength={20} disabled={disabled} />
        </div>
      ) : (
      /* Teclado virtual: as teclas não somem nem dão dica, só reagem ao toque */
      <div className={`mt-5 w-full grid ${longTiles ? 'grid-cols-3' : 'grid-cols-5'} sm:flex sm:flex-wrap sm:justify-center gap-3`} {...tap.containerProps}>
        {uniqueKeys.map((tile, i) => (
          <button
            key={`${tile}_${i}`}
            type="button"
            disabled={disabled}
            data-tap={String(i)}
            onClick={() => tap.click(String(i))}
            className={`h-[68px] ${longTiles ? 'sm:min-w-[84px] sm:px-5' : 'sm:w-[84px]'} rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] ring-1 ring-white/[0.08] hover:ring-white/[0.2] active:scale-90 active:bg-[#EF4444]/25 text-white ${longTiles ? 'text-[19px] sm:text-[24px]' : [...tile].length > 1 ? 'text-[22px] sm:text-[28px]' : 'text-[30px] sm:text-[32px]'} font-bold font-sans-jp flex items-center justify-center whitespace-nowrap transition-all cursor-pointer select-none`}
          >
            {tile}
          </button>
        ))}
      </div>
      )}

      {/* Ações: Apagar e Limpar à esquerda, Confirmar à direita (no celular, Confirmar ocupa a linha de cima) */}
      <div className="question-tile-actions mt-6 w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex gap-2.5 [&>button]:flex-1 sm:[&>button]:flex-none">
          {!kanaKeyboard && (
            <button type="button" onClick={handleBackspace} disabled={disabled || picked.length === 0} aria-label="Apagar a última peça" className={action}>
              <Delete className="w-4 h-4" />
              Apagar
            </button>
          )}
          <button type="button" onClick={handleClear} disabled={disabled || picked.length === 0} aria-label="Limpar tudo" className={action}>
            <Eraser className="w-4 h-4" />
            Limpar
          </button>
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={disabled || picked.length === 0}
          className="h-[54px] sm:h-12 px-7 rounded-xl bg-[#EF4444] hover:brightness-110 active:scale-95 text-white font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-all"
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
  // Digitação cabe na altura do conteúdo (sem sobra), para o caractere e o campo ficarem lado a lado.
  return <ViewportFit enabled fill={false}>{body}</ViewportFit>;
}
