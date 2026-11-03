'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Trash2, Edit2, Plus, Timer, Sparkles, X, ArrowRight } from 'lucide-react';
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
  const [draggingTarget, setDraggingTarget] = useState<number | null>(null);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef<boolean>(false);

  // Modal Seletor de Desafios do Cume (Portão Torii vs Modo Tempo)
  const [showSummitModal, setShowSummitModal] = useState(false);

  // Calcula os pontos base ou usa as coordenadas personalizadas arrastadas pelo admin
  const defaultAnchors = computePoints(nodes.length);
  const points = nodes.map((n, i) => n.coords || defaultAnchors[i] || [470, 770]);
  const segments = computeSegments(points);

  const summitNode = nodes[nodes.length - 1];
  const isTimeModeUnlocked = summitNode?.state === 'completed';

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

  // Movimento livre de nó com atualização em tempo real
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

    onNodeMove?.(draggingTarget, [x, y]);
  }

  // Finalização do arrasto de nó
  function handlePointerUp(index: number, e: React.PointerEvent) {
    if (draggingTarget !== null) {
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {}
      setDraggingTarget(null);
      // Se não moveu significativamente, tratamos como clique para edição
      if (!hasMovedRef.current) {
        onEditNode?.(index);
      }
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
            <stop offset="1" stopColor="#301417" />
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
        <g>
          {segments.map((d) => (
            <g key={d}>
              {/* Linha externa escura com glow */}
              <path
                d={d}
                stroke="rgba(0,0,0,.65)"
                strokeWidth={isEditMode ? '16' : '14'}
                style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.8))' }}
              />
              {/* Linha tracejada pontilhada vermelha */}
              <path
                d={d}
                stroke={isEditMode ? '#EF4444' : '#e5484d'}
                strokeWidth={isEditMode ? '6' : '5'}
                strokeDasharray="14 14"
                className={isEditMode ? '' : 'journey-dash'}
              />
            </g>
          ))}
        </g>

        {/* Botões '+' intercalados no Modo Edição para inserir novos nós na trilha */}
        {isEditMode && onAddNodeBetween && (
          <g className="pointer-events-auto">
            {segments.map((_, i) => {
              const p1 = points[i];
              const p2 = points[i + 1];
              if (!p1 || !p2) return null;
              const midX = Math.round((p1[0] + p2[0]) / 2);
              const midY = Math.round((p1[1] + p2[1]) / 2);

              return (
                <g
                  key={`add-between-${i}`}
                  transform={`translate(${midX}, ${midY})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddNodeBetween(i);
                  }}
                  className="cursor-pointer group hover:scale-125 transition-transform select-none"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                >
                  <circle
                    r="16"
                    fill="#15161A"
                    stroke="#EF4444"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    className="group-hover:stroke-white transition-colors"
                    style={{ filter: 'drop-shadow(0 0 10px rgba(239,68,68,0.5))' }}
                  />
                  <Plus className="w-4 h-4 text-[#EF4444] group-hover:text-white transition-colors" x="-8" y="-8" strokeWidth={2.5} />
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
                toriiFilter = 'brightness(0.42) contrast(0.88) saturate(0.35) drop-shadow(0 4px 10px rgba(0,0,0,0.85))';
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
                    cursor: isEditMode ? (isDraggingThis ? 'grabbing' : 'grab') : 'pointer',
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

                  {/* Imagem do Portão Torii Sagrado (Vão limpo e majestoso) */}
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
                    className={!isEditMode ? 'group-hover:brightness-110' : ''}
                  />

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

              // Ao clicar no Portão Torii (em modo normal), abre o Seletor de Desafios do Cume
              return (
                <g
                  key={`node-${node.key}-${i}`}
                  onClick={() => setShowSummitModal(true)}
                  className="cursor-pointer group focus:outline-none"
                  role="button"
                  tabIndex={0}
                  aria-label="Abrir Desafios do Cume (Portão Torii)"
                >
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
                {/* Halo de edição do nó */}
                {isEditMode && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 8}
                    fill={isDraggingThis ? 'rgba(239,68,68,0.25)' : 'none'}
                    stroke="#EF4444"
                    strokeWidth={isDraggingThis ? '2.5' : '1.5'}
                    strokeDasharray={isDraggingThis ? 'none' : '4 4'}
                    className={isDraggingThis ? '' : 'animate-spin-slow'}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                )}

                {/* Halo pulsante do nó ativo atual */}
                {node.state === 'current' && !isEditMode && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 6}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    className="animate-spin-slow"
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                )}

                {/* Círculo base do nó */}
                <g
                  className="journey-node"
                  style={{
                    transformBox: 'fill-box',
                    transformOrigin: 'center',
                    filter: isDraggingThis ? 'drop-shadow(0 0 20px #EF4444)' : st.glow,
                  }}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={isEditMode ? 'url(#nodeCurrent)' : st.fill}
                    stroke={isEditMode ? '#EF4444' : st.stroke}
                    strokeWidth="2"
                  />

                  {/* Ícone interno ou número da etapa */}
                  {node.state === 'completed' && !isEditMode ? (
                    <path
                      d="M-7 0l4 4 10-10"
                      transform={`translate(${cx} ${cy})`}
                      fill="none"
                      stroke={st.icon}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : node.state === 'locked' && !isEditMode ? (
                    <g transform={`translate(${cx - 9} ${cy - 9})`}>
                      <rect x="2" y="7" width="14" height="10" rx="2" fill="none" stroke={st.icon} strokeWidth="1.8" />
                      <path d="M5 7V4.5a4 4 0 0 1 8 0V7" fill="none" stroke={st.icon} strokeWidth="1.8" />
                    </g>
                  ) : (
                    <path
                      d={iconPath}
                      transform={`translate(${cx - 12} ${cy - 12}) scale(1)`}
                      fill="none"
                      stroke={isEditMode ? '#fff' : st.icon}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>

                {/* Badge do número da etapa */}
                <g transform={`translate(${cx + r - 10} ${cy - r + 4})`}>
                  <circle cx="9" cy="9" r="9" fill="#15161A" stroke={isEditMode ? '#EF4444' : st.stroke} strokeWidth="1.5" />
                  <text
                    x="9"
                    y="12.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="bold"
                    fill={isEditMode ? '#EF4444' : st.icon}
                  >
                    {node.number}
                  </text>
                </g>

                {/* Rótulo do nó */}
                <text
                  x={cx}
                  y={cy + r + 18}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="600"
                  fill={isEditMode ? '#fff' : node.state === 'locked' ? '#8e898a' : '#fff'}
                  letterSpacing="0.01em"
                  style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.85)', strokeWidth: 3 }}
                >
                  {node.title}
                </text>

                {/* Coordenadas e Dica no Modo Edição */}
                {isEditMode && (
                  <>
                    <g transform={`translate(${cx - 7} ${cy - r - 22})`}>
                      <rect x="0" y="0" width="14" height="14" rx="3" fill="#15161A" stroke="#EF4444" strokeWidth="1" />
                      <path d="M7 2v10M2 7h10" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
                    </g>
                    <text
                      x={cx}
                      y={cy + r + 33}
                      textAnchor="middle"
                      fontSize="10"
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
                        style={{ transformOrigin: `${cx + r + 6}px ${cy - 12}px` }}
                      >
                        <circle cx={cx + r + 6} cy={cy - 12} r="10" fill="#EF4444" stroke="#fff" strokeWidth="1.5" />
                        <line x1={cx + r + 3} y1={cy - 15} x2={cx + r + 9} y2={cy - 9} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
                        <line x1={cx + r + 9} y1={cy - 15} x2={cx + r + 3} y2={cy - 9} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
                      </g>
                    )}

                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditNode?.(i);
                      }}
                      className="cursor-pointer group hover:scale-125 transition-transform"
                      style={{ transformOrigin: `${cx - r - 6}px ${cy - 12}px` }}
                    >
                      <circle cx={cx - r - 6} cy={cy - 12} r="10" fill="#2563EB" stroke="#fff" strokeWidth="1.5" />
                      <path
                        d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
                        transform={`translate(${cx - r - 12} ${cy - 18}) scale(0.5)`}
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
                  ? 'border-[#EF4444]/40 bg-gradient-to-r from-[rgba(40,16,20,0.85)] via-[rgba(22,20,24,0.9)] to-[rgba(40,16,20,0.85)] shadow-[0_4px_20px_rgba(239,68,68,0.25)] hover:border-[#EF4444]/70'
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

          // No mobile, clicar no Cume também abre o Seletor de Desafios do Cume
          if (isSummit) {
            return (
              <li key={node.key}>
                <button
                  type="button"
                  onClick={() => setShowSummitModal(true)}
                  className="w-full text-left block transition-transform active:scale-[.99] focus:outline-none"
                >
                  {row}
                </button>
              </li>
            );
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

      {/* ============================================================================== */}
      {/* SELETOR MODERNO DE DESAFIOS DO CUME (DESAFIO FINAL VS MODO TEMPO)             */}
      {/* ============================================================================== */}
      {showSummitModal && summitNode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto"
          onClick={() => setShowSummitModal(false)}
        >
          <div
            className="bg-[#0e0d13]/95 border border-white/[0.12] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.95),0_0_50px_rgba(239,68,68,0.2)] relative overflow-hidden animate-in zoom-in-95 duration-200 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Luz ambiente carmesim no topo do modal */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-[#EF4444]/30 to-transparent blur-3xl pointer-events-none" />

            {/* Botão Fechar */}
            <button
              onClick={() => setShowSummitModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Cabeçalho */}
            <div className="text-center mb-6 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#ff8a8e] text-xs font-bold uppercase tracking-wider mb-2.5">
                <span>⛩️</span>
                <span>Cume do Monte Fuji • 頂</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Desafios do Cume
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-neutral-400 max-w-sm mx-auto">
                Escolha o modo de desafio para testar sua maestria antes de avançar para a próxima etapa.
              </p>
            </div>

            {/* Lista com as 2 Opções */}
            <div className="space-y-4 relative z-10">
              {/* 1. DESAFIO FINAL */}
              {summitNode.state === 'locked' ? (
                <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/60 border border-white/5 opacity-70">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-white/5 flex items-center justify-center shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/torii-summit.png"
                        alt="Portão Torii"
                        className="w-8 h-8 object-contain grayscale opacity-50"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-white text-base">Desafio Final</h4>
                        <span className="text-[10px] font-bold text-neutral-400 bg-neutral-900 border border-white/10 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <Lock className="w-3 h-3 text-neutral-500" />
                          Bloqueado
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">
                        Conclusão do módulo • Teste completo para validar seu aprendizado.
                      </p>
                      <div className="mt-3 text-xs text-red-400/90 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-xl flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Complete as etapas 1 a {nodes.length - 1} da trilha para desbloquear.</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-red-950/40 via-[#181216] to-red-950/30 border border-red-500/30 hover:border-red-500/60 shadow-[0_4px_20px_rgba(239,68,68,0.15)] transition-all">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-red-900/50 to-neutral-900 border border-red-500/40 flex items-center justify-center shrink-0 shadow-lg shadow-red-950/50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/torii-summit.png"
                        alt="Portão Torii"
                        className="w-9 h-9 object-contain filter drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-white text-base">Desafio Final</h4>
                        {summitNode.state === 'completed' ? (
                          <span className="text-[10px] font-bold text-green-400 bg-green-500/15 border border-green-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            Concluído
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#ff8a8e] bg-red-500/20 border border-red-500/40 px-2.5 py-0.5 rounded-full animate-pulse">
                            Disponível
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-300 mt-1">
                        Conclusão do módulo • Teste completo de conhecimento para finalizar a etapa e avançar na jornada.
                      </p>
                      <div className="mt-3.5">
                        <Link
                          href={summitNode.href}
                          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-white text-xs font-bold shadow-lg shadow-[#EF4444]/30 hover:shadow-[#EF4444]/50 transition-all hover:scale-[1.01] active:scale-[0.99]"
                        >
                          <span>{summitNode.state === 'completed' ? 'Refazer Desafio Final' : 'Iniciar Desafio Final'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. MODO TEMPO (MODO EXTRA - SÓ ATIVO QUANDO SUMMIT ESTIVER COMPLETED) */}
              {isTimeModeUnlocked ? (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-950/40 via-[#1a1612] to-amber-950/30 border border-amber-500/40 hover:border-amber-500/70 shadow-[0_4px_20px_rgba(245,158,11,0.15)] transition-all">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-900/60 to-neutral-900 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-lg shadow-amber-950/50">
                      <Timer className="w-6 h-6 text-amber-400 animate-pulse" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-white text-base">Modo Tempo</h4>
                        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Modo Extra
                        </span>
                      </div>
                      <p className="text-xs text-neutral-300 mt-1">
                        Contra o relógio • Responda o máximo em 60 segundos sem errar. Pontuação registrada no ranking mundial!
                      </p>
                      <div className="mt-3.5">
                        <Link
                          href={bonus?.href || '#'}
                          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black text-xs font-bold shadow-lg shadow-amber-500/25 hover:shadow-amber-500/40 transition-all hover:scale-[1.01] active:scale-[0.99]"
                        >
                          <Timer className="w-4 h-4" />
                          <span>Iniciar Modo Tempo (60s)</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/40 border border-white/5 opacity-65">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-neutral-900/80 border border-white/5 flex items-center justify-center shrink-0">
                      <Timer className="w-6 h-6 text-neutral-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-neutral-400 text-base">Modo Tempo</h4>
                        <span className="text-[10px] font-bold text-neutral-500 bg-neutral-900 border border-white/5 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <Lock className="w-3 h-3 text-neutral-500" />
                          Requer Conclusão
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">
                        Speedrun de 60 segundos com pontuação no ranking geral.
                      </p>
                      <div className="mt-3 text-xs text-amber-400/80 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Disponível exclusivamente após a conclusão do Desafio Final deste módulo.</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
