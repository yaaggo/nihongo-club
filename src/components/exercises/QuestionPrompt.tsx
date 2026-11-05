'use client';

import { Volume2 } from 'lucide-react';
import { isAudioQuestion } from '@/lib/exercises/difficulty';
import type { ClientQuestion } from '@/lib/exercises/generator';

/**
 * Foco visual da questão, compartilhado entre os exercícios e a revisão:
 * perguntas de áudio mostram só o botão de som (nunca o texto da resposta);
 * as demais mostram o prompt em destaque, com o botão de som como apoio.
 */
export function QuestionPrompt({ question, isPlayingAudio, onPlay }: { question: ClientQuestion; isPlayingAudio: boolean; onPlay: (text: string) => void }) {
  const currentQ = question;
  const isAudioOnly = isAudioQuestion(currentQ.kind);
  const handlePlayPromptAudio = onPlay;
  const promptLength = currentQ.prompt?.length ?? 1;
  const promptSizeClass =
    promptLength >= 4
      ? 'text-5xl sm:text-6xl md:text-7xl'
      : promptLength === 3
      ? 'text-6xl sm:text-7xl md:text-8xl'
      : promptLength === 2
      ? 'text-7xl sm:text-8xl md:text-9xl'
      : 'text-[92px] sm:text-[116px]';
  return (
  isAudioOnly ? (
    <div className="relative z-10 flex flex-col items-center justify-center my-3 py-2">
      <button
        type="button"
        onClick={() => handlePlayPromptAudio(currentQ.audioPrompt!)}
        title="Ouvir pronúncia"
        className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 flex items-center justify-center text-white shadow-[0_0_30px_rgba(239,68,68,0.55)] transition-all cursor-pointer group ${
          isPlayingAudio ? 'scale-105 shadow-[0_0_40px_rgba(239,68,68,0.8)]' : ''
        }`}
      >
        <Volume2 className={`w-9 h-9 sm:w-10 sm:h-10 text-white ${isPlayingAudio ? 'animate-pulse' : ''}`} />
      </button>
      <span className="mt-3.5 text-white text-[16px] font-semibold tracking-wide font-sans">
        {isPlayingAudio ? 'Reproduzindo som...' : 'Ouvir pronúncia'}
      </span>
      <span className="text-[#9CA3AF] text-xs mt-1 font-sans">
        Toque no botão para escutar quantas vezes precisar
      </span>

      {/* Ondas sonoras animadas */}
      <div className="mt-3.5 flex items-center gap-[4px] h-6" aria-hidden>
        {[
          { hActive: 'h-5', hIdle: 'h-2', delay: '0s' },
          { hActive: 'h-6', hIdle: 'h-3', delay: '0.1s' },
          { hActive: 'h-4', hIdle: 'h-2', delay: '0.2s' },
          { hActive: 'h-6', hIdle: 'h-3', delay: '0.15s' },
          { hActive: 'h-4', hIdle: 'h-2', delay: '0.25s' },
          { hActive: 'h-5', hIdle: 'h-3', delay: '0.05s' },
          { hActive: 'h-3', hIdle: 'h-2', delay: '0.3s' },
        ].map((bar, i) => (
          <span
            key={i}
            className={`w-[3px] rounded-full bg-[#EF4444] transition-all duration-300 ${
              isPlayingAudio ? `${bar.hActive} animate-pulse` : `${bar.hIdle} opacity-35`
            }`}
            style={{ animationDelay: bar.delay }}
          />
        ))}
      </div>
    </div>
  ) : (
    <div data-testid="question-prompt" className="relative z-10 flex flex-col items-center justify-center">
      <div
        className={`${promptSizeClass} leading-none font-bold font-sans-jp text-white my-3 select-none tracking-normal drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)] break-words text-center`}
      >
        {currentQ?.prompt}
      </div>
      {currentQ?.audioPrompt && (
        <button
          type="button"
          onClick={() => handlePlayPromptAudio(currentQ.audioPrompt!)}
          className="mt-1 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-[#D1D5DB] hover:text-white transition-colors cursor-pointer select-none"
          title="Ouvir pronúncia deste som"
        >
          <Volume2
            className={`w-3.5 h-3.5 ${isPlayingAudio ? 'text-[#ff8a8e] animate-pulse' : 'text-[#EF4444]'}`}
          />
          <span>Ouvir som</span>
        </button>
      )}
    </div>
  )
  );
}
