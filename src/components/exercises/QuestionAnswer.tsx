'use client';

import React, { useRef, useState } from 'react';
import { CornerDownLeft, Delete, Eraser } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';

interface QuestionAnswerProps {
  question: ClientQuestion;
  onAnswer: (value: string) => void;
  disabled?: boolean;
  /** Resposta já enviada, para colorir (a cor de acerto/erro só existe quando o servidor já respondeu). */
  highlight?: { value: string; isCorrect?: boolean } | null;
}

/** Área de resposta de uma pergunta: clicar numa opção, escrever ou montar com peças. */
export function QuestionAnswer({ question, onAnswer, disabled, highlight }: QuestionAnswerProps) {
  if (question.format === 'typed') {
    return <TypedAnswer question={question} onAnswer={onAnswer} disabled={disabled} />;
  }
  if (question.format === 'tiles') {
    return <TilesAnswer question={question} onAnswer={onAnswer} disabled={disabled} />;
  }

  // Detecta se as alternativas são palavras/frases (ex: significados em português ou palavras em romaji)
  const isWordGrid = question.options.some((opt) => opt.length > 3 || opt.includes(' ') || opt.includes('/'));
  const hasVeryLongText = question.options.some((opt) => opt.length > 12);

  // Layout adaptável: se forem palavras, usa grade de 2 colunas com espaço confortável para o texto
  const gridClass = isWordGrid
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
    : question.options.length === 4
      ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
      : 'grid grid-cols-2 sm:grid-cols-5 gap-2.5';

  // Tipografia adaptável: textos longos não estouram o card
  const textClass = isWordGrid
    ? hasVeryLongText
      ? 'text-sm sm:text-base px-4 py-3 min-h-[58px] leading-snug break-words'
      : 'text-base sm:text-lg px-4 py-3.5 min-h-[60px] leading-snug break-words'
    : 'text-xl py-4 px-3 min-h-[56px]';

  return (
    <div className={gridClass}>
      {question.options.map((option, idx) => {
        const isSelected = highlight?.value === option;
        let style = 'bg-[#151619] hover:bg-[#1D1F23] border-[#292B30] hover:border-[#B83C45]/50 text-[#E8E8E8]';
        if (isSelected) {
          style =
            highlight?.isCorrect === undefined
              ? 'bg-[#B83C45] text-white border-[#B83C45] scale-95'
              : highlight.isCorrect
                ? 'bg-[#6F9B80] border-[#6F9B80] text-[#101114]'
                : 'bg-[#B83C45] border-[#B83C45] text-[#E8E8E8]';
        }
        return (
          <button
            key={`${option}_${idx}`}
            onClick={() => onAnswer(option)}
            disabled={disabled}
            className={`rounded-2xl border font-medium transition-all flex items-center justify-center text-center ${textClass} ${style} cursor-pointer`}
          >
            <span className="w-full text-center select-none">{option}</span>
          </button>
        );
      })}
    </div>
  );
}

function TypedAnswer({ question, onAnswer, disabled }: Omit<QuestionAnswerProps, 'highlight'>) {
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
      className="flex gap-2.5"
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
        placeholder="Digite sua resposta"
        aria-label="Sua resposta"
        className="flex-1 min-w-0 h-14 px-4 rounded-2xl bg-[#101114] border border-[#292B30] focus:border-[#B83C45]/70 outline-none text-xl text-[#E8E8E8] placeholder:text-[#4f525a]"
      />
      <button
        type="submit"
        disabled={disabled || value.trim() === ''}
        className="h-14 px-5 rounded-2xl bg-gradient-to-b from-[#e0484d] to-[#c23439] text-white font-semibold inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <CornerDownLeft className="w-4 h-4" />
        Responder
      </button>
    </form>
  );
}

function TilesAnswer({ question, onAnswer, disabled }: Omit<QuestionAnswerProps, 'highlight'>) {
  const [picked, setPicked] = useState<number[]>([]);
  const sent = useRef(false);

  const built = picked.map((i) => question.options[i]).join('');

  function submit() {
    if (disabled || sent.current || picked.length === 0) return;
    sent.current = true;
    onAnswer(built);
  }

  return (
    <div>
      <div
        className="min-h-[64px] mb-3 rounded-2xl border border-dashed border-[#292B30] bg-[#101114] px-4 py-2 flex items-center justify-center gap-2 text-4xl font-serif-jp text-[#E8E8E8]"
        aria-live="polite"
        aria-label="Palavra montada"
      >
        {picked.length === 0 ? <span className="text-sm text-[#4f525a] font-sans">Toque nas peças abaixo</span> : built}
      </div>

      <div className="flex flex-wrap justify-center gap-2.5 mb-3">
        {question.options.map((tile, i) => {
          const used = picked.includes(i);
          return (
            <button
              key={`${tile}_${i}`}
              type="button"
              disabled={disabled || used}
              onClick={() => setPicked((p) => [...p, i])}
              className={`w-16 h-16 rounded-2xl border text-3xl font-serif-jp transition-all ${
                used
                  ? 'opacity-25 border-[#292B30] bg-[#151619]'
                  : 'bg-[#151619] hover:bg-[#1D1F23] border-[#292B30] hover:border-[#B83C45]/50 text-[#E8E8E8]'
              }`}
            >
              {tile}
            </button>
          );
        })}
      </div>

      <div className="flex justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setPicked((p) => p.slice(0, -1))}
          disabled={disabled || picked.length === 0}
          aria-label="Apagar a última peça"
          className="h-12 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#d0cbc9] inline-flex items-center gap-2 disabled:opacity-35"
        >
          <Delete className="w-4 h-4" />
          Apagar
        </button>
        <button
          type="button"
          onClick={() => setPicked([])}
          disabled={disabled || picked.length === 0}
          aria-label="Limpar tudo"
          className="h-12 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#d0cbc9] inline-flex items-center gap-2 disabled:opacity-35"
        >
          <Eraser className="w-4 h-4" />
          Limpar
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={disabled || picked.length === 0}
          className="h-12 px-6 rounded-xl bg-gradient-to-b from-[#e0484d] to-[#c23439] text-white font-semibold disabled:opacity-40"
        >
          Confirmar
        </button>
      </div>
    </div>
  );
}
