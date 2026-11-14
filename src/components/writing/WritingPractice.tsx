'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { ActivityCelebration } from '@/components/completion/ActivityCelebration';
import type { ActivityCompletion } from '@/lib/journey/completion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { DAKUTEN_GROUPS, dakutenGroup, type DakutenGroupId } from '@/lib/journey/dakuten';
import { Eraser, Redo2, Trash2, Undo2, PenLine, RotateCcw, ArrowRight } from 'lucide-react';
import { Character } from '@/types';
import type { WritingDrawing, WritingPhase } from '@/lib/db';
import { BRUSH_DEFAULT, BRUSH_MAX, BRUSH_MIN, Point, strokeToPath } from '@/lib/writing/brush';
import { History, Stroke, addStroke, clearAll, createHistory, eraseStroke, redo, undo } from '@/lib/writing/history';
import { strokeHitsPoint } from '@/lib/writing/hit';
import { SVG_SIZE, buildSvg, extractPaths, pathToPoints } from '@/lib/writing/svg';
import { AdminPenButton } from '../admin/AdminPenButton';

interface WritingPracticeProps {
  moduleId: string;
  userId: string;
  stageSlug: string;
  characters: Character[];
  initial: WritingDrawing[];
  isAdmin?: boolean;
  dakutenGroupId?: DakutenGroupId;
}

type Tool = 'brush' | 'eraser';
type View = { kind: 'phase'; char: number; phase: WritingPhase } | { kind: 'review'; char: number } | { kind: 'final' };
type SavedPaths = Record<string, Partial<Record<WritingPhase, string[]>>>;

const PHASES: WritingPhase[] = ['trace', 'copy', 'memory'];
const PHASE_INFO: Record<WritingPhase, { numeral: string; title: string; hint: string }> = {
  trace: { numeral: '一', title: 'Siga o traço', hint: 'O caractere aparece suave sob o pincel. Desenhe por cima.' },
  copy: { numeral: '二', title: 'Copie', hint: 'Observe o caractere ao lado e desenhe na área vazia.' },
  memory: { numeral: '三', title: 'De cabeça', hint: 'Sem ajuda. Lembre-se da forma e desenhe.' },
};
const ERASER_RADIUS = 10;

/** Desenho livre: qualquer quantidade de traços vale; só não dá para avançar com o quadro em branco. */
const need = () => 1;
const BRUSH_SIZE_KEY = 'nihongo-brush-size';
function readBrushSize(): number {
  try {
    const saved = Number(window.localStorage.getItem(BRUSH_SIZE_KEY));
    if (Number.isFinite(saved) && saved >= BRUSH_MIN && saved <= BRUSH_MAX) return saved;
  } catch { /* sem armazenamento */ }
  return BRUSH_DEFAULT;
}
const strokePath = (s: Stroke) => s.d ?? strokeToPath(s.points);
const key = (charId: string, phase: WritingPhase) => `${charId}:${phase}`;

function historyFromPaths(paths: string[]): History {
  let h = createHistory();
  paths.forEach((d, i) => {
    h = addStroke(h, { id: `saved-${i}`, points: pathToPoints(d), d });
  });
  return { ...h, past: [], future: [] };
}

function readDraft(storageKey: string): History | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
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

function writeDraft(storageKey: string, strokes: Stroke[]) {
  try {
    if (strokes.length === 0) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    const light = strokes.map((s) => ({
      id: s.id,
      d: s.d,
      points: s.points.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })),
    }));
    window.localStorage.setItem(storageKey, JSON.stringify(light));
  } catch {
    // armazenamento indisponível: o servidor continua sendo a fonte de verdade
  }
}

async function readError(res: Response, fallback: string) {
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? fallback;
}

export function WritingPractice({ userId, moduleId, stageSlug, characters, initial, isAdmin = false, dakutenGroupId }: WritingPracticeProps) {
  const router = useRouter();
  const [completed, setCompleted] = useState(false);
  const [allGroupsDone, setAllGroupsDone] = useState(false);
  const [completionReceipt, setCompletionReceipt] = useState<ActivityCompletion | null>(null);
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const group = dakutenGroupId ? dakutenGroup(dakutenGroupId) : undefined;
  const groupListHref = `/stage/${stageSlug}?dakuten=1#dakuten-modulo`;
  const storageKey = (charId: string, phase: WritingPhase) => `writing:${userId}:${moduleId}:${charId}:${phase}`;

  const [saved, setSaved] = useState<SavedPaths>(() => {
    const map: SavedPaths = {};
    for (const d of initial) {
      (map[d.character_id] ??= {})[d.phase] = extractPaths(d.svg) ?? [];
    }
    return map;
  });

  const isDone = useCallback(
    (c: Character, s: SavedPaths) => PHASES.every((p) => (s[c.id]?.[p]?.length ?? 0) >= need()),
    []
  );

  const [view, setView] = useState<View>(() => {
    const firstPending = characters.findIndex((c) => !isDone(c, saved));
    return firstPending === -1 ? { kind: 'final' } : { kind: 'phase', char: firstPending, phase: PHASES.find((p) => (saved[characters[firstPending].id]?.[p]?.length ?? 0) < need()) ?? 'trace' };
  });

  const [histories, setHistories] = useState<Record<string, History>>({});
  const [tool, setTool] = useState<Tool>('brush');
  const [size, setSizeState] = useState<number>(() => readBrushSize());
  const setSize = (next: number) => {
    setSizeState(next);
    try { window.localStorage.setItem(BRUSH_SIZE_KEY, String(next)); } catch { /* sem armazenamento */ }
  };
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [live, setLive] = useState<Point[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const livePoints = useRef<Point[]>([]);
  const strokeSeq = useRef(0);

  const phaseView = view.kind === 'phase' ? view : null;
  const activeChar = phaseView ? characters[phaseView.char] : null;
  const activeKey = phaseView && activeChar ? key(activeChar.id, phaseView.phase) : null;
  const history = (activeKey && histories[activeKey]) || createHistory();

  // Carrega a prancheta da fase atual: desenho salvo, senão rascunho local.
  useEffect(() => {
    if (!phaseView || !activeChar || !activeKey) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistories((prev) => {
      if (prev[activeKey]) return prev;
      const savedPaths = saved[activeChar.id]?.[phaseView.phase];
      const h = readDraft(storageKey(activeChar.id, phaseView.phase)) ?? (savedPaths && savedPaths.length > 0 ? historyFromPaths(savedPaths) : createHistory());
      return { ...prev, [activeKey]: h };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  const update = useCallback(
    (fn: (h: History) => History) => {
      if (!activeKey || !activeChar || !phaseView) return;
      setHistories((prev) => {
        const current = prev[activeKey] ?? createHistory();
        const next = fn(current);
        if (next === current) return prev;
        writeDraft(storageKey(activeChar.id, phaseView.phase), next.strokes);
        return { ...prev, [activeKey]: next };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeKey]
  );

  // Atalhos: Ctrl/Cmd+Z desfaz; Ctrl/Cmd+Y ou Ctrl/Cmd+Shift+Z refazem.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        update(undo);
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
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
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ponteiro sintético ou já liberado: o desenho segue sem captura
    }
    drawing.current = true;
    setError(null);
    const p = toPoint(e);
    if (tool === 'eraser') eraseAt(p);
    else { livePoints.current = [p]; setLive([p]); }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drawing.current) return;
    const p = toPoint(e);
    if (tool === 'eraser') eraseAt(p);
    else { livePoints.current = [...livePoints.current, p]; setLive(livePoints.current); }
  }

  function finishStroke() {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === 'brush') {
      const pts = livePoints.current;
      livePoints.current = [];
      setLive([]);
      // O contorno é calculado agora com a espessura escolhida e guardado no traço: mudar o controle depois não altera o que já foi desenhado.
      const d = strokeToPath(pts, size);
      if (d) {
        strokeSeq.current += 1;
        update((h) => addStroke(h, { id: `s${Date.now()}-${strokeSeq.current}`, points: pts, d }));
      }
    }
  }

  const livePath = useMemo(() => (live.length > 1 ? strokeToPath(live, size) : ''), [live, size]);
  const paths = useMemo(() => history.strokes.map(strokePath).filter(Boolean), [history.strokes]);

  async function saveAndAdvance() {
    if (!phaseView || !activeChar) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/modules/${moduleId}/writing/${activeChar.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ svg: buildSvg(paths), phase: phaseView.phase }),
      });
      if (!res.ok) throw new Error(await readError(res, 'Não foi possível salvar o desenho.'));

      writeDraft(storageKey(activeChar.id, phaseView.phase), []);
      setSaved((prev) => ({ ...prev, [activeChar.id]: { ...prev[activeChar.id], [phaseView.phase]: paths } }));

      const idx = PHASES.indexOf(phaseView.phase);
      setView(idx < PHASES.length - 1 ? { kind: 'phase', char: phaseView.char, phase: PHASES[idx + 1] } : { kind: 'review', char: phaseView.char });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setBusy(false);
    }
  }

  async function redoCharacter(charIndex: number) {
    const c = characters[charIndex];
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/modules/${moduleId}/writing/${c.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await readError(res, 'Não foi possível apagar os desenhos.'));

      PHASES.forEach((p) => writeDraft(storageKey(c.id, p), []));
      setSaved((prev) => {
        const next = { ...prev };
        delete next[c.id];
        return next;
      });
      setHistories((prev) => {
        const next = { ...prev };
        PHASES.forEach((p) => delete next[key(c.id, p)]);
        return next;
      });
      setView({ kind: 'phase', char: charIndex, phase: 'trace' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setBusy(false);
    }
  }

  function passCharacter(charIndex: number) {
    const next = characters.findIndex((c, i) => i > charIndex && !isDone(c, saved));
    const any = next !== -1 ? next : characters.findIndex((c) => !isDone(c, saved));
    setView(any === -1 ? { kind: 'final' } : { kind: 'phase', char: any, phase: 'trace' });
  }

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(group ? `/api/modules/${moduleId}/dakuten-writing` : `/api/modules/${moduleId}/steps/writing/complete`, group
        ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({group:group.id}) }
        : { method: 'POST' });
      if (!res.ok) throw new Error(await readError(res, 'Não foi possível concluir a escrita.'));
      const data = await res.json();
      setCompletionReceipt(data.completion ?? null);
      setAllGroupsDone(data.allDone === true);
      setCompleted(true);
      setBusy(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
      setBusy(false);
    }
  }

  const doneCount = characters.filter((c) => isDone(c, saved)).length;
  const savedPhases = characters.reduce((count, character) => count + PHASES.filter((phase) => (saved[character.id]?.[phase]?.length ?? 0) >= need()).length, 0);

  if (completed) {
    if (group && !allGroupsDone) {
      const next = DAKUTEN_GROUPS[DAKUTEN_GROUPS.findIndex(item => item.id === group.id) + 1];
      return <section className="max-w-[500px] mx-auto mt-10 rounded-[20px] border border-[#a83e4a66] bg-[#100d10ef] p-7 text-center text-[#eee9e9]">
        <p className="text-xs tracking-widest text-[#d8878c]">CALIGRAFIA</p><h1 className="mt-2 text-2xl font-bold">{group.title} concluída!</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#bdb2b5]">Seus desenhos foram salvos. Conclua as cinco famílias para finalizar a caligrafia do módulo.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3"><Link href={groupListHref} className="rounded-xl border border-[#a5475066] px-5 py-3 text-sm">Ver subtópicos</Link>{next && <Link href={`/stage/${stageSlug}/module/${moduleId}/write?grupo=${next.id}`} className="rounded-xl bg-[#b43640] px-5 py-3 text-sm">Próxima: {next.title}</Link>}</div>
      </section>;
    }
    return <ActivityCelebration completion={completionReceipt} title="Escrita concluída!" activityTitle="Escrita dos caracteres"
      character={characters[0]?.japanese_character} journeyHref={journeyHref}/>;
  }

  const charPills = (
  <div className="flex flex-wrap items-center justify-center gap-2" aria-label={`${doneCount} de ${characters.length} caracteres concluídos`}>
    {characters.map((c, i) => {
      const current = (view.kind !== 'final' && view.char === i);
      return (
        <span
          key={c.id}
          className={`min-w-8 h-8 px-1.5 rounded-lg flex items-center justify-center whitespace-nowrap text-base font-serif-jp border transition-colors ${
            isDone(c, saved) ? 'bg-[#4a2226] border-[#e5484d]/60 text-white' : current ? 'border-[#e5484d]/60 text-white bg-white/[0.06]' : 'border-white/[0.08] text-[#8e898a] bg-white/[0.03]'
          }`}
        >
          {c.japanese_character}
        </span>
      );
    })}
  </div>
  );

  return (
    <FocusScreen center={<div className="hidden short-desk:block">{charPills}</div>} backHref={group ? groupListHref : journeyHref} backLabel={group ? 'Voltar aos subtópicos' : 'Voltar para o módulo'} value={savedPhases} max={characters.length * PHASES.length} progressLabel="Fases de escrita concluídas" right={<FocusCounter current={savedPhases} total={characters.length * PHASES.length} />}>
    <div className="max-w-[860px] mx-auto px-4">
      {isAdmin && (
        <div className="flex items-center gap-2">
          {isEditMode && (
            <div className="fixed top-24 right-20 sm:top-24 sm:right-24 lg:top-28 lg:right-28 z-40 flex items-center gap-1.5 p-1 rounded-2xl bg-[rgba(16,16,22,0.95)] backdrop-blur-xl border border-white/10 shadow-xl animate-in fade-in">
              <button
                type="button"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await fetch('/api/admin/god-mode', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'complete-single-step', moduleId, stepKey: 'writing' }),
                    });
                    router.push(journeyHref);
                    router.refresh();
                  } finally {
                    setBusy(false);
                  }
                }}
                disabled={busy}
                className="px-3 py-1 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-bold text-xs shadow-md transition-all active:scale-95"
              >
                Pular Caligrafia (100%)
              </button>
            </div>
          )}

          <AdminPenButton
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode(!isEditMode)}
            simulateStudentView={simulateStudentView}
            onToggleStudentView={() => setSimulateStudentView(!simulateStudentView)}
            modeLabel="God Mode Caligrafia"
          />
        </div>
      )}
      {/* Tela baixa (zoom alto): a fileira sobe para a barra de cima, no lugar vazio do centro. */}
      <div className="flex items-center justify-center mb-4 short-desk:hidden">{charPills}</div>

      {phaseView && activeChar && (
        <PhaseScreen
          char={activeChar}
          phase={phaseView.phase}
          canvasRef={svgRef}
          paths={paths}
          livePath={livePath}
          tool={tool}
          setTool={setTool}
          size={size}
          setSize={setSize}
          history={history}
          update={update}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          enough={paths.length >= need()}
          busy={busy}
          onNext={saveAndAdvance}
          last={phaseView.phase === 'memory'}
        />
      )}

      {view.kind === 'review' && (
        <ReviewScreen
          char={characters[view.char]}
          drawings={saved[characters[view.char].id] ?? {}}
          busy={busy}
          isLast={characters.every((c) => isDone(c, saved))}
          onPass={() => passCharacter(view.char)}
          onRedo={() => redoCharacter(view.char)}
        />
      )}

      {view.kind === 'final' && (
        <FinalScreen characters={characters} saved={saved} busy={busy} onRedo={redoCharacter} onFinish={finish} />
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-[#ff8a8e]">
          {error}
        </p>
      )}
    </div>
    </FocusScreen>
  );
}

/* ------------------------------------------------------------------ */

interface PhaseScreenProps {
  char: Character;
  phase: WritingPhase;
  canvasRef: React.RefObject<SVGSVGElement | null>;
  paths: string[];
  livePath: string;
  tool: Tool;
  setTool: (t: Tool) => void;
  size: number;
  setSize: (n: number) => void;
  history: History;
  update: (fn: (h: History) => History) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  enough: boolean;
  busy: boolean;
  onNext: () => void;
  last: boolean;
}

function PhaseScreen({
  char,
  phase,
  canvasRef,
  paths,
  livePath,
  tool,
  setTool,
  size,
  setSize,
  history,
  update,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  enough,
  busy,
  onNext,
  last,
}: PhaseScreenProps) {
  const info = PHASE_INFO[phase];

  return (
    <div>
      {/* Tela baixa (zoom alto): fases e dica dividem a mesma linha. */}
      <div className="short-desk:flex short-desk:items-center short-desk:justify-between short-desk:gap-4 short-desk:mb-3">
      {/* Indicador das 3 fases */}
      <div className="flex items-center gap-3 mb-3 short-desk:mb-0 shrink-0" aria-label="Fases">
        {PHASES.map((p) => {
          const idx = PHASES.indexOf(p);
          const currentIdx = PHASES.indexOf(phase);
          return (
            <div key={p} className="flex items-center gap-2">
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center font-serif-jp text-lg border-2 transition-colors ${
                  idx < currentIdx ? 'bg-[#4a2226] border-[#e5484d] text-[#ff8a8e]' : idx === currentIdx ? 'bg-gradient-to-br from-[#e0484d] to-[#8f272b] border-[#ff8a8e] text-white shadow-[0_0_18px_rgba(229,72,77,.5)]' : 'border-white/[0.12] text-[#8e898a]'
                }`}
              >
                {PHASE_INFO[p].numeral}
              </span>
              <span className={`text-[13px] ${idx === currentIdx ? 'text-white font-semibold' : 'text-[#8e898a]'}`}>{PHASE_INFO[p].title}</span>
              {idx < PHASES.length - 1 && <span className="w-6 h-px bg-white/[0.12]" />}
            </div>
          );
        })}
      </div>
      <p className="text-[14px] text-[#c4bfbd] mb-3 short-desk:mb-0 short-desk:text-right">{info.hint}</p>
      </div>

      {/* Tela baixa: o quadro (quadrado) acompanha a altura que sobra, para nada ficar abaixo da tela. */}
      <div className="grid gap-4 md:grid-cols-[1fr_230px] short-desk:grid-cols-[minmax(0,min(100%,max(300px,calc(100dvh-var(--write-chrome,266px)))))_230px] short-desk:justify-center items-start">
        <div className="rounded-[18px] border border-white/[0.08] bg-[rgba(10,9,11,.82)] backdrop-blur-[14px] shadow-[0_20px_60px_rgba(0,0,0,.5)] p-3">
          <svg
            ref={canvasRef}
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            className="w-full aspect-square rounded-xl select-none bg-[radial-gradient(circle_at_50%_40%,#17141a,#0b0a0d)] ring-1 ring-inset ring-[#e5484d]/15"
            style={{ touchAction: 'none', cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            role="img"
            aria-label={`Área de escrita, fase ${info.title}`}
          >
            <g stroke="rgba(255,255,255,.08)" strokeWidth="1" strokeDasharray="4 6">
              <line x1="150" y1="0" x2="150" y2={SVG_SIZE} />
              <line x1="0" y1="150" x2={SVG_SIZE} y2="150" />
            </g>
            {phase === 'trace' && (
              <text
                x="150"
                y="150"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={[...char.japanese_character].length > 1 ? 130 : 230}
                fill="rgba(255,255,255,.09)"
                style={{ fontFamily: 'var(--font-noto-serif-jp), serif', pointerEvents: 'none' }}
              >
                {char.japanese_character}
              </text>
            )}
            <g fill="#f2f0ee">
              {paths.map((d, i) => (
                <path key={i} d={d} />
              ))}
              {livePath && <path d={livePath} />}
            </g>
          </svg>

          <div className="mt-3 flex flex-wrap short-desk:flex-nowrap items-center gap-2 short-desk:gap-1.5">
            <ToolButton active={tool === 'brush'} onClick={() => setTool('brush')} label="Pincel">
              <PenLine className="w-4 h-4" />
            </ToolButton>
            <ToolButton active={tool === 'eraser'} onClick={() => setTool('eraser')} label="Apagar traço">
              <Eraser className="w-4 h-4" />
            </ToolButton>
            <ToolButton onClick={() => update(clearAll)} disabled={history.strokes.length === 0} label="Limpar tudo">
              <Trash2 className="w-4 h-4" />
            </ToolButton>
            <span className="w-px h-6 bg-white/10 mx-1 short-desk:mx-0" />
            <label className="inline-flex items-center gap-2 text-[12px] text-[#b5b0ae]" title="Espessura do traço">
              <span className="rounded-full bg-white/80" style={{ width: Math.max(3, size), height: Math.max(3, size) }} aria-hidden="true" />
              <input type="range" min={BRUSH_MIN} max={BRUSH_MAX} step={1} value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Espessura do traço" className="w-24 short-desk:w-16 accent-[#e5484d]" />
            </label>
            <span className="w-px h-6 bg-white/10 mx-1 short-desk:mx-0" />
            <ToolButton onClick={() => update(undo)} disabled={history.past.length === 0} label="Desfazer (Ctrl+Z)">
              <Undo2 className="w-4 h-4" />
            </ToolButton>
            <ToolButton onClick={() => update(redo)} disabled={history.future.length === 0} label="Refazer (Ctrl+Y)">
              <Redo2 className="w-4 h-4" />
            </ToolButton>
          </div>
        </div>

        {/* Painel de referência */}
        <aside className="rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] backdrop-blur-md p-4 text-center">
          <div className="text-[11px] tracking-[.2em] text-[#e5484d] mb-2">{info.numeral} · {info.title.toUpperCase()}</div>
          {phase === 'copy' ? (
            <div className={`mx-auto w-[150px] h-[150px] rounded-2xl bg-gradient-to-br from-[#4a2226] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_0_30px_rgba(200,40,45,.3)] flex items-center justify-center whitespace-nowrap font-serif-jp ${[...char.japanese_character].length > 1 ? 'text-[60px]' : 'text-[92px]'}`}>
              {char.japanese_character}
            </div>
          ) : (
            <div className="mx-auto w-[150px] h-[150px] rounded-2xl border border-dashed border-white/[0.12] flex items-center justify-center text-[56px] font-serif-jp text-[#8e898a]">
              {phase === 'trace' ? '筆' : '？'}
            </div>
          )}
          <div className="mt-3 text-[22px] font-semibold">{char.romaji}</div>
          {char.mnemonic ? <p className="mt-1 text-[12px] leading-[17px] text-[#8e898a]">{char.mnemonic}</p> : null}
          <button
            onClick={onNext}
            disabled={!enough || busy}
            className="mt-3 w-full h-11 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
          >
            {last ? 'Ver os 3 desenhos' : 'Próxima fase'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}

function Thumb({ paths, label, numeral }: { paths: string[]; label: string; numeral: string }) {
  return (
    <figure className="text-center">
      <svg viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="w-full aspect-square rounded-xl bg-[radial-gradient(circle_at_50%_40%,#17141a,#0b0a0d)] ring-1 ring-inset ring-white/[0.08]" role="img" aria-label={label}>
        <g stroke="rgba(255,255,255,.06)" strokeWidth="1" strokeDasharray="4 6">
          <line x1="150" y1="0" x2="150" y2={SVG_SIZE} />
          <line x1="0" y1="150" x2={SVG_SIZE} y2="150" />
        </g>
        <g fill="#f2f0ee">
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </svg>
      <figcaption className="mt-1.5 text-[12px] text-[#b5b0ae]">
        <span className="font-serif-jp text-[#e5484d] mr-1">{numeral}</span>
        {label}
      </figcaption>
    </figure>
  );
}

function ReviewScreen({ char, drawings, busy, isLast, onPass, onRedo }: { char: Character; drawings: Partial<Record<WritingPhase, string[]>>; busy: boolean; isLast: boolean; onPass: () => void; onRedo: () => void }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] backdrop-blur-md p-5 relative">
      <div className="absolute right-5 top-5 w-14 h-14 rounded-lg bg-[#c23439] text-white flex items-center justify-center text-3xl font-serif-jp rotate-6 shadow-[0_0_24px_rgba(229,72,77,.45)]" aria-hidden>
        完
      </div>
      <div className="text-[11px] tracking-[.2em] text-[#e5484d]">REVISÃO</div>
      <h2 className="text-[26px] font-bold mt-1">
        <span className="font-serif-jp mr-2">{char.japanese_character}</span>
        {char.romaji}
      </h2>
      <p className="text-[14px] text-[#c4bfbd] mt-1 mb-4">Compare os três desenhos. Gostou do resultado?</p>

      <div className="grid grid-cols-3 gap-3 max-w-[560px]">
        {PHASES.map((p) => (
          <Thumb key={p} paths={drawings[p] ?? []} label={PHASE_INFO[p].title} numeral={PHASE_INFO[p].numeral} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          onClick={onRedo}
          disabled={busy}
          className="h-11 px-5 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm font-medium text-[#e8e8e8] inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          Fazer de novo
        </button>
        <button
          onClick={onPass}
          disabled={busy}
          className="h-11 px-6 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-sm font-semibold text-white inline-flex items-center gap-2 disabled:opacity-50"
        >
          {isLast ? 'Ver todos' : 'Passar'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function FinalScreen({
  characters,
  saved,
  busy,
  onRedo,
  onFinish,
}: {
  characters: Character[];
  saved: SavedPaths;
  busy: boolean;
  onRedo: (index: number) => void;
  onFinish: () => void;
}) {
  return (
    <div className="rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] backdrop-blur-md p-5 relative">
      <div className="absolute right-5 top-5 w-14 h-14 rounded-lg bg-[#c23439] text-white flex items-center justify-center text-3xl font-serif-jp rotate-6 shadow-[0_0_24px_rgba(229,72,77,.45)]" aria-hidden>
        完
      </div>
      <div className="text-[11px] tracking-[.2em] text-[#e5484d]">TODOS OS CARACTERES</div>
      <h2 className="text-[26px] font-bold mt-1">Sua escrita</h2>
      <p className="text-[14px] text-[#c4bfbd] mt-1 mb-4 max-w-[520px]">Veja tudo o que você escreveu. Se algum caractere não ficou bom, refaça só ele.</p>

      <div className="space-y-3">
        {characters.map((c, i) => (
          <div key={c.id} className="flex items-center gap-3 rounded-xl bg-white/[0.04] border border-white/[0.06] p-2.5">
            <div className="w-16 shrink-0 text-center">
              <div className={`${[...c.japanese_character].length > 1 ? 'text-[24px]' : 'text-[30px]'} whitespace-nowrap font-serif-jp leading-none`}>{c.japanese_character}</div>
              <div className="text-[12px] text-[#b5b0ae] mt-1">{c.romaji}</div>
            </div>
            <div className="grid grid-cols-3 gap-2 flex-1 max-w-[330px]">
              {PHASES.map((p) => (
                <Thumb key={p} paths={saved[c.id]?.[p] ?? []} label={PHASE_INFO[p].title} numeral={PHASE_INFO[p].numeral} />
              ))}
            </div>
            <button
              onClick={() => onRedo(i)}
              disabled={busy}
              className="ml-auto h-10 px-3.5 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[13px] text-[#e8e8e8] inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Refazer
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={onFinish}
        disabled={busy}
        className="mt-5 h-12 px-7 rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-[15px] font-semibold text-white disabled:opacity-50 animate-pulse-btn"
      >
        Concluir escrita
      </button>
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
