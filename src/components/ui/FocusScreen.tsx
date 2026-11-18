'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

export function FocusBackLink({ href, label }: { href: string; label: string }) {
  return <Link href={href} aria-label={label} title={label}
    className="focus-back grid place-items-center w-10 h-10 shrink-0 rounded-full bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.1] text-[#D1D5DB] hover:text-white transition-colors lg:fixed lg:left-5 lg:top-1/2 lg:-translate-y-1/2 lg:w-12 lg:h-12 lg:z-[56]">
    <ArrowLeft className="w-5 h-5 lg:w-6 lg:h-6" aria-hidden />
  </Link>;
}

interface Props {
  backHref: string;
  backLabel: string;
  /** Progresso da barra fina no topo (ex.: questão atual / total). */
  value: number;
  max: number;
  progressLabel: string;
  /** Com `false`, não mostra a barra fina (ex.: desafio com contagem regressiva). */
  progress?: boolean;
  /** Centro da barra: cronômetro (ou tempo/vidas). */
  center?: ReactNode;
  /** Direita da barra: contagem de questões e avisos. */
  right?: ReactNode;
  children: ReactNode;
}

/**
 * Moldura única das telas de exercício (exercício, desafio e revisão), para focar só na pergunta:
 * cobre a tela inteira (sem a barra de navegação do site), com a logo no mesmo lugar (sem o texto), um botão de voltar
 * só com a seta no canto esquerdo, o cronômetro ao centro, a contagem à direita e a pergunta centralizada na tela.
 */
export function FocusScreen({ backHref, backLabel, value, max, progressLabel, progress = true, center, right, children }: Props) {
  const limit = Number.isFinite(max) && max > 0 ? max : 1;
  const current = Math.max(0, Math.min(limit, Number.isFinite(value) ? value : 0));
  return <div className="focus-screen fixed inset-0 z-[55] flex flex-col" data-testid="focus-screen">
    {progress ? <div className="h-[4px] shrink-0 bg-white/[0.08]" role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={current}>
      <div className="h-full bg-[#bd3941] transition-[width] duration-300" style={{ width: `${current / limit * 100}%` }} />
    </div> : <div className="h-[4px] shrink-0" />}
    <header className="focus-bar grid grid-cols-[1fr_auto_1fr] items-center gap-3 shrink-0 px-4 sm:px-6 lg:px-8 xl:px-16 h-[64px] sm:h-[80px] lg:h-[96px]">
      <div className="flex items-center gap-3 min-w-0">
        <FocusBackLink href={backHref} label={backLabel} />
        <Image src="/images/logo-sun.png" alt="日" width={44} height={38} priority
          className="h-[38px] sm:h-[44px] lg:h-[52px] w-auto object-contain select-none" />
      </div>
      <div className="focus-center flex items-center justify-center text-white">{center}</div>
      <div className="focus-right flex items-center justify-end gap-3 min-w-0 text-[#D1D5DB]">{right}</div>
    </header>
    <div className="focus-content flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col px-3 sm:px-6 pb-4">
      <div className="m-auto w-full">{children}</div>
    </div>
  </div>;
}

/** Contagem de questões à direita (ex.: 3 / 8), em tamanho de leitura. */
export function FocusCounter({ current, total }: { current: number; total: number }) {
  return <span className="font-semibold tabular-nums whitespace-nowrap text-[20px] sm:text-[24px]" aria-label={`Questão ${current} de ${total}`}>{current} <span className="text-[#6B7280]">/</span> {total}</span>;
}
