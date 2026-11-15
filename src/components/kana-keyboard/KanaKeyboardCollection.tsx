'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { hashAnswer } from '@/lib/exercises/answers';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { playSfx } from '@/lib/audio/sfx';

/**
 * Sessão de teste: questões reais de montar (as que usam o teclado de kana) com o conteúdo até a Linha T.
 * Só para sentir o uso; nada é gravado (sem RP, sem progresso).
 */
export function KanaKeyboardCollection({ questions }: { questions: ClientQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const [hits, setHits] = useState(0);
  const done = index >= questions.length;
  const question = questions[index];

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => { setResult(null); setIndex(i => i + 1); }, result.isCorrect ? 800 : 1700);
    return () => clearTimeout(timer);
  }, [result]);

  if (done) {
    return (
      <FocusScreen backHref="/kana-keyboard-lab" backLabel="Voltar ao laboratório" value={questions.length} max={questions.length} progressLabel="Sessão concluída" right={<FocusCounter current={questions.length} total={questions.length} />}>
        <div className="mx-auto flex max-w-[420px] flex-col items-center gap-4 px-4 text-center">
          <p className="text-[13px] tracking-[2px] text-[#9a949a]">完了</p>
          <h1 className="font-[var(--font-title)] text-[34px] font-bold text-[#f0e8e2]">Sessão concluída</h1>
          <p className="text-[18px] text-[#e8e8e8]">{hits} de {questions.length} certas</p>
          <p className="text-[13px] text-[#b8b2b6]">Nada foi gravado: é só um teste do teclado.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-2 h-12 rounded-xl bg-[#EF4444] px-7 font-semibold text-white hover:brightness-110 active:scale-95">
            Nova sessão
          </button>
          <Link href="/kana-keyboard-lab" className="text-[13px] text-[#b8b2b6] underline underline-offset-4 hover:text-white">Voltar ao laboratório</Link>
        </div>
      </FocusScreen>
    );
  }

  return (
    <FocusScreen
      backHref="/kana-keyboard-lab"
      backLabel="Voltar ao laboratório"
      value={index}
      max={questions.length}
      progressLabel="Progresso da sessão"
      center={<span className="text-[13px] text-[#b8b2b6]">Até a Linha T</span>}
      right={<FocusCounter current={index + 1} total={questions.length} />}
    >
      <QuestionStage
        key={question.id}
        question={question}
        srTitle="Coleção de exercícios com o teclado"
        highlight={result}
        disabled={!!result}
        onAnswer={value => {
          const isCorrect = !!question.acceptedHashes?.includes(hashAnswer(value, question.format));
          if (isCorrect) setHits(count => count + 1);
          playSfx(isCorrect ? 'correct' : 'wrong');
          setResult({ value, isCorrect });
        }}
      />
    </FocusScreen>
  );
}
