'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { playJapaneseSequence, playJapaneseText, preloadJapaneseSequence, preloadJapaneseText } from '@/lib/audio/speech';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer, type QuestionAnswerProps } from './QuestionAnswer';
import { QuestionPrompt } from './QuestionPrompt';
import { DirectionChip } from './DirectionChip';
import { QuestionInstruction } from './QuestionInstruction';
import { isAudioQuestion, isWordSearchKind, soundRevealsAnswer } from '@/lib/exercises/difficulty';

type Props = Pick<QuestionAnswerProps, 'onAnswer' | 'onIncorrectAttempt' | 'disabled' | 'highlight' | 'serverOnly' | 'onSkipReveal'> & {
  question: ClientQuestion;
  /** Título da atividade, só para leitores de tela (a linha visual de título foi retirada de propósito). */
  srTitle?: string;
  /** Faz o enunciado tremer depois de uma resposta incorreta. */
  invalid?: boolean;
  /** Conteúdo entre o enunciado e as respostas (ex.: mensagem de acerto no tutorial). */
  between?: ReactNode;
  /** Encolhe a área de resposta para a página nunca rolar. Só desligue em telas que já têm outro ajuste. */
  fitViewport?: boolean;
  /**
   * Tela de estudo, onde nada está valendo (tempo, RP, revisão ou duelo): mantém o "Ouvir som" mesmo quando o som é a
   * própria resposta. Fora dela esse botão some nessas questões (ver `soundRevealsAnswer`).
   */
  studyAid?: boolean;
};

/**
 * PADRÃO de toda tela de pergunta (exercícios, desafio final, Modo Tempo, revisão, tutoriais), sem cartão em volta:
 *  1. instrução pequena, com a ação em destaque vermelho;
 *  2. o conteúdo japonês em tamanho grande, com o selo ⇄ de conversão logo abaixo (no som, o botão de áudio);
 *  3. as respostas logo em seguida (a página nunca rola).
 * Digitação, a partir de tablet (md), põe o caractere à esquerda e a resposta à direita; no celular tudo empilha.
 * A coluna do celular precisa de largura fixa (minmax(0,1fr)): sem ela, a ViewportFit (que nasce com 880px) estica a
 * coluna e vai encolhendo 4px por quadro, e o caractere desliza da direita até o centro.
 * Toda atividade nova que mostre perguntas deve usar este componente, nunca montar o layout por conta própria.
 */
export function QuestionStage({ question, srTitle, invalid = false, between, fitViewport = true, studyAid = false, onAnswer, onIncorrectAttempt, disabled, highlight, serverOnly, onSkipReveal }: Props) {
  const [playing, setPlaying] = useState(false);
  // Sem voz japonesa no navegador, o áudio do servidor desta questão já fica baixado antes do toque.
  // Sequência sorteada de kana: pré-carrega e toca kana por kana (cada um tem o próprio MP3 no acervo).
  const parts = question.audioParts;
  const partsKey = parts?.join(' ');
  useEffect(() => {
    if (partsKey) preloadJapaneseSequence(partsKey.split(' '));
    else if (question.audioPrompt) preloadJapaneseText(question.audioPrompt);
  }, [partsKey, question.audioPrompt]);
  const play = (text: string) => {
    setPlaying(true);
    if (parts?.length && text === question.audioPrompt) playJapaneseSequence(parts); else playJapaneseText(text);
    setTimeout(() => setPlaying(false), 900);
  };
  const search = isWordSearchKind(question.kind) && !!question.wordSearch;
  // Fios e caça-palavras: o próprio tabuleiro é o foco; o selo ⇄ fica logo sob a instrução (o caça-palavras não tem selo).
  const board = question.format === 'connections' || search;
  const lateral = question.format === 'typed' && !isAudioQuestion(question.kind);
  const answer = <QuestionAnswer key={question.id} question={question} fitViewport={fitViewport} onAnswer={onAnswer} onIncorrectAttempt={onIncorrectAttempt}
    disabled={disabled} highlight={highlight} serverOnly={serverOnly} onSkipReveal={onSkipReveal} />;
  const supportSound = studyAid || !soundRevealsAnswer(question.kind);
  const head = <div className="connection-context flex flex-col items-center justify-center text-center">
    {srTitle && <span className="sr-only">{srTitle}</span>}
    <QuestionInstruction question={question} />
  </div>;
  if (board) return <div className="question-stage w-full" data-invalid={invalid || undefined} data-testid="question-card">
    {head}
    {!search && <div className="flex justify-center mt-3 mb-5"><DirectionChip kind={question.kind} inline /></div>}
    {search && <div className="mb-5" />}
    {between}
    <div className="w-full">{answer}</div>
  </div>;
  if (lateral) return <div className="question-stage w-full max-w-[860px] mx-auto grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,200px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:gap-x-10 lg:gap-x-14 gap-y-5 items-center" data-invalid={invalid || undefined} data-testid="question-card">
    {srTitle && <span className="sr-only">{srTitle}</span>}
    <div className="md:row-span-2"><QuestionPrompt question={question} isPlayingAudio={playing} onPlay={play} large supportSound={supportSound} /></div>
    <div className="md:self-end"><QuestionInstruction question={question} /></div>
    <div className="md:self-start w-full">{between}{answer}</div>
  </div>;
  return <div className="question-stage w-full" data-invalid={invalid || undefined} data-testid="question-card">
    {head}
    <QuestionPrompt question={question} isPlayingAudio={playing} onPlay={play} supportSound={supportSound} />
    {between}
    <div className="w-full mt-6">{answer}</div>
  </div>;
}
