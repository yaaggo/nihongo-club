'use client';

import React from 'react';
import type { ModuleTemplate } from '@/lib/journey/templates';
import { computePoints, computeSegments } from './JourneyMap';
import { Lock, Timer, Check, ArrowRight } from 'lucide-react';

interface TemplateVisualPreviewProps {
  template: ModuleTemplate;
  onApply: () => void;
}

export function TemplateVisualPreview({ template, onApply }: TemplateVisualPreviewProps) {
  const points = computePoints(template.steps.length);
  const segments = computeSegments(points);

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Moldura da Prévia da Tela */}
      <div className="relative w-full aspect-[16/10] rounded-2xl overflow-hidden border border-white/[0.12] bg-[#07070a] shadow-[0_12px_40px_rgba(0,0,0,0.8)] select-none">
        {/* Fundo Atmosférico Japonês em Miniatura (Monte Fuji, Lua Vermelha e Galhos de Sakura) */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#120a0d] via-[#09080c] to-[#040406]">
          {/* Lua Vermelha */}
          <div className="absolute top-[12%] right-[18%] w-24 h-24 rounded-full bg-gradient-to-br from-[#E63946] to-[#7f1d1d] shadow-[0_0_40px_rgba(230,57,70,0.4)] opacity-80" />

          {/* Silhueta Monte Fuji */}
          <svg className="absolute bottom-0 right-0 w-3/4 h-3/4 opacity-40 pointer-events-none" viewBox="0 0 500 300" fill="none">
            <path d="M 120 300 L 250 80 L 280 80 L 480 300 Z" fill="#18171f" />
            <path d="M 230 115 L 250 80 L 280 80 L 300 115 Q 265 130 230 115 Z" fill="#e2e8f0" opacity="0.3" />
          </svg>

          {/* Galhos de Cerejeira sutis no canto superior esquerdo */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-[radial-gradient(ellipse_at_top_left,rgba(239,68,68,0.25),transparent_70%)]" />
        </div>

        {/* Mini Navbar */}
        <div className="relative z-10 w-full h-7 px-3 border-b border-white/[0.08] bg-black/40 backdrop-blur-md flex items-center justify-between text-[9px] text-[#9CA3AF]">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-white text-[10px]">
              Nihongo <span className="text-[#EF4444]">Club</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-white font-semibold">Aprender</span>
            <span>Rankings</span>
            <span>Perfil</span>
          </div>

          <div className="w-4 h-4 rounded-full bg-[#1F1F24] border border-white/[0.2] flex items-center justify-center text-[7px] font-bold text-white">
            AD
          </div>
        </div>

        {/* Área Principal em Miniatura (Cartão à Esquerda + Trilha na Montanha à Direita) */}
        <div className="relative z-10 w-full h-[calc(100%-28px)] p-3 grid grid-cols-12 gap-3 items-center">
          {/* Mini Cartão Lateral (4 colunas) */}
          <div className="col-span-4 h-full rounded-xl bg-black/55 backdrop-blur-md border border-white/[0.08] p-2.5 flex flex-col justify-between shadow-lg">
            <div>
              <div className="flex items-center gap-1 text-[7px]">
                <span className="px-1 py-0.5 rounded bg-[#6b1d21] text-white font-bold">Etapa 1</span>
                <span className="text-[#9CA3AF]">Hiragana</span>
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-md bg-[#3b1216] border border-[#EF4444]/40 flex items-center justify-center font-sans-jp text-xs font-bold text-white">
                  あ
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-white truncate">Vogais</div>
                  <div className="text-[7px] text-[#9CA3AF]">Módulo 1 de 12</div>
                </div>
              </div>

              <div className="mt-2 flex gap-1 justify-center">
                {['あ', 'い', 'う', 'え', 'お'].map((k) => (
                  <span
                    key={k}
                    className="w-3.5 h-3.5 rounded bg-white/[0.08] flex items-center justify-center text-[7px] font-sans-jp text-white"
                  >
                    {k}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-1.5 border-t border-white/[0.06] text-[7px] text-[#9CA3AF] space-y-0.5">
              <div className="flex justify-between">
                <span>Etapas</span>
                <span className="font-bold text-white">0 / {template.steps.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Tempo</span>
                <span className="font-bold text-white">20 min</span>
              </div>
            </div>
          </div>

          {/* Mini Trilha na Montanha (8 colunas) */}
          <div className="col-span-8 h-full relative flex items-center justify-center">
            {/* SVG da Trilha com Escala Reduzida */}
            <svg viewBox="0 0 1672 941" className="w-full h-full" fill="none">
              {/* Traçado Vermelho Pontilhado */}
              {segments.map((d) => (
                <g key={d}>
                  <path d={d} stroke="rgba(0,0,0,0.7)" strokeWidth="16" />
                  <path d={d} stroke="#EF4444" strokeWidth="6" strokeDasharray="14 14" />
                </g>
              ))}

              {/* Nodos do Template */}
              {template.steps.map((step, idx) => {
                const [cx, cy] = points[idx] || [470, 770];
                const isSummit = idx === template.steps.length - 1;

                if (isSummit) {
                  const TORII_W = 190;
                  const TORII_H = 126;
                  return (
                    <g key={step.key} transform={`translate(${cx}, ${cy})`}>
                      {/* Sombra suave de contato */}
                      <ellipse cx="0" cy="14" rx="75" ry="12" fill="rgba(0,0,0,0.85)" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <image
                        href="/images/torii-summit.png"
                        x={-TORII_W / 2}
                        y={-TORII_H + 18}
                        width={TORII_W}
                        height={TORII_H}
                        preserveAspectRatio="xMidYMid meet"
                        style={{ filter: 'drop-shadow(0 0 16px rgba(239,68,68,0.7))' }}
                      />
                    </g>
                  );
                }

                const r = 38;
                return (
                  <g key={step.key} transform={`translate(${cx}, ${cy})`}>
                    <circle r={r} fill={idx === 0 ? '#EF4444' : '#181820'} stroke="#fff" strokeWidth="3" />
                    <text
                      y={6}
                      textAnchor="middle"
                      fontSize="26"
                      fontWeight="bold"
                      fill="#fff"
                    >
                      {idx + 1}
                    </text>

                    {/* Rótulo do Nodo */}
                    <text
                      y={r + 34}
                      textAnchor="middle"
                      fontSize="24"
                      fontWeight="700"
                      fill="#fff"
                      stroke="#000"
                      strokeWidth="6"
                      style={{ paintOrder: 'stroke' }}
                    >
                      {step.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Descrição e Botão de Aplicação */}
      <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white">{template.title}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EF4444]/15 text-[#EF4444] font-semibold border border-[#EF4444]/30">
              {template.steps.length} etapas conectadas
            </span>
          </div>
          <p className="text-xs text-[#9CA3AF] mt-1">{template.description}</p>
        </div>

        <button
          onClick={onApply}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-bold text-white shadow-lg shadow-[#EF4444]/25 transition-all hover:scale-105 active:scale-95 shrink-0"
        >
          <span>Aplicar na Tela Agora</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
