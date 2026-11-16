'use client';

import { Volume2 } from 'lucide-react';
import { pressToPlay } from '@/lib/audio/press-to-play';
import { isAudioQuestion } from '@/lib/exercises/difficulty';
import { DirectionChip } from './DirectionChip';
import type { ClientQuestion } from '@/lib/exercises/generator';

/**
 * Foco visual da questão, compartilhado entre os exercícios e a revisão:
 * perguntas de áudio mostram só o botão de som (nunca o texto da resposta);
 * as demais mostram o prompt em destaque, com o botão de som como apoio.
 */
/** Ondas ao lado do botão de som: discretas em repouso, animadas enquanto toca. */
function Waves({ active, pattern }: { active: boolean; pattern: number[] }) {
  return <div className="qp-audio-waves flex items-center gap-[5px] h-8" aria-hidden>
    {pattern.map((h, i) => <span key={i} className={`w-[3px] rounded-full bg-white transition-all duration-300 ${active ? 'opacity-80 animate-pulse' : 'opacity-40'}`} style={{ height: h, animationDelay: `${i * 0.06}s` }} />)}
  </div>;
}

export function QuestionPrompt({ question, isPlayingAudio, onPlay, large = false, supportSound = true }: { question: ClientQuestion; isPlayingAudio: boolean; onPlay: (text: string) => void; /** Caractere solto em destaque maior (digitação lateral no computador). */ large?: boolean; /** Com `false`, some o botão "Ouvir som" de apoio (questões de áudio continuam com o botão grande). */ supportSound?: boolean }) {
  const currentQ = question;
  const isAudioOnly = isAudioQuestion(currentQ.kind);
  const handlePlayPromptAudio = onPlay;
  const promptLength = currentQ.prompt?.length ?? 1;
  // Frases (módulo de Partículas): o enunciado é uma frase inteira, em kana ou em português, e precisa caber na largura.
  const translationPrompt = currentQ.kind === 'meaning-tiles-sentence';
  const kanaSentence = !translationPrompt && /[぀-ゟ]/.test(currentQ.prompt ?? '') && promptLength >= 8;
  const promptSizeClass = translationPrompt
    ? 'text-[clamp(22px,min(4.6vh,6.4vw),38px)] whitespace-normal! max-w-[600px] leading-snug!'
    : kanaSentence
    ? 'text-[clamp(22px,min(5.6vh,6.2vw),46px)]'
    : large && promptLength === 1
      ? 'text-[clamp(110px,22vh,190px)]'
      : large && promptLength === 2
      ? 'text-[clamp(84px,min(18vh,34vw),150px)]'
      : promptLength >= 7
      ? 'text-[clamp(30px,min(7vh,13vw),64px)]'
      : promptLength >= 4
      ? 'text-[clamp(40px,min(8.5vh,15vw),72px)]'
      : promptLength === 3
      ? 'text-[clamp(48px,10vh,88px)]'
      : promptLength === 2
      ? 'text-[clamp(56px,12vh,112px)]'
      : 'text-[clamp(64px,14vh,116px)]';
  return (<>
  {isAudioOnly ? (
    <div className="relative z-10 flex flex-col items-center justify-center mt-6">
      <div className="flex items-center gap-6">
        <Waves active={isPlayingAudio} pattern={[10, 18, 26, 14, 22, 12]} />
        <button
          type="button"
          {...pressToPlay(() => handlePlayPromptAudio(currentQ.audioPrompt!))}
          title="Ouvir pronúncia"
          aria-label={isPlayingAudio ? 'Reproduzindo som' : 'Ouvir pronúncia'}
          className={`qp-audio-btn w-[84px] h-[84px] rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 grid place-items-center text-white shadow-[0_8px_28px_rgba(239,68,68,0.4)] transition-all cursor-pointer ${
            isPlayingAudio ? 'scale-105 shadow-[0_8px_36px_rgba(239,68,68,0.7)]' : ''
          }`}
        >
          <Volume2 className={`w-9 h-9 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
        </button>
        <Waves active={isPlayingAudio} pattern={[12, 22, 14, 26, 18, 10]} />
      </div>
      <div className="qp-audio-chip mt-4"><DirectionChip kind={currentQ.kind} inline /></div>
    </div>
  ) : (
    <div data-testid="question-prompt" className="relative z-10 flex flex-col items-center justify-center">
      <div
        className={`qp-prompt-text ${promptSizeClass} whitespace-nowrap ${/[ゃゅょ]/.test(currentQ.prompt ?? '') ? 'kana-tight' : ''} leading-none font-bold font-sans-jp text-white mt-5 select-none tracking-normal drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)] break-words text-center`}
      >
        {currentQ?.prompt}
      </div>
      <div className="mt-4"><DirectionChip kind={currentQ.kind} inline /></div>
      {supportSound && currentQ?.audioPrompt && (
        <button
          type="button"
          {...pressToPlay(() => handlePlayPromptAudio(currentQ.audioPrompt!))}
          className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-[#D1D5DB] hover:text-white transition-colors cursor-pointer select-none"
          title="Ouvir pronúncia deste som"
        >
          <Volume2
            className={`w-3.5 h-3.5 ${isPlayingAudio ? 'text-[#ff8a8e] animate-pulse' : 'text-[#EF4444]'}`}
          />
          <span>Ouvir som</span>
        </button>
      )}
    </div>
  )}
  </>);
}
