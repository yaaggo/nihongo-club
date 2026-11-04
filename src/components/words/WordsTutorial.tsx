'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { DifficultyBadge } from '@/components/exercises/DifficultyBadge';
import { isAudioQuestion } from '@/lib/exercises/difficulty';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { ActivityHeader } from '@/components/ui/ActivityHeader';
import { ActivityCelebration } from '@/components/completion/ActivityCelebration';
import type { ActivityCompletion } from '@/lib/journey/completion';
import { ArrowLeft, ArrowRight, Check, RotateCcw, Volume2 } from 'lucide-react';
import type { Character, Word } from '@/types';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer } from '@/components/exercises/QuestionAnswer';
import { breakdownWord, type GuidedItem } from '@/lib/words/tutorial';
import { playJapaneseText } from '@/lib/audio/speech';

interface WordsTutorialProps {
  moduleId?: string;
  words: Word[];
  characters: Character[];
  items: GuidedItem[];
  exerciseHref: string;
  journeyHref: string;
  completionProof?: string;
}

type Stage = 'present' | 'practice' | 'done';

export function WordsTutorial({ moduleId, words, characters, items, exerciseHref, journeyHref, completionProof }: WordsTutorialProps) {
  const [stage, setStage] = useState<Stage>('present');
  const [wordIndex, setWordIndex] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [feedback, setFeedback] = useState<'right' | 'wrong' | null>(null);
  const advancing = useRef(false);
  const completedAnswers = useRef<string[]>([]);
  const [completion, setCompletion] = useState<'pending' | 'saved' | 'error'>('pending');
  const [completionRetry, setCompletionRetry] = useState(0);
  const [completionReceipt, setCompletionReceipt] = useState<ActivityCompletion | null>(null);

  const total = items.length;

  useEffect(() => {
    if (stage !== 'done' || !moduleId) return;
    const controller = new AbortController();
    fetch(`/api/modules/${moduleId}/steps/words/complete`, { method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completionProof, answers: completedAnswers.current }) })
      .then(async (res) => { if (!res.ok) throw new Error('Não foi possível salvar o progresso.'); const data = await res.json?.(); setCompletionReceipt(data?.completion ?? null); setCompletion('saved'); })
      .catch(() => { if (!controller.signal.aborted) setCompletion('error'); });
    return () => controller.abort();
  }, [stage, moduleId, completionRetry, completionProof]);

  function restart() {
    completedAnswers.current = [];
    setStage('present');
    setCompletion('pending');
    setWordIndex(0);
    setItemIndex(0);
    setAttempt(0);
    setFeedback(null);
  }

  function handleAnswer(item: GuidedItem, value: string) {
    if (advancing.current) return;
    if (isAnswerCorrect(item.question?.format ?? (item.kind === 'build' ? 'tiles' : 'choice'), value, item.accepted ?? [item.answer])) {
      completedAnswers.current[itemIndex] = value;
      advancing.current = true;
      setFeedback('right');
      setTimeout(() => {
        advancing.current = false;
        setFeedback(null);
        setAttempt(0);
        if (itemIndex + 1 >= total) setStage('done');
        else setItemIndex((i) => i + 1);
      }, 700);
    } else {
      setFeedback('wrong');
      setAttempt((a) => a + 1); // reinicia a área de resposta para tentar de novo
    }
  }

  if (stage === 'done' && (!moduleId || completion === 'saved')) {
    return <ActivityCelebration completion={completionReceipt} title="Palavras aprendidas!" activityTitle="Prática de palavras"
      character={characters.find((character) => character.module_id === moduleId)?.japanese_character}
      journeyHref={journeyHref} continueHref={exerciseHref} continueLabel="Palavras contra o tempo"/>;
  }

  return (
    <div className="w-full max-w-[560px] mx-auto px-4 py-4">
      <ActivityHeader backHref={journeyHref} max={stage === 'present' ? words.length : stage === 'practice' ? items.length : 1} value={stage === 'present' ? wordIndex + 1 : stage === 'practice' ? itemIndex + 1 : 1} progressLabel={stage === 'present' ? 'Palavras apresentadas' : stage === 'practice' ? 'Questões de prática' : 'Estudo concluído'} counter={stage === 'present' ? `${wordIndex + 1} / ${words.length} palavras` : stage === 'practice' ? `${itemIndex + 1} / ${items.length} questões` : 'Concluído'}/>
      <p className="text-center text-[11px] tracking-[.2em] text-[#e5484d] mb-4">{stage === 'present' ? '一 · CONHEÇA' : stage === 'practice' ? '二 · PRATIQUE COM AJUDA' : '三 · PRONTO'}</p>

      {stage === 'present' && (
        <PresentCard
          word={words[wordIndex]}
          characters={characters}
          index={wordIndex}
          count={words.length}
          onPrev={() => setWordIndex((i) => Math.max(0, i - 1))}
          onNext={() => (wordIndex + 1 >= words.length ? setStage('practice') : setWordIndex((i) => i + 1))}
        />
      )}

      {stage === 'practice' && items[itemIndex] && (
        <PracticeCard
          item={items[itemIndex]}
          characters={characters}
          index={itemIndex}
          total={total}
          attempt={attempt}
          feedback={feedback}
          onAnswer={(value) => handleAnswer(items[itemIndex], value)}
        />
      )}

      {stage === 'done' && (
        <div className="rounded-[18px] border border-white/[0.08] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] p-6 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-lg bg-[#c23439] text-white flex items-center justify-center text-3xl font-serif-jp rotate-6 shadow-[0_0_24px_rgba(229,72,77,.45)]" aria-hidden>
            完
          </div>
          <h2 className="text-xl font-bold mb-1">Você já conhece as {words.length} palavras</h2>
          <p className="text-sm text-[#c4bfbd] mb-6">Treino sem cronômetro concluído. O próximo nó é Palavras contra o tempo: leitura, montagem, significado e audição valendo tempo.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={restart} className="h-11 px-5 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm inline-flex items-center justify-center gap-2 transition-colors">
              <RotateCcw className="w-4 h-4" />
              Rever as palavras
            </button>
            {!moduleId || completion === 'saved' ? <Link href={exerciseHref} className="h-11 px-6 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white inline-flex items-center justify-center gap-2">Palavras contra o tempo<ArrowRight className="w-4 h-4"/></Link> : completion === 'error' ? <button onClick={() => { setCompletion('pending'); setCompletionRetry((value) => value + 1); }} className="admin-button">Tentar salvar o progresso novamente</button> : <p role="status" className="text-sm text-[#a09b9b]">Salvando seu progresso...</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Parts({
  word,
  characters,
  size = 'lg',
  playingKana,
  onPlayKana,
}: {
  word: Word;
  characters: Character[];
  size?: 'lg' | 'sm';
  playingKana?: string | null;
  onPlayKana?: (kana: string) => void;
}) {
  const parts = breakdownWord(word, characters);
  const isCompact = size === 'sm' || parts.length >= 4;
  const buttonDimensions =
    size === 'sm'
      ? 'w-14 py-1.5 px-1'
      : parts.length >= 4
        ? 'w-14 sm:w-16 px-1 py-1.5'
        : 'w-20 py-2.5 px-2';

  return (
    <div
      className={`flex items-center justify-center flex-wrap ${
        parts.length >= 4 ? 'gap-1.5 sm:gap-2' : 'gap-2.5'
      }`}
      aria-label={`${word.kana} se lê ${word.romaji}`}
    >
      {parts.map((p, i) => {
        const isPlaying = playingKana === p.kana;
        return (
          <React.Fragment key={`${p.kana}-${i}`}>
            {i > 0 && <span className="text-[#8e898a] font-bold text-base select-none">+</span>}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onPlayKana) {
                  onPlayKana(p.kana);
                } else {
                  playJapaneseText(p.kana);
                }
              }}
              title={`Ouvir caractere "${p.kana}" (${p.romaji})`}
              className={`group/part rounded-2xl border transition-all text-center focus:outline-none focus:ring-2 focus:ring-[#e5484d]/60 cursor-pointer ${
                isPlaying
                  ? 'bg-[#e5484d]/25 border-[#ff8a8e] scale-105 shadow-[0_0_14px_rgba(229,72,77,.55)]'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.1] hover:border-[#e5484d]/60 shadow-sm'
              } ${buttonDimensions}`}
            >
              <div
                className={`${
                  !isCompact ? 'text-3xl' : 'text-xl'
                } font-serif-jp text-white group-hover/part:text-[#ff8a8e] transition-colors`}
              >
                {p.kana}
              </div>
              <div
                className={`${
                  !isCompact ? 'text-xs' : 'text-[11px]'
                } text-[#e5484d] font-mono font-medium mt-0.5`}
              >
                {p.romaji}
              </div>
              <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-[#8e898a] group-hover/part:text-white transition-colors">
                <Volume2 className={`w-3 h-3 ${isPlaying ? 'text-[#ff8a8e] animate-pulse' : 'text-[#e5484d]'}`} />
                {!isCompact && <span>Ouvir</span>}
              </div>
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function PresentCard({
  word,
  characters,
  index,
  count,
  onPrev,
  onNext,
}: {
  word: Word;
  characters: Character[];
  index: number;
  count: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const [playingKana, setPlayingKana] = useState<string | null>(null);
  const [isPlayingWord, setIsPlayingWord] = useState(false);

  const kanaSizeClass =
    word.kana.length >= 4
      ? 'text-[42px] sm:text-[54px]'
      : word.kana.length === 3
      ? 'text-[54px] sm:text-[68px]'
      : 'text-[72px] sm:text-[88px]';

  function handlePlayWord() {
    setPlayingKana(null);
    setIsPlayingWord(true);
    playJapaneseText(word.kana);
    setTimeout(() => setIsPlayingWord(false), 700);
  }

  function handlePlayKana(kana: string) {
    setIsPlayingWord(false);
    setPlayingKana(kana);
    playJapaneseText(kana);
    setTimeout(() => setPlayingKana(null), 600);
  }

  return (
    <div className="rounded-[18px] border border-white/[0.08] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] shadow-[0_20px_60px_rgba(0,0,0,.5)] p-6 text-center">
      <div className="flex items-center justify-between text-xs text-[#8e898a] mb-1">
        <span>Palavra {index + 1} de {count}</span>
        <span>{word.kana.length} caracteres</span>
      </div>

      <div className="my-3 flex flex-col items-center">
        <button
          type="button"
          onClick={handlePlayWord}
          title={`Ouvir palavra completa: ${word.kana} (${word.romaji})`}
          className="group inline-flex flex-col items-center focus:outline-none"
        >
          <span
            className={`${kanaSizeClass} leading-none font-serif-jp select-none transition-transform ${
              isPlayingWord ? 'scale-105 text-[#ff8a8e]' : 'group-hover:scale-102 text-[#E8E8E8]'
            }`}
          >
            {word.kana}
          </span>
          <span className="mt-2.5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] hover:border-[#e5484d]/60 text-xs text-[#c4bfbd] group-hover:text-white transition-all shadow-sm">
            <Volume2 className={`w-3.5 h-3.5 ${isPlayingWord ? 'text-[#ff8a8e] animate-pulse' : 'text-[#e5484d]'}`} />
            Ouvir palavra completa ({word.romaji})
          </span>
        </button>
      </div>

      <div className="my-4">
        <div className="text-[11px] text-[#8e898a] mb-2 font-medium">Toque em cada caractere para ouvir o som individual:</div>
        <Parts
          word={word}
          characters={characters}
          size="lg"
          playingKana={playingKana}
          onPlayKana={handlePlayKana}
        />
      </div>

      <div className="mt-5 text-xl sm:text-2xl font-semibold flex flex-wrap items-center justify-center gap-2">
        <span className="text-[#e5484d] font-mono">{word.romaji}</span>
        <span className="text-[#d0cbc9]">=</span>
        <span className="text-white break-words">{word.meaning}</span>
      </div>
      <p className="mt-2 text-xs text-[#8e898a]">Cada hiragana tem seu som próprio; juntos formam o sentido da palavra.</p>

      <div className="mt-6 flex justify-between gap-3">
        <button onClick={onPrev} disabled={index === 0} className="h-11 px-4 rounded-[10px] bg-white/[0.06] border border-white/[0.1] text-sm disabled:opacity-35 inline-flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" />
          Anterior
        </button>
        <button onClick={onNext} className="h-11 px-5 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white inline-flex items-center gap-2">
          {index + 1 >= count ? 'Praticar com ajuda' : 'Próxima'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function PracticeCard({
  item,
  characters,
  index,
  total,
  attempt,
  feedback,
  onAnswer,
}: {
  item: GuidedItem;
  characters: Character[];
  index: number;
  total: number;
  attempt: number;
  feedback: 'right' | 'wrong' | null;
  onAnswer: (value: string) => void;
}) {
  const [playingKana, setPlayingKana] = useState<string | null>(null);

  function handlePlayKana(kana: string) {
    setPlayingKana(kana);
    playJapaneseText(kana);
    setTimeout(() => setPlayingKana(null), 600);
  }

  const question: ClientQuestion = item.question ? { ...item.question, id: `${item.question.id}-${attempt}` } :
    item.kind === 'build'
      ? { id: `b-${index}-${attempt}`, format: 'tiles', type: 'romaji_to_char', prompt: item.word.meaning, promptSubtext: 'Monte a palavra copiando o modelo', options: item.options }
      : { id: `m-${index}-${attempt}`, format: 'choice', type: 'char_to_romaji', prompt: item.word.kana, promptSubtext: 'O que esta palavra significa?', options: item.options };

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[#8e898a] mb-1">
        <span>{item.kind === 'build' ? 'Com o modelo à vista' : 'Pratique sem cronômetro'}</span>
        <span>{index + 1}/{total}</span>
      </div>

      {item.kind === 'build' && (
        <div className="mb-3 rounded-2xl border border-[#e5484d]/25 bg-[#e5484d]/[0.06] p-3 text-center">
          <div className="text-[11px] tracking-[.2em] text-[#e5484d] mb-1">MODELO</div>
          <button
            type="button"
            onClick={() => playJapaneseText(item.word.kana)}
            title="Ouvir palavra completa"
            className="group inline-flex items-center gap-2 mb-2 focus:outline-none px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-colors"
          >
            <span className="text-4xl font-serif-jp text-white">{item.word.kana}</span>
            <Volume2 className="w-4 h-4 text-[#e5484d] opacity-75 group-hover:opacity-100 transition-opacity" />
            <span className="text-xs text-[#c4bfbd]">Ouvir palavra</span>
          </button>
          <div className="text-[11px] text-[#8e898a] mb-1.5">Sons de cada hiragana:</div>
          <Parts
            word={item.word}
            characters={characters}
            size="sm"
            playingKana={playingKana}
            onPlayKana={handlePlayKana}
          />
        </div>
      )}

      <div className="bg-[#151619] border border-[#292B30] rounded-3xl p-6 text-center shadow-lg mb-4">
        <DifficultyBadge level={question.difficulty ?? 1}/>
        <p className="text-xs text-[#a09b9b] mt-3 mb-3">{question.promptSubtext}</p>
        {isAudioQuestion(question.kind) ? <button type="button" onClick={() => playJapaneseText(question.audioPrompt!)} className="inline-flex items-center gap-3 rounded-2xl bg-[#b8323c]/20 border border-[#b8323c]/40 px-5 py-4 text-white"><Volume2 size={24}/>Ouvir palavra</button> :
          <div className="text-3xl sm:text-4xl font-semibold text-[#E8E8E8] my-2 select-none break-words">{question.prompt}</div>}
      </div>

      <div role="status" className="h-6 mb-2 text-center text-sm">
        {feedback === 'right' && (
          <span className="inline-flex items-center gap-1.5 text-[#6F9B80]">
            <Check className="w-4 h-4" /> Isso mesmo!
          </span>
        )}
        {feedback === 'wrong' && <span className="text-[#ff8a8e]">Quase! Olhe de novo e tente outra vez.</span>}
      </div>

      <QuestionAnswer key={question.id} question={question} onAnswer={onAnswer} disabled={feedback === 'right'} />
    </div>
  );
}
