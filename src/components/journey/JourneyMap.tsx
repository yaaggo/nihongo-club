'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Trash2, Edit2, Plus, Timer, Play, Zap } from 'lucide-react';
import { JourneyStep, StepState, DEFAULT_ANCHORS } from '@/lib/journey/steps';
import { FUJI_SUMMIT, JOURNEY_CANVAS_HEIGHT, JOURNEY_CANVAS_WIDTH, JOURNEY_MOBILE_HEIGHT, JOURNEY_MOBILE_WIDTH, MOBILE_ANCHORS } from '@/lib/journey/geometry';

export interface JourneyNode extends JourneyStep {
  state: StepState;
  href: string;
  /** Pontos de ranking (RP) que a etapa rende; aparece ao passar o mouse sobre o nó. */
  rp?: number;
}

const ICONS: Record<string, string> = {
  learn: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  questions: 'M4 5h16v11H9l-5 4zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4M12 14.8v.2',
  writing: 'M16 3l5 5L8 21H3v-5zM13 6l5 5',
  writing_free: 'M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-1.5',
  romaji: 'M7 7h11l-3-3M17 17H6l3 3M4 12h16',
  audio_pure: 'M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07',
  audio_romaji: 'M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07',
  words_speedrun: 'M12 8v4l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  words: 'M5 21V4M5 4h13l-2 4 2 4H5',
  summit: 'M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z',
};

// Coordenadas base do design (canvas 1672x941): o caminho sobe de baixo-esquerda até o topo do Fuji.
const CANVAS_W = JOURNEY_CANVAS_WIDTH;
const CANVAS_H = JOURNEY_CANVAS_HEIGHT;
const ANCHORS = DEFAULT_ANCHORS;

export function computePoints(count: number, anchors: Array<[number, number]> = ANCHORS): Array<[number, number]> {
  const ANCHORS = anchors;
  if (count <= 1) return [ANCHORS[0]];
  if (count === ANCHORS.length) return ANCHORS;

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
const TIMED_R = 26;
const TIMER_ICON = 'M10 2h4M12 6v2M19 7l1-1M12 11v4l2 1M20 15a8 8 0 1 1-16 0 8 8 0 0 1 16 0';
// A etapa de velocidade (palavras contra o tempo) ganha um raio, para não parecer outro Quiz.
const BOLT_ICON = 'M13 2L4 14h7l-1 8 9-12h-7z';
export const nodeTooltip = (node: Pick<JourneyNode, 'title' | 'rp'>) => node.rp ? `${node.title} · +${node.rp} RP` : node.title;

// Exercise-backed stops use the duration stopwatch; the final keeps its landmark.
function isTimedStep(node: JourneyNode) {
  return !['learn', 'writing', 'words', 'summit'].includes(node.key) && Boolean(node.exerciseId);
}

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
}: JourneyMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingTarget, setDraggingTarget] = useState<number | null>(null);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef<boolean>(false);

  // Popover Contextual Minimalista no clique do mouse
  const [nodeMenu, setNodeMenu] = useState<JourneyNode | null>(null);
  const [menuAnchor, setMenuAnchor] = useState({ x: 12, y: 12 });
  const [menuPosition, setMenuPosition] = useState({ left: 12, top: 12 });
  const menuRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!nodeMenu || !menuRef.current) return;
    const position = () => {
      const rect = menuRef.current!.getBoundingClientRect();
      const left = menuAnchor.x + 8 + rect.width > window.innerWidth - 12 ? menuAnchor.x - rect.width - 8 : menuAnchor.x + 8;
      const top = menuAnchor.y + 10 + rect.height > window.innerHeight - 12 ? menuAnchor.y - rect.height - 10 : menuAnchor.y + 10;
      setMenuPosition({ left: Math.max(12, Math.min(left, window.innerWidth - rect.width - 12)), top: Math.max(12, Math.min(top, window.innerHeight - rect.height - 12)) });
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [nodeMenu, menuAnchor]);
  useEffect(() => {
    if (!nodeMenu) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    (menuRef.current?.querySelector<HTMLElement>('a[href], button') ?? menuRef.current)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNodeMenu(null);
      if (event.key === 'Tab') {
        const items = menuRef.current?.querySelectorAll<HTMLElement>('button, a[href]');
        if (!items?.length) { event.preventDefault(); return; }
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previousFocus?.focus(); };
  }, [nodeMenu]);
  const [isToriiHovered, setIsToriiHovered] = useState(false);

  // Calcula os pontos base ou usa as coordenadas personalizadas arrastadas pelo admin
  const defaultAnchors = computePoints(nodes.length);
  // The final gate belongs to the landscape, regardless of old saved positions.
  const points = nodes.map((n, i) => i === nodes.length - 1 ? FUJI_SUMMIT : n.coords || defaultAnchors[i] || [470, 770]);
  const segments = computeSegments(points);
  // Celular em pé: caminho próprio sobre a arte vertical, em curvas suaves de baixo para cima.
  const mobilePoints = computePoints(nodes.length, MOBILE_ANCHORS);
  const mobileSegments = mobilePoints.slice(0, -1).map((p, i) => {
    const q = mobilePoints[i + 1], mid = Math.round((p[1] + q[1]) / 2);
    return `M${p[0]} ${p[1]} C${p[0]} ${mid} ${q[0]} ${mid} ${q[0]} ${q[1]}`;
  });

  const summitNode = nodes[nodes.length - 1];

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
    if (draggingTarget === nodes.length - 1) return;
    const dxTotal = Math.abs(e.clientX - (dragStartPos.current?.x ?? e.clientX));
    const dyTotal = Math.abs(e.clientY - (dragStartPos.current?.y ?? e.clientY));
    if (dxTotal > 3 || dyTotal > 3) {
      hasMovedRef.current = true;
    }

    const matrix = svgRef.current.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const x = Math.max(80, Math.min(CANVAS_W - 80, Math.round(point.x)));
    const y = Math.max(80, Math.min(CANVAS_H - 80, Math.round(point.y)));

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

  function handleToriiClick(e: React.MouseEvent) {
    if (isEditMode || !summitNode) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuAnchor(e.detail ? { x: e.clientX, y: e.clientY } : { x: rect.right, y: rect.bottom });
    setNodeMenu(summitNode);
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
              const TORII_W = 180;
              const TORII_H = 120;
              const toriiX = cx - TORII_W / 2;
              const toriiY = cy - TORII_H;

              // Filtros e iluminação de acordo com o estado do Desafio (com reação leve no hover)
              let toriiFilter = 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))';
              if (node.state === 'locked') {
                toriiFilter = isToriiHovered && !isEditMode
                  ? 'brightness(0.55) contrast(0.92) saturate(0.5) drop-shadow(0 0 16px rgba(239,68,68,0.35)) drop-shadow(0 6px 14px rgba(0,0,0,0.9))'
                  : 'brightness(0.42) contrast(0.88) saturate(0.35) drop-shadow(0 4px 10px rgba(0,0,0,0.85))';
              } else if (node.state === 'current') {
                if (isDraggingThis) {
                  toriiFilter = 'drop-shadow(0 0 25px #EF4444) brightness(1.1)';
                } else if (isToriiHovered && !isEditMode) {
                  toriiFilter = 'drop-shadow(0 0 32px rgba(239,68,68,0.95)) drop-shadow(0 0 14px rgba(255,100,100,0.8)) drop-shadow(0 6px 18px rgba(0,0,0,0.9)) brightness(1.1)';
                } else {
                  toriiFilter = 'drop-shadow(0 0 22px rgba(239,68,68,0.75)) drop-shadow(0 4px 14px rgba(0,0,0,0.8)) brightness(1.05)';
                }
              } else if (node.state === 'completed') {
                if (isToriiHovered && !isEditMode) {
                  toriiFilter = 'drop-shadow(0 0 28px rgba(239,68,68,0.85)) drop-shadow(0 0 45px rgba(234,179,8,0.55)) drop-shadow(0 6px 20px rgba(0,0,0,0.9)) brightness(1.12)';
                } else {
                  toriiFilter = 'drop-shadow(0 0 20px rgba(239,68,68,0.6)) drop-shadow(0 0 35px rgba(234,179,8,0.35)) brightness(1.05)';
                }
              }

              const toriiBody = (
                <g
                  onPointerDown={isEditMode ? (e) => handlePointerDown(i, e) : undefined}
                  onPointerUp={isEditMode ? (e) => handlePointerUp(i, e) : undefined}
                  onMouseEnter={() => !isEditMode && setIsToriiHovered(true)}
                  onMouseLeave={() => !isEditMode && setIsToriiHovered(false)}
                  className="select-none group"
                  style={{
                    cursor: isEditMode ? (isDraggingThis ? 'grabbing' : 'grab') : 'pointer',
                    transformOrigin: `${cx}px ${cy}px`,
                    transform: isDraggingThis
                      ? 'scale(1.12)'
                      : isToriiHovered && !isEditMode
                        ? 'scale(1.04)'
                        : 'scale(1)',
                    transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), filter 0.25s ease',
                  }}
                >
                  {/* Sombra de Contato Suave na Base de Pedras com Reação ao Hover */}
                  <ellipse
                    cx={cx}
                    cy={cy + 2}
                    rx={TORII_W * (isToriiHovered && !isEditMode ? 0.46 : 0.44)}
                    ry={isToriiHovered && !isEditMode ? '16' : '15'}
                    fill="url(#toriiBaseShadow)"
                    style={{ transition: 'all 0.25s ease' }}
                  />

                  {/* Halo do Portão no Modo Current */}
                  {node.state === 'current' && !isEditMode && (
                    <ellipse
                      cx={cx}
                      cy={cy + 1}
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

                  {/* Imagem do Portão Torii Sagrado (Vão limpo e majestoso sem caixa preta ou cadeado visual feio) */}
                  <image
                    href="/images/torii-summit.webp"
                    x={toriiX}
                    y={toriiY}
                    width={TORII_W}
                    height={TORII_H}
                    preserveAspectRatio="xMidYMid meet"
                    style={{
                      filter: toriiFilter,
                      transition: 'filter 0.3s ease, transform 0.25s ease',
                    }}
                    className={!isEditMode ? 'hover:brightness-110' : ''}
                  />
                  {/* Lanternas de Pedra Iluminadas com Efeito Pulsante (Quando Ativo/Concluído) */}
                  {node.state !== 'locked' && (
                    <>
                      {/* Lanterna Esquerda */}
                      <circle
                        cx={toriiX + TORII_W * 0.23}
                        cy={toriiY + TORII_H * 0.675}
                        r={TORII_W * (isToriiHovered ? 0.13 : 0.11)}
                        fill="url(#toriiLanternGlow)"
                        className="animate-pulse"
                        style={{ animationDuration: '2.5s', transition: 'r 0.25s ease' }}
                      />
                      {/* Lanterna Direita */}
                      <circle
                        cx={toriiX + TORII_W * 0.77}
                        cy={toriiY + TORII_H * 0.675}
                        r={TORII_W * (isToriiHovered ? 0.13 : 0.11)}
                        fill="url(#toriiLanternGlow)"
                        className="animate-pulse"
                        style={{ animationDuration: '2.5s', animationDelay: '0.4s', transition: 'r 0.25s ease' }}
                      />
                    </>
                  )}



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

              // Ao clicar no Portão Torii (em modo normal), abre o seletor minimalista no clique
              return (
                <g
                  key={`node-${node.key}-${i}`}
                  onClick={(e) => handleToriiClick(e)}
                  className="cursor-pointer group focus:outline-none"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const rect = e.currentTarget.getBoundingClientRect(); setMenuAnchor({ x: rect.right, y: rect.bottom }); setNodeMenu(node); } }}
                  aria-label="Abrir opções do cume (Portão Torii)"
                >
                  {toriiBody}
                </g>
              );
            }

            // ==============================================================================
            // NODOS CIRCULARES PADRÃO (Etapas 1 a N-1)
            // ==============================================================================
            const timed = isTimedStep(node);
            const r = timed ? TIMED_R : R;
            const st = nodeStyle(node.state, false);
            const iconPath = node.key === 'words_speedrun' ? BOLT_ICON : timed ? TIMER_ICON : ICONS[node.key] || ICONS.questions;

            const nodeBody = (
              <g
                data-journey-kind={timed ? 'timed' : 'content'}
                onPointerDown={isEditMode ? (e) => handlePointerDown(i, e) : undefined}
                onPointerUp={isEditMode ? (e) => handlePointerUp(i, e) : undefined}
                className="transition-transform duration-75 select-none"
                style={{
                  cursor: isEditMode ? (isDraggingThis ? 'grabbing' : 'grab') : interactive ? 'pointer' : 'not-allowed',
                  transformOrigin: `${cx}px ${cy}px`,
                  transform: isDraggingThis ? 'scale(1.15)' : 'scale(1)',
                }}
              >
                <title>{nodeTooltip(node)}</title>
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
                  <circle cx={cx} cy={cy} r={R} fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={isEditMode ? 'url(#nodeCurrent)' : st.fill}
                    stroke={isEditMode ? '#EF4444' : st.stroke}
                    strokeWidth="2"
                  />

                  {/* Ícone interno ou número da etapa */}
                  {node.key === 'words' ? (
                    <text x={cx} y={cy} dy=".35em" textAnchor="middle" fontSize="29" className="font-serif-jp" fill={isEditMode ? '#fff' : st.icon}>語</text>
                  ) : !timed && node.state === 'completed' && !isEditMode ? (
                    <path
                      d="M-7 0l4 4 10-10"
                      transform={`translate(${cx} ${cy})`}
                      fill="none"
                      stroke={st.icon}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : !timed && node.state === 'locked' && !isEditMode ? (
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
                  y={cy + r + 22}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="600"
                  fill={isEditMode ? '#fff' : node.state === 'locked' ? '#8e898a' : '#fff'}
                  letterSpacing="0.01em"
                  style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.85)', strokeWidth: 4 }}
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
              <Link key={`node-${node.key}-${i}`} href={node.href} aria-label={`${node.number}. ${nodeTooltip(node)}`}>
                {nodeBody}
              </Link>
            ) : (
              <g key={`node-${node.key}-${i}`} aria-label={`${node.number}. ${nodeTooltip(node)} (bloqueado)`}>
                {nodeBody}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Celular em pé: arte vertical de fundo e caminho próprio (some no computador e nos demais tamanhos) */}
      {!isEditMode && (
        <svg
          viewBox={`0 0 ${JOURNEY_MOBILE_WIDTH} ${JOURNEY_MOBILE_HEIGHT}`}
          preserveAspectRatio="xMidYMid slice"
          className="journey-mobile fixed inset-0 w-full h-full z-[8] pointer-events-none select-none"
          fill="none"
          strokeLinecap="round"
          role="group"
          aria-label="Caminho até o topo do Monte Fuji"
        >
          <defs>
            <linearGradient id="mNodeCurrent" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0484d" /><stop offset="1" stopColor="#8f272b" /></linearGradient>
            <linearGradient id="mNodeDone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5a2024" /><stop offset="1" stopColor="#301417" /></linearGradient>
            <linearGradient id="mNodeLocked" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1e1c1f" /><stop offset="1" stopColor="#100f11" /></linearGradient>
            <radialGradient id="mSummitGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#ff4d4f" stopOpacity="0.7" /><stop offset="100%" stopColor="#801518" stopOpacity="0" /></radialGradient>
          </defs>
          <image href="/images/journey-mobile.webp" x="0" y="0" width={JOURNEY_MOBILE_WIDTH} height={JOURNEY_MOBILE_HEIGHT} preserveAspectRatio="none" />
          <g>
            {mobileSegments.map((d) => (
              <g key={d}>
                <path d={d} stroke="rgba(0,0,0,.6)" strokeWidth="26" style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.8))' }} />
                <path d={d} stroke="#e5484d" strokeWidth="9" strokeDasharray="22 22" className="journey-dash" />
              </g>
            ))}
          </g>
          <g>
            {nodes.map((node, i) => {
              const [cx, cy] = mobilePoints[i];
              const isSummit = i === nodes.length - 1;
              // O rótulo do cume fica à esquerda do portão, para não bater no nó da etapa de baixo.
              const labelX = isSummit ? cx - 135 : cx;
              const labelY = isSummit ? cy + 12 : cy + 96;
              const anchor = isSummit ? 'end' : 'middle';
              const label = (
                <>
                  <text x={labelX} y={labelY} textAnchor={anchor} fontSize="34" fontWeight="700" fill={node.state === 'locked' && !isSummit ? '#b9b3b5' : '#fff'} style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.9)', strokeWidth: 8 }}>{node.title}</text>
                </>
              );
              if (isSummit) {
                return (
                  <g key={`m-${node.key}-${i}`} role="button" tabIndex={0} aria-label="Abrir opções do cume (Portão Torii)" style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                    onClick={(e) => handleToriiClick(e)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const rect = e.currentTarget.getBoundingClientRect(); setMenuAnchor({ x: rect.right, y: rect.bottom }); setNodeMenu(node); } }}>
                    <circle cx={cx} cy={cy} r="150" fill="url(#mSummitGlow)" />
                    <image href="/images/torii-summit.webp" x={cx - 150} y={cy - 130} width="300" height="200" preserveAspectRatio="xMidYMid meet" />
                    {label}
                  </g>
                );
              }
              const timed = isTimedStep(node);
              const r = timed ? 42 : 50;
              const st = nodeStyle(node.state, false);
              const interactive = node.state !== 'locked';
              const iconPath = node.key === 'words_speedrun' ? BOLT_ICON : timed ? TIMER_ICON : ICONS[node.key] || ICONS.questions;
              const scale = timed ? 1.55 : 1.8;
              const body = (
                <g style={{ pointerEvents: 'auto', cursor: interactive ? 'pointer' : 'not-allowed' }}>
                  <title>{nodeTooltip(node)}</title>
                  <circle cx={cx} cy={cy} r={r + 24} fill="transparent" />
                  {node.state === 'current' && <circle cx={cx} cy={cy} r={r + 12} fill="none" stroke="#EF4444" strokeWidth="4" strokeDasharray="9 9" className="animate-spin-slow" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />}
                  <circle cx={cx} cy={cy} r={r} fill={st.fill.replace('url(#node', 'url(#mNode')} stroke={st.stroke} strokeWidth="4" style={{ filter: st.glow }} />
                  {node.key === 'words' ? (
                    <text x={cx} y={cy} dy=".35em" textAnchor="middle" fontSize="56" className="font-serif-jp" fill={st.icon}>語</text>
                  ) : !timed && node.state === 'completed' ? (
                    <path d="M-14 0l8 8 20-20" transform={`translate(${cx} ${cy})`} stroke={st.icon} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  ) : !timed && node.state === 'locked' ? (
                    <g transform={`translate(${cx - 18} ${cy - 20})`}>
                      <rect x="2" y="14" width="30" height="22" rx="4" stroke={st.icon} strokeWidth="3.6" />
                      <path d="M9 14V9a8 8 0 0 1 16 0v5" stroke={st.icon} strokeWidth="3.6" />
                    </g>
                  ) : (
                    <path d={iconPath} transform={`translate(${cx - 12 * scale} ${cy - 12 * scale}) scale(${scale})`} stroke={st.icon} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  )}
                  <g transform={`translate(${cx + r - 16} ${cy - r - 4})`}>
                    <circle cx="18" cy="18" r="18" fill="#15161A" stroke={st.stroke} strokeWidth="3" />
                    <text x="18" y="25" textAnchor="middle" fontSize="20" fontWeight="bold" fill={st.icon}>{node.number}</text>
                  </g>
                  {label}
                </g>
              );
              return interactive ? (
                <Link key={`m-${node.key}-${i}`} href={node.href} aria-label={`${node.number}. ${nodeTooltip(node)}`}>{body}</Link>
              ) : (
                <g key={`m-${node.key}-${i}`} aria-label={`${node.number}. ${nodeTooltip(node)} (bloqueado)`}>{body}</g>
              );
            })}
          </g>
        </svg>
      )}

      {/* Mobile: lista vertical com suporte ao modo de edição e selo do Portão Torii */}
      <ol className="journey-list space-y-3">
        {nodes.map((node, i) => {
          const isSummit = i === nodes.length - 1;
          const timed = !isSummit && isTimedStep(node);

          const row = (
            <div
              data-journey-kind={timed ? 'timed' : isSummit ? 'summit' : 'content'}
              className={`flex items-center justify-between rounded-[16px] px-4 ${timed ? 'w-[90%] mx-auto py-2.5' : 'py-3.5'} border backdrop-blur-[12px] transition-all duration-200 group ${
                isSummit
                  ? 'border-[#EF4444]/40 bg-gradient-to-r from-[rgba(40,16,20,0.85)] via-[rgba(22,20,24,0.9)] to-[rgba(40,16,20,0.85)] shadow-[0_4px_20px_rgba(239,68,68,0.25)] hover:border-[#EF4444]/80 hover:shadow-[0_6px_25px_rgba(239,68,68,0.4)] hover:scale-[1.015] hover:-translate-y-0.5'
                  : 'hover:border-white/20 hover:bg-white/[0.04]'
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
                  <div className="relative w-11 h-11 shrink-0 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/torii-summit.webp"
                      alt="Portão Torii"
                      className="w-full h-full object-contain filter drop-shadow-[0_0_8px_rgba(239,68,68,0.6)] group-hover:drop-shadow-[0_0_14px_rgba(239,68,68,0.95)] transition-all duration-200"
                    />
                  </div>
                ) : (
                  <div
                    className={`${timed ? 'w-8 h-8' : 'w-10 h-10'} rounded-full flex items-center justify-center text-sm font-semibold border shrink-0`}
                    style={{ borderColor: nodeStyle(node.state, false).stroke, color: nodeStyle(node.state, false).icon }}
                  >
                    {node.key === 'words_speedrun' ? <Zap className="w-5 h-5" aria-label="Exercício de velocidade"/> : timed ? <Timer className="w-5 h-5" aria-label="Exercício com cronômetro"/> : node.key === 'words' ? <span className="font-serif-jp text-2xl" aria-hidden="true">語</span> : node.state === 'completed' && !isEditMode ? <Check className="w-5 h-5" /> : node.state === 'locked' && !isEditMode ? <Lock className="w-4 h-4" /> : node.number}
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

          // No mobile, clicar no Cume também abre o seletor minimalista na posição do toque
          if (isSummit) {
            return (
              <li key={node.key}>
                <button
                  type="button"
                  onClick={(e) => handleToriiClick(e)}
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

      {nodeMenu && (
        <div className="fixed inset-0 z-[100] pointer-events-auto">
          <button type="button" tabIndex={-1} aria-label="Fechar opções" className="absolute inset-0 cursor-default" onClick={() => setNodeMenu(null)}/>
          <div ref={menuRef} role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby="activity-menu-title" style={menuPosition} className="fixed w-[272px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl border border-white/10 bg-[#151619]/95 backdrop-blur-md p-2 shadow-2xl outline-none">
            <h2 id="activity-menu-title" className="sr-only">{nodeMenu.title}</h2>
            {nodeMenu.state !== 'locked' ? <Link href={nodeMenu.href} onClick={() => setNodeMenu(null)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white hover:bg-white/5"><Play size={16} className="text-[#e5484d]"/>Exercício final</Link> : <div aria-disabled="true" title="Conclua as atividades anteriores para jogar." className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/40"><Lock size={16}/>Exercício final</div>}
            {bonus && <>
              <div className="h-px bg-white/5 my-1"/>
              {bonus.unlocked ? <Link href={bonus.href} onClick={() => setNodeMenu(null)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white hover:bg-amber-400/5"><Timer size={16} className="text-amber-400"/>Modo Tempo<span className="ml-auto text-xs text-amber-400">60s</span></Link> : <div aria-disabled="true" title="Conclua o desafio final para jogar o Modo Tempo." className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/40"><Lock size={16}/>Modo Tempo<span className="ml-auto text-xs">60s</span></div>}
            </>}
          </div>
        </div>
      )}
    </>
  );
}
