'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Trash2, Edit2, Plus, Move } from 'lucide-react';
import { JourneyStep, StepKey, StepState } from '@/lib/journey/steps';

export interface JourneyNode extends JourneyStep {
  state: StepState;
  href: string;
}

const ICONS: Record<string, string> = {
  learn: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  questions: 'M4 5h16v11H9l-5 4zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4M12 14.8v.2',
  writing: 'M16 3l5 5L8 21H3v-5zM13 6l5 5',
  writing_free: 'M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-1.5',
  romaji: 'M7 7h11l-3-3M17 17H6l3 3M4 12h16',
  audio_pure: 'M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07',
  audio_romaji: 'M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07',
  words: 'M5 21V4M5 4h13l-2 4 2 4H5',
  summit: 'M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z',
};

// Coordenadas base do design (canvas 1672x941): o caminho sobe de baixo-esquerda até o topo do Fuji.
const CANVAS_W = 1672;
const CANVAS_H = 941;
const ANCHORS: Array<[number, number]> = [
  [470, 770],
  [680, 690],
  [890, 610],
  [1080, 540],
  [1250, 470],
  [1500, 330],
];

export function computePoints(count: number): Array<[number, number]> {
  if (count <= 1) return [ANCHORS[0]];
  if (count === 6) return ANCHORS;

  const points: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const scaled = u * (ANCHORS.length - 1);
    const idx = Math.floor(scaled);
    if (idx >= ANCHORS.length - 1) {
      points.push(ANCHORS[ANCHORS.length - 1]);
    } else {
      const frac = scaled - idx;
      const p1 = ANCHORS[idx];
      const p2 = ANCHORS[idx + 1];
      const x = Math.round(p1[0] + (p2[0] - p1[0]) * frac);
      const y = Math.round(p1[1] + (p2[1] - p1[1]) * frac);
      points.push([x, y]);
    }
  }
  return points;
}

export function computeSegments(points: Array<[number, number]>): string[] {
  const segments: string[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const dx = p2[0] - p1[0];
    const c1x = Math.round(p1[0] + dx * 0.45);
    const c2x = Math.round(p1[0] + dx * 0.55);
    segments.push(`M${p1[0]} ${p1[1]} C${c1x} ${p1[1]} ${c2x} ${p2[1]} ${p2[0]} ${p2[1]}`);
  }
  return segments;
}

const R = 34;

function nodeStyle(state: StepState, summit: boolean) {
  if (state === 'current') {
    return { fill: 'url(#nodeCurrent)', stroke: '#ff8a8e', icon: '#fff', glow: 'drop-shadow(0 0 14px rgba(229,72,77,.65))' };
  }
  if (state === 'completed') {
    return { fill: 'url(#nodeDone)', stroke: '#c9444a', icon: '#ff8a8e', glow: 'drop-shadow(0 0 9px rgba(229,72,77,.35))' };
  }
  return {
    fill: 'url(#nodeLocked)',
    stroke: summit ? '#a8393d' : '#4a4447',
    icon: summit ? '#e5484d' : '#8e898a',
    glow: 'none',
  };
}

export interface BonusNode {
  href: string;
  unlocked: boolean;
  coords?: [number, number];
}

const DEFAULT_BONUS_POINT: [number, number] = [1318, 205];

function BonusMapNode({
  bonus,
  isEditMode,
  isDragging,
  onPointerDown,
  onPointerUp,
}: {
  bonus: BonusNode;
  isEditMode: boolean;
  isDragging: boolean;
  onPointerDown?: (e: React.PointerEvent) => void;
  onPointerUp?: (e: React.PointerEvent) => void;
}) {
  const [cx, cy] = bonus.coords || DEFAULT_BONUS_POINT;
  const r = 30;
  const stroke = bonus.unlocked ? '#ff8a8e' : '#4a4447';

  const body = (
    <g
      className="animate-up select-none"
      style={{
        animationDelay: '1.2s',
        cursor: isEditMode ? (isDragging ? 'grabbing' : 'grab') : bonus.unlocked ? 'pointer' : 'not-allowed',
        transformOrigin: `${cx}px ${cy}px`,
        transform: isDragging ? 'scale(1.15)' : 'scale(1)',
      }}
      onPointerDown={isEditMode ? onPointerDown : undefined}
      onPointerUp={isEditMode ? onPointerUp : undefined}
    >
      {bonus.unlocked && !isEditMode && (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5484d" strokeWidth="2" className="node-halo" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      )}

      {/* Halo de edição do botão Modo Tempo */}
      {isEditMode && (
        <circle
          cx={cx}
          cy={cy}
          r={r + 8}
          fill={isDragging ? 'rgba(239,68,68,0.25)' : 'none'}
          stroke="#EF4444"
          strokeWidth={isDragging ? '3' : '2'}
          strokeDasharray={isDragging ? 'none' : '4 4'}
          className={isDragging ? '' : 'animate-spin-slow'}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
      )}

      <g className="journey-node" style={{ transformBox: 'fill-box', transformOrigin: 'center', filter: isDragging ? 'drop-shadow(0 0 20px #EF4444)' : bonus.unlocked ? 'drop-shadow(0 0 14px rgba(229,72,77,.65))' : 'none' }}>
        <circle cx={cx} cy={cy} r={r} fill={bonus.unlocked || isEditMode ? 'url(#nodeCurrent)' : 'url(#nodeLocked)'} stroke={isEditMode ? '#EF4444' : stroke} strokeWidth="2" />
        <path
          d="M12 7v5l3 2M9 2h6M12 2v3M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z"
          transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`}
          fill="none"
          stroke={bonus.unlocked || isEditMode ? '#fff' : '#8e898a'}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Ícone indicativo de mover se estiver no modo de edição */}
      {isEditMode && (
        <g transform={`translate(${cx - 8} ${cy - r - 22})`}>
          <rect x="0" y="0" width="16" height="16" rx="4" fill="#15161A" stroke="#EF4444" strokeWidth="1" />
          <path d="M8 2v12M2 8h12" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}

      <text
        x={cx}
        y={cy + r + 24}
        textAnchor="middle"
        fontSize="16"
        fontWeight="600"
        fill={bonus.unlocked || isEditMode ? '#fff' : '#b9b3b3'}
        style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.75)', strokeWidth: 4, strokeLinejoin: 'round' }}
      >
        Modo Tempo
      </text>

      {isEditMode && (
        <text
          x={cx}
          y={cy + r + 40}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#EF4444"
          style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.85)', strokeWidth: 3 }}
        >
          ({cx}, {cy})
        </text>
      )}
    </g>
  );

  if (isEditMode) {
    return <g className="pointer-events-auto">{body}</g>;
  }

  return bonus.unlocked ? (
    <Link href={bonus.href} aria-label="Modo Tempo" className="pointer-events-auto">
      {body}
    </Link>
  ) : (
    <g role="img" aria-label="Modo Tempo (bloqueado)" className="pointer-events-auto">{body}</g>
  );
}

export interface JourneyMapProps {
  nodes: JourneyNode[];
  bonus?: BonusNode;
  isEditMode?: boolean;
  onEditNode?: (index: number) => void;
  onDeleteNode?: (index: number) => void;
  onAddNodeBetween?: (afterIndex: number) => void;
  onNodeMove?: (index: number, newCoords: [number, number]) => void;
  onBonusMove?: (newCoords: [number, number]) => void;
}

export function JourneyMap({
  nodes,
  bonus,
  isEditMode = false,
  onEditNode,
  onDeleteNode,
  onAddNodeBetween,
  onNodeMove,
  onBonusMove,
}: JourneyMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingTarget, setDraggingTarget] = useState<number | 'bonus' | null>(null);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef<boolean>(false);

  // Calcula os pontos base ou usa as coordenadas personalizadas arrastadas pelo admin
  const defaultAnchors = computePoints(nodes.length);
  const points = nodes.map((n, i) => n.coords || defaultAnchors[i] || [470, 770]);
  const segments = computeSegments(points);

  // Início do arrasto de um nó da trilha
  function handlePointerDown(index: number, e: React.PointerEvent) {
    if (!isEditMode) return;
    e.stopPropagation();
    setDraggingTarget(index);
    hasMovedRef.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {}
  }

  // Início do arrasto do botão Modo Tempo
  function handleBonusPointerDown(e: React.PointerEvent) {
    if (!isEditMode) return;
    e.stopPropagation();
    setDraggingTarget('bonus');
    hasMovedRef.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {}
  }

  // Movimento livre de nó ou botão Modo Tempo com atualização em tempo real
  function handlePointerMove(e: React.PointerEvent) {
    if (draggingTarget === null || !svgRef.current) return;
    const dxTotal = Math.abs(e.clientX - (dragStartPos.current?.x ?? e.clientX));
    const dyTotal = Math.abs(e.clientY - (dragStartPos.current?.y ?? e.clientY));
    if (dxTotal > 3 || dyTotal > 3) {
      hasMovedRef.current = true;
    }

    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const x = Math.max(80, Math.min(CANVAS_W - 80, Math.round((e.clientX - rect.left) * scaleX)));
    const y = Math.max(80, Math.min(CANVAS_H - 80, Math.round((e.clientY - rect.top) * scaleY)));

    if (draggingTarget === 'bonus') {
      onBonusMove?.([x, y]);
    } else {
      onNodeMove?.(draggingTarget, [x, y]);
    }
  }

  // Finalização do arrasto de nó
  function handlePointerUp(index: number, e: React.PointerEvent) {
    if (draggingTarget !== null) {
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {}
      setDraggingTarget(null);
      // Se não moveu significativamente, tratamos como clique para edição
      if (!hasMovedRef.current && typeof draggingTarget === 'number') {
        onEditNode?.(index);
      }
    }
  }

  // Finalização do arrasto do bônus
  function handleBonusPointerUp(e: React.PointerEvent) {
    if (draggingTarget === 'bonus') {
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {}
      setDraggingTarget(null);
    }
  }

  return (
    <>
      {/* Desktop: caminho sobre a imagem de fundo com interpolação dinâmica e arrasto livre */}
      {/* IMPORTANTE: pointer-events-none no SVG raiz para NUNCA interceptar cliques em cards HTML laterais */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        preserveAspectRatio="xMidYMid slice"
        className="journey-map-svg fixed inset-0 w-full h-full z-[8] pointer-events-none select-none"
        fill="none"
        strokeLinecap="round"
        role="group"
        aria-label="Caminho até o topo do Monte Fuji"
        onPointerMove={isEditMode ? handlePointerMove : undefined}
      >
        <defs>
          <linearGradient id="nodeCurrent" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e0484d" />
            <stop offset="1" stopColor="#8f272b" />
          </linearGradient>
          <linearGradient id="nodeDone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5a2024" />
            <stop offset="1" stopColor="#1e1214" />
          </linearGradient>
          <linearGradient id="nodeLocked" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1e1c1f" />
            <stop offset="1" stopColor="#100f11" />
          </linearGradient>

          {/* Gradientes Místicos do Portão Torii (Desafio Final) */}
          <radialGradient id="toriiLanternGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff4d4f" stopOpacity="0.85" />
            <stop offset="40%" stopColor="#e02e32" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#801518" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="toriiPlaqueGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff5a5f" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#e53935" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#800000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="toriiBaseShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.85)" />
            <stop offset="65%" stopColor="rgba(0,0,0,0.5)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>

        {/* Linhas / Segmentos da trilha conectando todos os nós na precedência dos números */}
        <g className="animate-fade">
          {segments.map((d, i) => (
            <g key={`segment-${i}-${d}`}>
              <path d={d} stroke="rgba(0,0,0,.6)" strokeWidth="14" />
              <path d={d} stroke="#8a7f84" strokeWidth="3.5" strokeDasharray="2 12" className="trail-march" />
              {(nodes[i]?.state === 'completed' || nodes[i + 1]?.state === 'completed') && !isEditMode && (
                <path
                  d={d}
                  stroke="#e5484d"
                  strokeWidth="5"
                  strokeDasharray="14 14"
                  className="trail-march"
                  style={{ filter: 'drop-shadow(0 0 7px rgba(229,72,77,.85))' }}
                />
              )}
            </g>
          ))}
        </g>

        {/* Botões "+" de Inserir Nodo Entre Segmentos (Aparece no Modo Edição) */}
        {isEditMode && (
          <g className="pointer-events-auto">
            {points.slice(0, -1).map((p1, i) => {
              const p2 = points[i + 1];
              const mx = Math.round((p1[0] + p2[0]) / 2);
              const my = Math.round((p1[1] + p2[1]) / 2);

              return (
                <g
                  key={`add-btn-${i}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddNodeBetween?.(i);
                  }}
                  className="cursor-pointer group hover:scale-110 transition-transform"
                  style={{ transformOrigin: `${mx}px ${my}px` }}
                >
                  <circle
                    cx={mx}
                    cy={my}
                    r="18"
                    fill="#15161A"
                    stroke="#EF4444"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    className="hover:stroke-white shadow-[0_0_12px_rgba(239,68,68,0.7)]"
                  />
                  <line x1={mx - 6} y1={my} x2={mx + 6} y2={my} stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1={mx} y1={my - 6} x2={mx} y2={my + 6} stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
                  <text x={mx} y={my + 28} textAnchor="middle" fontSize="11" fontWeight="700" fill="#EF4444">
                    + Inserir
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Nodos principais na montanha com suporte a Arrastar & Soltar */}
        <g className="pointer-events-auto">
          {nodes.map((node, i) => {
            const [cx, cy] = points[i] || [470, 770];
            const summit = i === nodes.length - 1;
            const interactive = !isEditMode && node.state !== 'locked';
            const isDraggingThis = draggingTarget === i;

            // ==============================================================================
            // NODO DO DESAFIO FINAL: PORTÃO SAGRADO TORII NO TOPO DO MONTE FUJI
            // ==============================================================================
            if (summit) {
              const TORII_W = 210;
              const TORII_H = 140;
              const toriiX = cx - TORII_W / 2;
              const toriiY = cy - TORII_H + 20;

              // Filtros e iluminação de acordo com o estado do Desafio
              let toriiFilter = 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))';
              if (node.state === 'locked') {
                toriiFilter = 'brightness(0.55) contrast(0.9) saturate(0.5) drop-shadow(0 4px 10px rgba(0,0,0,0.85))';
              } else if (node.state === 'current') {
                toriiFilter = isDraggingThis
                  ? 'drop-shadow(0 0 25px #EF4444) brightness(1.1)'
                  : 'drop-shadow(0 0 22px rgba(239,68,68,0.75)) drop-shadow(0 4px 14px rgba(0,0,0,0.8)) brightness(1.05)';
              } else if (node.state === 'completed') {
                toriiFilter = 'drop-shadow(0 0 20px rgba(239,68,68,0.6)) drop-shadow(0 0 35px rgba(234,179,8,0.35)) brightness(1.05)';
              }

              const toriiBody = (
                <g
                  onPointerDown={isEditMode ? (e) => handlePointerDown(i, e) : undefined}
                  onPointerUp={isEditMode ? (e) => handlePointerUp(i, e) : undefined}
                  className="transition-transform duration-100 select-none group"
                  style={{
                    cursor: isEditMode ? (isDraggingThis ? 'grabbing' : 'grab') : interactive ? 'pointer' : 'not-allowed',
                    transformOrigin: `${cx}px ${cy}px`,
                    transform: isDraggingThis ? 'scale(1.12)' : 'scale(1)',
                  }}
                >
                  {/* Sombra de Contato Suave na Base de Pedras */}
                  <ellipse
                    cx={cx}
                    cy={cy + 16}
                    rx={TORII_W * 0.44}
                    ry="15"
                    fill="url(#toriiBaseShadow)"
                  />

                  {/* Lanternas de Pedra Iluminadas com Efeito Pulsante (Quando Ativo/Concluído) */}
                  {node.state !== 'locked' && (
                    <>
                      {/* Lanterna Esquerda */}
                      <circle
                        cx={cx - TORII_W * 0.35}
                        cy={cy - TORII_H * 0.33}
                        r="30"
                        fill="url(#toriiLanternGlow)"
                        className="animate-pulse"
                        style={{ animationDuration: '2.5s' }}
                      />
                      {/* Lanterna Direita */}
                      <circle
                        cx={cx + TORII_W * 0.35}
                        cy={cy - TORII_H * 0.33}
                        r="30"
                        fill="url(#toriiLanternGlow)"
                        className="animate-pulse"
                        style={{ animationDuration: '2.5s', animationDelay: '0.4s' }}
                      />
                      {/* Placa Central com Kanji 頂 Iluminada */}
                      <circle
                        cx={cx}
                        cy={cy - TORII_H * 0.72}
                        r="34"
                        fill="url(#toriiPlaqueGlow)"
                        className="animate-pulse"
                        style={{ animationDuration: '3s' }}
                      />
                    </>
                  )}

                  {/* Halo do Portão no Modo Current */}
                  {node.state === 'current' && !isEditMode && (
                    <ellipse
                      cx={cx}
                      cy={cy + 14}
                      rx={TORII_W * 0.4}
                      ry="12"
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="2.5"
                      strokeDasharray="4 4"
                      className="animate-spin-slow"
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    />
                  )}

                  {/* Moldura de Edição Ativa / Arraste */}
                  {isEditMode && (
                    <rect
                      x={toriiX - 10}
                      y={toriiY - 10}
                      width={TORII_W + 20}
                      height={TORII_H + 54}
                      rx="16"
                      fill={isDraggingThis ? 'rgba(239,68,68,0.22)' : 'none'}
                      stroke="#EF4444"
                      strokeWidth={isDraggingThis ? '3' : '2'}
                      strokeDasharray={isDraggingThis ? 'none' : '5 5'}
                      className={isDraggingThis ? '' : 'animate-spin-slow'}
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    />
                  )}

                  {/* Imagem do Portão Torii Majestoso */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <image
                    href="/images/torii-summit.png"
                    x={toriiX}
                    y={toriiY}
                    width={TORII_W}
                    height={TORII_H}
                    preserveAspectRatio="xMidYMid meet"
                    style={{
                      filter: toriiFilter,
                      transition: 'filter 0.3s ease, transform 0.25s ease',
                    }}
                    className={interactive ? 'group-hover:brightness-110' : ''}
                  />

                  {/* Selo Central no Vão do Portão: Bloqueado vs Concluído */}
                  {node.state === 'locked' && (
                    <g transform={`translate(${cx - 16} ${cy - TORII_H * 0.45})`}>
                      <rect width="32" height="32" rx="10" fill="rgba(14,13,18,0.92)" stroke="#EF4444" strokeWidth="1.5" />
                      <Lock className="w-4 h-4 text-[#EF4444]" x="8" y="8" />
                    </g>
                  )}

                  {node.state === 'completed' && !isEditMode && (
                    <g transform={`translate(${cx - 14} ${cy - TORII_H * 0.44})`}>
                      <circle cx="14" cy="14" r="14" fill="#0d0c0e" stroke="#22c55e" strokeWidth="2" />
                      <path d="M9 14l3 3 7-7" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  )}

                  {/* Cápsula de Identificação do Desafio Final */}
                  <g transform={`translate(${cx - 80} ${cy + 22})`}>
                    <rect
                      width="160"
                      height="28"
                      rx="14"
                      fill="rgba(10,9,14,0.92)"
                      stroke={node.state === 'current' ? '#EF4444' : node.state === 'completed' ? '#22c55e' : '#4a4447'}
                      strokeWidth="1.5"
                      style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.8))' }}
                    />
                    <text
                      x="80"
                      y="18.5"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={node.state === 'locked' ? '#9CA3AF' : '#fff'}
                      letterSpacing="0.02em"
                    >
                      ⛩️ {node.title}
                    </text>
                  </g>

                  {/* Coordenadas e Dica no Modo Edição */}
                  {isEditMode && (
                    <>
                      <g transform={`translate(${cx - 8} ${toriiY - 22})`}>
                        <rect x="0" y="0" width="16" height="16" rx="4" fill="#15161A" stroke="#EF4444" strokeWidth="1" />
                        <path d="M8 2v12M2 8h12" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
                      </g>
                      <text
                        x={cx}
                        y={cy + 64}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="#EF4444"
                        style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.85)', strokeWidth: 3 }}
                      >
                        ({cx}, {cy})
                      </text>
                    </>
                  )}

                  {/* Controles de Configuração e Exclusão no Modo Edição */}
                  {isEditMode && !isDraggingThis && (
                    <g>
                      {nodes.length > 2 && (
                        <g
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNode?.(i);
                          }}
                          className="cursor-pointer group hover:scale-125 transition-transform"
                          style={{ transformOrigin: `${toriiX + TORII_W + 6}px ${toriiY + 10}px` }}
                        >
                          <circle cx={toriiX + TORII_W + 6} cy={toriiY + 10} r="12" fill="#EF4444" stroke="#fff" strokeWidth="1.5" />
                          <line x1={toriiX + TORII_W + 2} y1={toriiY + 6} x2={toriiX + TORII_W + 10} y2={toriiY + 14} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                          <line x1={toriiX + TORII_W + 10} y1={toriiY + 6} x2={toriiX + TORII_W + 2} y2={toriiY + 14} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                        </g>
                      )}

                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditNode?.(i);
                        }}
                        className="cursor-pointer group hover:scale-125 transition-transform"
                        style={{ transformOrigin: `${toriiX - 6}px ${toriiY + 10}px` }}
                      >
                        <circle cx={toriiX - 6} cy={toriiY + 10} r="12" fill="#2563EB" stroke="#fff" strokeWidth="1.5" />
                        <path
                          d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
                          transform={`translate(${toriiX - 13} ${toriiY + 3}) scale(0.6)`}
                          fill="none"
                          stroke="#fff"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    </g>
                  )}
                </g>
              );

              if (isEditMode) {
                return <g key={`node-${node.key}-${i}`}>{toriiBody}</g>;
              }

              return interactive ? (
                <Link key={`node-${node.key}-${i}`} href={node.href} aria-label={`${node.number}. ${node.title}`}>
                  {toriiBody}
                </Link>
              ) : (
                <g key={`node-${node.key}-${i}`} aria-label={`${node.number}. ${node.title} (bloqueado)`}>
                  {toriiBody}
                </g>
              );
            }

            // ==============================================================================
            // NODOS CIRCULARES PADRÃO (Etapas 1 a N-1)
            // ==============================================================================
            const r = R;
            const st = nodeStyle(node.state, false);
            const iconPath = ICONS[node.key] || ICONS.questions;

            const nodeBody = (
              <g
                onPointerDown={isEditMode ? (e) => handlePointerDown(i, e) : undefined}
                onPointerUp={isEditMode ? (e) => handlePointerUp(i, e) : undefined}
                className="transition-transform duration-75 select-none"
                style={{
                  cursor: isEditMode ? (isDraggingThis ? 'grabbing' : 'grab') : interactive ? 'pointer' : 'not-allowed',
                  transformOrigin: `${cx}px ${cy}px`,
                  transform: isDraggingThis ? 'scale(1.15)' : 'scale(1)',
                }}
              >
                {node.state === 'current' && !isEditMode && (
                  <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5484d" strokeWidth="2" className="node-halo" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
                )}

                {/* Indicador visual de Edição Ativa / Arraste */}
                {isEditMode && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 8}
                    fill={isDraggingThis ? 'rgba(239,68,68,0.2)' : 'none'}
                    stroke="#EF4444"
                    strokeWidth={isDraggingThis ? '3' : '2'}
                    strokeDasharray={isDraggingThis ? 'none' : '4 4'}
                    className={isDraggingThis ? '' : 'animate-spin-slow'}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                )}

                <g className="journey-node" style={{ transformBox: 'fill-box', transformOrigin: 'center', filter: isDraggingThis ? 'drop-shadow(0 0 20px #EF4444)' : st.glow }}>
                  <circle cx={cx} cy={cy} r={r} fill={st.fill} stroke={st.stroke} strokeWidth="2" />
                  {node.state === 'completed' && !isEditMode ? (
                    <path d="M-9 0l6 6 12-12" transform={`translate(${cx} ${cy})`} fill="none" stroke={st.icon} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <path
                      d={iconPath}
                      transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`}
                      fill="none"
                      stroke={st.icon}
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>

                {/* Número do nodo precedido */}
                <circle cx={cx + r * 0.72} cy={cy - r * 0.72} r="11" fill="#0d0c0e" stroke={st.stroke} strokeWidth="1" />
                <text x={cx + r * 0.72} y={cy - r * 0.72 + 4.5} textAnchor="middle" fontSize="12" fontWeight="700" fill={st.icon}>
                  {node.number}
                </text>

                {/* Dica de arraste no modo edição */}
                {isEditMode && (
                  <g transform={`translate(${cx - 8} ${cy - r - 22})`}>
                    <rect x="0" y="0" width="16" height="16" rx="4" fill="#15161A" stroke="#EF4444" strokeWidth="1" />
                    <path d="M8 2v12M2 8h12" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                )}

                {/* Título do nodo */}
                <text
                  x={i === 0 ? cx - r : cx}
                  y={cy + r + 26}
                  textAnchor={i === 0 ? 'start' : 'middle'}
                  fontSize="16"
                  fontWeight="600"
                  fill={node.state === 'locked' ? '#b9b3b3' : '#fff'}
                  style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.75)', strokeWidth: 4, strokeLinejoin: 'round' }}
                >
                  {node.title}
                </text>

                {/* Coordenadas atuais no modo edição */}
                {isEditMode && (
                  <text
                    x={i === 0 ? cx - r : cx}
                    y={cy + r + 42}
                    textAnchor={i === 0 ? 'start' : 'middle'}
                    fontSize="11"
                    fontWeight="700"
                    fill="#EF4444"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.85)', strokeWidth: 3 }}
                  >
                    ({cx}, {cy})
                  </text>
                )}

                {/* Controles Diretos no Nodo (Modo Edição Admin) */}
                {isEditMode && !isDraggingThis && (
                  <g>
                    {/* Botão Excluir Nodo (Lixeira Vermelha) */}
                    {nodes.length > 2 && (
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNode?.(i);
                        }}
                        className="cursor-pointer group hover:scale-125 transition-transform"
                        style={{ transformOrigin: `${cx + r * 0.9}px ${cy + r * 0.6}px` }}
                      >
                        <circle cx={cx + r * 0.9} cy={cy + r * 0.6} r="12" fill="#EF4444" stroke="#fff" strokeWidth="1.5" />
                        <line x1={cx + r * 0.9 - 4} y1={cy + r * 0.6 - 4} x2={cx + r * 0.9 + 4} y2={cy + r * 0.6 + 4} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                        <line x1={cx + r * 0.9 + 4} y1={cy + r * 0.6 - 4} x2={cx + r * 0.9 - 4} y2={cy + r * 0.6 + 4} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                      </g>
                    )}

                    {/* Botão Configurar Nodo (Lápis Azul) */}
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditNode?.(i);
                      }}
                      className="cursor-pointer group hover:scale-125 transition-transform"
                      style={{ transformOrigin: `${cx - r * 0.9}px ${cy - r * 0.6}px` }}
                    >
                      <circle cx={cx - r * 0.9} cy={cy - r * 0.6} r="12" fill="#2563EB" stroke="#fff" strokeWidth="1.5" />
                      <path
                        d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
                        transform={`translate(${cx - r * 0.9 - 7} ${cy - r * 0.6 - 7}) scale(0.6)`}
                        fill="none"
                        stroke="#fff"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  </g>
                )}
              </g>
            );

            if (isEditMode) {
              return <g key={`node-${node.key}-${i}`}>{nodeBody}</g>;
            }

            return interactive ? (
              <Link key={`node-${node.key}-${i}`} href={node.href} aria-label={`${node.number}. ${node.title}`}>
                {nodeBody}
              </Link>
            ) : (
              <g key={`node-${node.key}-${i}`} aria-label={`${node.number}. ${node.title} (bloqueado)`}>
                {nodeBody}
              </g>
            );
          })}

          {bonus && (
            <BonusMapNode
              bonus={bonus}
              isEditMode={isEditMode}
              isDragging={draggingTarget === 'bonus'}
              onPointerDown={handleBonusPointerDown}
              onPointerUp={handleBonusPointerUp}
            />
          )}
        </g>
      </svg>

      {/* Mobile: lista vertical com suporte ao modo de edição e selo do Portão Torii */}
      <ol className="journey-list space-y-3">
        {nodes.map((node, i) => {
          const isSummit = i === nodes.length - 1;

          const row = (
            <div
              className={`flex items-center justify-between rounded-[16px] px-4 py-3.5 border backdrop-blur-[12px] ${
                isSummit
                  ? 'border-[#EF4444]/40 bg-gradient-to-r from-[rgba(40,16,20,0.85)] via-[rgba(22,20,24,0.9)] to-[rgba(40,16,20,0.85)] shadow-[0_4px_20px_rgba(239,68,68,0.25)]'
                  : ''
              }`}
              style={
                !isSummit
                  ? {
                      background: node.state === 'current' ? 'linear-gradient(180deg,rgba(60,22,26,.7),rgba(22,20,22,.85))' : 'rgba(16,15,17,.72)',
                      borderColor: node.state === 'current' ? 'rgba(229,72,77,.4)' : 'rgba(255,255,255,.06)',
                    }
                  : undefined
              }
            >
              <div className="flex items-center gap-4">
                {isSummit ? (
                  <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/torii-summit.png"
                      alt="Portão Torii"
                      className="w-full h-full object-contain filter drop-shadow-[0_0_8px_rgba(239,68,68,0.6)]"
                    />
                  </div>
                ) : (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold border shrink-0"
                    style={{ borderColor: nodeStyle(node.state, false).stroke, color: nodeStyle(node.state, false).icon }}
                  >
                    {node.state === 'completed' && !isEditMode ? <Check className="w-5 h-5" /> : node.state === 'locked' && !isEditMode ? <Lock className="w-4 h-4" /> : node.number}
                  </div>
                )}
                <div>
                  <div className="font-semibold text-white flex items-center gap-2">
                    <span>{node.title}</span>
                    {isSummit && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#ff8a8e] font-bold">
                        CUME 頂
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#9CA3AF]">{node.description}</div>
                </div>
              </div>

              {isEditMode && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditNode?.(i);
                    }}
                    className="p-2 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600/40 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {nodes.length > 2 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNode?.(i);
                      }}
                      className="p-2 rounded-lg bg-red-600/20 text-red-400 hover:bg-red-600/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );

          if (isEditMode) {
            return <li key={node.key}>{row}</li>;
          }

          return node.state === 'locked' ? (
            <li key={node.key}>{row}</li>
          ) : (
            <li key={node.key}>
              <Link href={node.href} className="block transition-transform active:scale-[.99]">
                {row}
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
