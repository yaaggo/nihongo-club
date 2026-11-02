'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Eraser, Eye, EyeOff, Redo2, Trash2, Undo2, PenLine, Check } from 'lucide-react';
import { Character } from '@/types';
import type { WritingDrawing } from '@/lib/db';
import { Point, strokeToPath } from '@/lib/writing/brush';
import {
  History,
  Stroke,
  addStroke,
  clearAll,
  createHistory,
  eraseStroke,
  redo,
  undo,
} from '@/lib/writing/history';
import { strokeHitsPoint } from '@/lib/writing/hit';
import { SVG_SIZE, buildSvg, extractPaths, pathToPoints } from '@/lib/writing/svg';

interface WritingPracticeProps {
  moduleId: string;
  stageSlug: string;
  characters: Character[];
  initial: WritingDrawing[];
}

type Tool = 'brush' | 'eraser';

const ERASER_RADIUS = 10;

function required(c: Character) {
  return c.stroke_count ?? 1;
}

function strokePath(s: Stroke) {
  return s.d ?? strokeToPath(s.points);
}

function historyFromSvg(svg: string): History {
  const paths = extractPaths(svg) ?? [];
  let h = createHistory();
  paths.forEach((d, i) => {
    h = addStroke(h, { id: `saved-${i}`, points: pathToPoints(d), d });
  });
  return { ...h, past: [], future: [] };
}

function readDraft(key: string): History | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const strokes = JSON.parse(raw) as Stroke[];
    if (!Array.isArray(strokes)) return null;
    let h = createHistory();
    for (const s of strokes) h = addStroke(h, s);
    return { ...h, past: [], future: [] };
  } catch {
    return null;
  }
}

function writeDraft(key: string, strokes: Stroke[]) {
  try {
    const light = strokes.map((s) => ({
      id: s.id,
      d: s.d,
      points: s.points.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })),
    }));
    window.localStorage.setItem(key, JSON.stringify(light));
  } catch {
    // armazenamento indisponível: o servidor continua sendo a fonte de verdade
  }
}

export function WritingPractice({ moduleId, stageSlug, characters, initial }: WritingPracticeProps) {
  const router = useRouter();
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;

  const [confirmed, setConfirmed] = useState<Set<string>>(() => {
    const set = new Set<string>();
    for (const d of initial) {
      const c = characters.find((ch) => ch.id === d.character_id);
      if (c && d.stroke_count >= required(c)) set.add(c.id);
    }
    return set;
  });

  const [histories, setHistories] = useState<Record<string, History>>(() => {
    const map: Record<string, History> = {};
    for (const c of characters) {
      const saved = initial.find((d) => d.character_id === c.id);
      map[c.id] = saved ? historyFromSvg(saved.svg) : createHistory();
    }
    return map;
  });

  const [activeIndex, setActiveIndex] = useState(() => {
    const firstPending = characters.findIndex((c) => !confirmed.has(c.id));
    return firstPending === -1 ? 0 : firstPending;
  });
  const [tool, setTool] = useState<Tool>('brush');
  const [showGuide, setShowGuide] = useState(true);
  const [live, setLive] = useState<Point[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const strokeSeq = useRef(0);
  const draftsLoaded = useRef(false);

  const active = characters[activeIndex];
  const history = histories[active.id];
  const draftKey = (id: string) => `writing:${moduleId}:${id}`;

  // Restaura rascunhos locais (só para caracteres ainda não salvos no servidor).
  useEffect(() => {
    if (draftsLoaded.current) return;
    draftsLoaded.current = true;
    setHistories((prev) => {
      const next = { ...prev };
      for (const c of characters) {
        if (initial.some((d) => d.character_id === c.id)) continue;
        const draft = readDraft(draftKey(c.id));
        if (draft && draft.strokes.length > 0) next[c.id] = draft;
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = useCallback(
    (fn: (h: History) => History) => {
      setHistories((prev) => {
        const next = fn(prev[active.id]);
        if (next === prev[active.id]) return prev;
        writeDraft(draftKey(active.id), next.strokes);
        return { ...prev, [active.id]: next };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active.id, moduleId]
  );

  // Atalhos: Ctrl/Cmd+Z desfaz; Ctrl/Cmd+Y ou Ctrl/Cmd+Shift+Z refazem.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        update(undo);
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        update(redo);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [update]);

  function toPoint(e: React.PointerEvent): Point {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SVG_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SVG_SIZE,
      pressure: e.pressure || 0.5,
    };
  }

  function eraseAt(p: Point) {
    const hit = history.strokes.find((s) => strokeHitsPoint(s.points, p, ERASER_RADIUS));
    if (hit) update((h) => eraseStroke(h, hit.id));
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    setError(null);
    const p = toPoint(e);
    if (tool === 'eraser') eraseAt(p);
    else setLive([p]);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drawing.current) return;
    const p = toPoint(e);
    if (tool === 'eraser') eraseAt(p);
    else setLive((prev) => [...prev, p]);
  }

  function finishStroke() {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === 'brush') {
      const pts = live;
      setLive([]);
      if (strokeToPath(pts)) {
        strokeSeq.current += 1;
        update((h) => addStroke(h, { id: `s${Date.now()}-${strokeSeq.current}`, points: pts }));
      }
    }
  }

  const livePath = useMemo(() => (live.length > 1 ? strokeToPath(live) : ''), [live]);
  const paths = useMemo(() => history.strokes.map(strokePath).filter(Boolean), [history.strokes]);
  const enough = paths.length >= required(active);
  const isConfirmed = confirmed.has(active.id);

  async function complete() {
    const res = await fetch(`/api/modules/${moduleId}/steps/writing/complete`, { method: 'POST' });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? 'Não foi possível concluir a escrita.');
    }
    router.push(journeyHref);
    router.refresh();
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/modules/${moduleId}/writing/${active.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ svg: buildSvg(paths) }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? 'Não foi possível salvar o desenho.');
      }

      const nextConfirmed = new Set(confirmed).add(active.id);
      setConfirmed(nextConfirmed);

      if (characters.every((c) => nextConfirmed.has(c.id))) {
        await complete();
      } else {
        const next = characters.findIndex((c, i) => i > activeIndex && !nextConfirmed.has(c.id));
        const fallback = characters.findIndex((c) => !nextConfirmed.has(c.id));
        setActiveIndex(next !== -1 ? next : fallback);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setBusy(false);
    }
  }

  const allConfirmed = characters.every((c) => confirmed.has(c.id));

  return (
    <div className="max-w-[560px] mx-auto px-4 py-4">
      <div className="flex items-center justify-between mb-3">
        <Link href={journeyHref} className="inline-flex items-center gap-1.5 text-[13px] text-[#c4bfbd] hover:text-white transition-colors">
          <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
          Voltar à jornada
        </Link>
        <span className="text-xs font-mono text-[#b5b0ae]">
          {confirmed.size} / {characters.length} confirmados
        </span>
      </div>

      {/* Seletor de caracteres */}
      <div className="flex gap-2 mb-3" role="tablist" aria-label="Caracteres">
        {characters.map((c, i) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={i === activeIndex}
            onClick={() => setActiveIndex(i)}
            className={`relative w-12 h-12 rounded-[10px] text-2xl font-serif-jp border transition-colors ${
              i === activeIndex ? 'bg-[#4a2226] border-[#e5484d]/60 text-white' : 'bg-white/[0.06] border-white/[0.08] text-[#d0cbc9] hover:bg-white/[0.1]'
            }`}
          >
            {c.japanese_character}
            {confirmed.has(c.id) && <Check className="absolute -top-1.5 -right-1.5 w-4 h-4 p-0.5 rounded-full bg-[#e5484d] text-white" strokeWidth={3} />}
          </button>
        ))}
      </div>

      {/* Área de desenho */}
      <div className="rounded-[18px] border border-white/[0.08] bg-[rgba(10,9,11,.82)] backdrop-blur-[14px] shadow-[0_20px_60px_rgba(0,0,0,.5)] p-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="w-full aspect-square rounded-xl bg-[#0d0c0e] select-none"
          style={{ touchAction: 'none', cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          role="img"
          aria-label={`Área de escrita do caractere ${active.japanese_character}`}
        >
          <g stroke="rgba(255,255,255,.08)" strokeWidth="1" strokeDasharray="4 6">
            <line x1="150" y1="0" x2="150" y2={SVG_SIZE} />
            <line x1="0" y1="150" x2={SVG_SIZE} y2="150" />
          </g>
          {showGuide && (
            <text
              x="150"
              y="150"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="230"
              fill="rgba(255,255,255,.08)"
              style={{ fontFamily: 'var(--font-noto-serif-jp), serif', pointerEvents: 'none' }}
            >
              {active.japanese_character}
            </text>
          )}
          <g fill="#f2f0ee">
            {paths.map((d, i) => (
              <path key={i} d={d} />
            ))}
            {livePath && <path d={livePath} />}
          </g>
        </svg>

        {/* Ferramentas */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ToolButton active={tool === 'brush'} onClick={() => setTool('brush')} label="Pincel">
            <PenLine className="w-4 h-4" />
          </ToolButton>
          <ToolButton active={tool === 'eraser'} onClick={() => setTool('eraser')} label="Apagar traço">
            <Eraser className="w-4 h-4" />
          </ToolButton>
          <ToolButton onClick={() => update(clearAll)} disabled={history.strokes.length === 0} label="Limpar tudo">
            <Trash2 className="w-4 h-4" />
          </ToolButton>
          <span className="w-px h-6 bg-white/10 mx-1" />
          <ToolButton onClick={() => update(undo)} disabled={history.past.length === 0} label="Desfazer (Ctrl+Z)">
            <Undo2 className="w-4 h-4" />
          </ToolButton>
          <ToolButton onClick={() => update(redo)} disabled={history.future.length === 0} label="Refazer (Ctrl+Y)">
            <Redo2 className="w-4 h-4" />
          </ToolButton>
          <span className="flex-1" />
          <ToolButton onClick={() => setShowGuide((v) => !v)} label={showGuide ? 'Esconder guia' : 'Mostrar guia'}>
            {showGuide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </ToolButton>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[13px] text-[#b5b0ae]">
          {active.romaji.toUpperCase()} · traços: <b className="text-white">{paths.length}</b> / {required(active)}
          {active.mnemonic ? <span className="block mt-0.5 text-[12px] text-[#8e898a]">{active.mnemonic}</span> : null}
        </p>
        {allConfirmed ? (
          <button
            onClick={() => {
              setBusy(true);
              complete().catch((e) => setError(e instanceof Error ? e.message : 'Erro inesperado.')).finally(() => setBusy(false));
            }}
            disabled={busy}
            className="shrink-0 h-11 px-5 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white disabled:opacity-50"
          >
            Concluir escrita
          </button>
        ) : (
          <button
            onClick={confirm}
            disabled={!enough || busy}
            className="shrink-0 h-11 px-5 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isConfirmed ? 'Atualizar caractere' : 'Confirmar caractere'}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-[#ff8a8e]">
          {error}
        </p>
      )}
    </div>
  );
}

function ToolButton({
  children,
  label,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`h-10 w-10 rounded-[10px] border flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
        active ? 'bg-[#4a2226] border-[#e5484d]/60 text-white' : 'bg-white/[0.06] border-white/[0.08] text-[#d0cbc9] hover:bg-white/[0.12]'
      }`}
    >
      {children}
    </button>
  );
}
