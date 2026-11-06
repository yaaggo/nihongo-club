'use client';

import { useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer, type QuestionAnswerProps } from './QuestionAnswer';
import { QuestionPrompt } from './QuestionPrompt';
import { DirectionChip } from './DirectionChip';
import { QuestionInstruction } from './QuestionInstruction';
import { usesBoardLayout } from './question-meta';
import { isWordSearchKind } from '@/lib/exercises/difficulty';

type Props = Pick<QuestionAnswerProps, 'onAnswer' | 'onIncorrectAttempt' | 'disabled' | 'highlight' | 'serverOnly'> & {
  question: ClientQuestion;
  /** Título da atividade, só para leitores de tela (a linha visual de título foi retirada de propósito). */
  srTitle?: string;
  /** Destaca o cartão em vermelho depois de uma resposta incorreta. */
  invalid?: boolean;
  /** Conteúdo entre o cartão e as respostas (ex.: mensagem de acerto no tutorial). */
  between?: ReactNode;
  /** Encolhe a área de resposta para a página nunca rolar. Só desligue em telas que já têm outro ajuste. */
  fitViewport?: boolean;
};

/**
 * PADRÃO de toda tela de pergunta (exercícios, desafio final, Modo Tempo, revisão, tutoriais):
 *  1. instrução em destaque, com a ação em negrito vermelho;
 *  2. cartão com o enunciado, o selo ⇄ de conversão (esq.) e o ícone do tipo de tarefa (dir.);
 *  3. área de resposta que se ajusta à tela (a página nunca rola).
 * Toda atividade nova que mostre perguntas deve usar este componente, nunca montar o layout por conta própria.
 */
export function QuestionStage({ question, srTitle, invalid = false, between, fitViewport = true, onAnswer, onIncorrectAttempt, disabled, highlight, serverOnly }: Props) {
  const [playing, setPlaying] = useState(false);
  const play = (text: string) => { setPlaying(true); playJapaneseText(text); setTimeout(() => setPlaying(false), 900); };
  const standard = !usesBoardLayout(question);
  // Fios: o próprio tabuleiro ocupa o cartão, no mesmo padrão (instrução, selo ⇄ e ícone).
  const search = isWordSearchKind(question.kind) && !!question.wordSearch;
  const wires = (question.format === 'connections' && standard) || search;
  return <>
    <div className="connection-context flex flex-col items-center justify-center text-center mb-3">
      {srTitle && <span className="sr-only">{srTitle}</span>}
      {standard && <QuestionInstruction question={question} />}
    </div>
    {standard && <div className={`w-full rounded-[24px] bg-[rgba(18,18,24,0.22)] backdrop-blur-[24px] saturate-[140%] border ${invalid
      ? 'border-[#EF4444]/70 shadow-[0_0_35px_rgba(239,68,68,0.35)] ring-1 ring-[#EF4444]/50' : 'border-white/[0.09]'
    } shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.14)] p-6 sm:p-8 question-card text-center relative overflow-hidden mb-5 transition-all duration-200`} data-testid="question-card">
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden>
        <svg className="absolute bottom-4 right-5 w-6 h-6 text-[#EF4444] opacity-20 rotate-45 transform" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
        </svg>
        <svg className="absolute bottom-4 left-5 w-6 h-6 text-[#EF4444] opacity-20 rotate-135 transform" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.5 C15.5 6.5, 20.5 11.5, 19.5 16.5 C18.5 20.5, 15 21.5, 12 19.5 C9 21.5, 5.5 20.5, 4.5 16.5 C3.5 11.5, 8.5 6.5, 12 2.5 Z" />
        </svg>
      </div>
      {wires ? <>
        <DirectionChip kind={question.kind} />
        {search && <div className="search-chip absolute top-3 left-3 z-20 inline-flex items-center select-none" role="img" aria-label="Caça-palavras">
          <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-[13px] font-bold bg-[#EF4444]/15 border-[#EF4444]/50 text-[#ff9a9d]"><Search className="w-4 h-4" strokeWidth={2.4} aria-hidden />Caça-palavras</span>
        </div>}
        <div className={'relative z-10 ' + 'pt-9'}>
          <QuestionAnswer key={question.id} question={question} fitViewport={fitViewport} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt}
            disabled={disabled} highlight={highlight} serverOnly={serverOnly} />
        </div>
      </> : <QuestionPrompt question={question} isPlayingAudio={playing} onPlay={play} />}
    </div>}
    {between}
    {!wires && <div className="w-full">
      <QuestionAnswer key={question.id} question={question} fitViewport={fitViewport} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt}
        disabled={disabled} highlight={highlight} serverOnly={serverOnly} />
    </div>}
  </>;
}
