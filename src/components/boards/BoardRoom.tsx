'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Crown, Download, Eraser, Expand, Hand, ImagePlus, Link2, MoreHorizontal, MousePointer2, PenLine, Plus, Minus,
  Redo2, ScanSearch, Square, Trash2, Type, Undo2, Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { BoardDoc, History, applyHistory, type HistoryEntry } from '@/lib/boards/doc';
import {
  hitItem, localBounds, normalizeRect, rectsOverlap, screenToWorld, unionBounds, worldBounds, zoomAt, centerOf, clampZoom,
  type Pt, type Rect, type View,
} from '@/lib/boards/geometry';
import { boardFontFamily, drawScene, handlePoints } from '@/lib/boards/render';
import { openTransport, type BoardTransport } from '@/lib/boards/transport';
import { compressImage } from '@/lib/boards/image';
import { savePdf } from '@/lib/boards/export';
import { romajiToKana, finalizeKana } from '@/lib/exercises/romaji-input';
import { MAX_PEOPLE, type BoardItem, type BoardMessage, type BoardUser, type ImageItem, type RectItem, type StrokeItem, type TextItem, type Tool, type Transform } from '@/lib/boards/types';
import { MembersPanel, type Member } from './MembersPanel';
import './BoardRoom.css';

interface Props {
  board: { id: string; name: string; ownerId: string; muted: string[] };
  me: BoardUser;
  backHref: string;
}

const COLORS = ['#f4f1ea', '#ff6b6b', '#5aa9ff', '#5ad19a', '#ffd45a'];
const MAX_IMAGES = 8;
const ONLINE_MS = 15_000;
const TOOL_KEYS: Record<string, Tool> = { v: 'select', h: 'hand', p: 'pen', e: 'eraser', t: 'text', r: 'rect' };
const TOOLS: { id: Tool; label: string; key: string; icon: typeof PenLine }[] = [
  { id: 'select', label: 'Selecionar', key: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Mover o quadro', key: 'H', icon: Hand },
  { id: 'pen', label: 'Giz', key: 'P', icon: PenLine },
  { id: 'eraser', label: 'Borracha', key: 'E', icon: Eraser },
  { id: 'text', label: 'Texto', key: 'T', icon: Type },
  { id: 'rect', label: 'Retângulo', key: 'R', icon: Square },
];

type Gesture =
  | { kind: 'pan'; sx: number; sy: number; view: View }
  | { kind: 'pinch'; dist: number; zoom: number; mid: Pt }
  | { kind: 'draw'; id: string; pts: number[]; sent: number; color: string; size: number }
  | { kind: 'erase'; erased: BoardItem[] }
  | { kind: 'rect'; start: Pt; end: Pt }
  | { kind: 'text'; sx: number; sy: number; world: Pt }
  | { kind: 'move'; start: Pt; items: { id: string; tf: Transform }[] }
  | { kind: 'scale'; id: string; center: Pt; d0: number; tf: Transform }
  | { kind: 'rotate'; id: string; center: Pt; a0: number; tf: Transform }
  | { kind: 'marquee'; start: Pt; rect: Rect; additive: boolean };

const uid = (() => { let n = 0; return (me: string) => `${me.slice(0, 6)}${Date.now().toString(36)}${(n++).toString(36)}`; })();
const fontSizeFor = (size: number) => Math.round(16 + size * 2.2);

export function BoardRoom({ board, me, backHref }: Props) {
  const router = useRouter();
  const isOwner = me.id === board.ownerId;
  const doc = useMemo(() => new BoardDoc(), []);
  const history = useMemo(() => new History(), []);
  const transportRef = useRef<BoardTransport | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chalkRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const dirty = useRef(true);
  const viewRef = useRef<View>({ x: -200, y: -120, zoom: 1 });
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const spaceDown = useRef(false);
  const pending = useRef(new Map<string, Partial<Transform> & { color?: string }>());
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRect = useRef<RectItem | null>(null);
  const syncTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const [tool, setToolState] = useState<Tool>('pen');
  const [color, setColorState] = useState(COLORS[0]);
  const [size, setSizeState] = useState(5);
  const [textMode, setTextMode] = useState<'normal' | 'kana'>('normal');
  const [selection, setSelectionState] = useState<string[]>([]);
  const [zoomPct, setZoomPct] = useState(100);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [muted, setMuted] = useState<Set<string>>(() => new Set(board.muted));
  const [panel, setPanel] = useState<'members' | 'menu' | null>(null);
  const [toast, setToast] = useState('');
  const [editor, setEditor] = useState<{ sx: number; sy: number; world: Pt; value: string } | null>(null);
  const [, bump] = useState(0);
  const [transportKind, setTransportKind] = useState<'supabase' | 'local' | null>(null);

  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const sizeValRef = useRef(size);
  const selRef = useRef(selection);
  const mutedRef = useRef(muted);
  const textModeRef = useRef(textMode);
  const editorRef = useRef(editor);
  const canEdit = isOwner || !muted.has(me.id);
  const canEditRef = useRef(canEdit);
  const toastTimer = useRef<number | undefined>(undefined);
  // Os manipuladores de ponteiro/teclado leem estas cópias, para sempre enxergarem o estado mais novo.
  useEffect(() => {
    toolRef.current = tool; colorRef.current = color; sizeValRef.current = size; selRef.current = selection;
    mutedRef.current = muted; textModeRef.current = textMode; editorRef.current = editor; canEditRef.current = canEdit;
  });

  const flash = useCallback((text: string) => { setToast(text); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(''), 2600); }, []);
  const send = useCallback((message: BoardMessage) => transportRef.current?.send(message), []);
  const setSelection = useCallback((ids: string[]) => { selRef.current = ids; setSelectionState(ids); dirty.current = true; }, []);
  const setView = useCallback((view: View) => { viewRef.current = view; dirty.current = true; setZoomPct(Math.round(view.zoom * 100)); }, []);
  const setTool = useCallback((next: Tool) => { setToolState(next); if (next !== 'select') setSelection([]); setEditor(null); }, [setSelection]);

  // ───────── tempo real ─────────
  useEffect(() => {
    const ownerOnline = () => true;
    const known = new Map<string, number>();
    const markSeen = (user: BoardUser) => { known.set(user.id, Date.now()); setMembers((prev) => ({ ...prev, [user.id]: { ...user, seen: Date.now() } })); };
    const transport = openTransport(board.id, (message) => {
      switch (message.t) {
        case 'hello':
          markSeen(message.user);
          setTimeout(() => transport.send({ t: 'ping', user: me }), Math.random() * 300);
          break;
        case 'ping': markSeen(message.user); break;
        case 'bye': setMembers((prev) => { const next = { ...prev }; delete next[message.id]; return next; }); break;
        case 'sync-req': {
          if (doc.size === 0 && mutedRef.current.size === 0) break;
          const reply = () => { transport.send({ t: 'sync', to: message.from, items: doc.items, muted: [...mutedRef.current] }); syncTimers.current.delete(message.from); };
          window.clearTimeout(syncTimers.current.get(message.from));
          syncTimers.current.set(message.from, setTimeout(reply, ownerOnline() && isOwner ? 0 : 150 + Math.random() * 450));
          break;
        }
        case 'sync':
          if (message.to !== me.id) { window.clearTimeout(syncTimers.current.get(message.to)); syncTimers.current.delete(message.to); break; }
          for (const item of message.items) if (!doc.has(item.id)) doc.add(item);
          setMuted((prev) => new Set([...prev, ...message.muted]));
          break;
        case 'add': if (!mutedRef.current.has(message.item.author)) doc.applyRemote(message); break;
        case 'upd': case 'del': case 'live': if (!mutedRef.current.has(message.by)) doc.applyRemote(message); break;
        case 'mod': {
          if (message.by !== board.ownerId) break;
          if (message.action === 'mute' && message.userId) setMuted((prev) => new Set(prev).add(message.userId!));
          if (message.action === 'unmute' && message.userId) setMuted((prev) => { const next = new Set(prev); next.delete(message.userId!); return next; });
          if (message.action === 'kick' && message.userId === me.id) { router.replace(`${backHref}?aviso=removido`); }
          if (message.action === 'clear') { doc.clear(); history.clear(); setSelection([]); }
          break;
        }
      }
    }, () => { transport.send({ t: 'hello', user: me }); transport.send({ t: 'sync-req', from: me.id }); });
    transportRef.current = transport;
    setTransportKind(transport.kind);
    const ping = setInterval(() => transport.send({ t: 'ping', user: me }), 5000);
    const prune = setInterval(() => setMembers((prev) => {
      const now = Date.now(); const next: Record<string, Member> = {};
      for (const [id, member] of Object.entries(prev)) if (now - member.seen < ONLINE_MS) next[id] = member;
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    }), 4000);
    return () => { clearInterval(ping); clearInterval(prune); transport.send({ t: 'bye', id: me.id }); transport.close(); transportRef.current = null; };
  }, [board.id, board.ownerId, doc, history, me, isOwner, router, backHref, setSelection]);

  // presença no servidor (lista de quadros, lotação e expulsões)
  useEffect(() => {
    let alive = true;
    const beat = async () => {
      try {
        const res = await fetch(`/api/boards/${board.id}/presence`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        if (!alive || res.ok) return;
        const data = await res.json().catch(() => ({})) as { reason?: string };
        router.replace(`${backHref}?aviso=${data.reason ?? 'indisponivel'}`);
      } catch { /* sem rede: tenta no próximo ciclo */ }
    };
    void beat();
    const timer = setInterval(beat, 20_000);
    const leave = () => navigator.sendBeacon?.(`/api/boards/${board.id}/presence`, new Blob([JSON.stringify({ leave: true })], { type: 'application/json' }));
    window.addEventListener('pagehide', leave);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('pagehide', leave); leave(); };
  }, [board.id, router, backHref]);

  // ───────── desenho na tela ─────────
  useEffect(() => {
    chalkRef.current = document.createElement('canvas');
    const container = containerRef.current!;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { w: rect.width, h: rect.height, dpr };
      for (const canvas of [canvasRef.current!, chalkRef.current!]) { canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); }
      dirty.current = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const unsubscribe = doc.subscribe(() => { dirty.current = true; });
    let raf = 0;
    const font = boardFontFamily();
    const tick = () => {
      if (dirty.current && canvasRef.current && chalkRef.current) {
        dirty.current = false;
        const { w, h, dpr } = sizeRef.current;
        const live = [...doc.live.values()].map(({ color, size, pts }) => ({ color, size, pts }));
        const g = gesture.current;
        if (g?.kind === 'draw') live.push({ color: g.color, size: g.size, pts: g.pts });
        const items = draftRect.current ? [...doc.items, draftRect.current] : doc.items;
        const selected = selRef.current.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
        drawScene(canvasRef.current.getContext('2d')!, {
          chalk: chalkRef.current, width: w, height: h, dpr, view: viewRef.current, items, live, textFont: font,
          onImageLoad: () => { dirty.current = true; }, selection: selected, marquee: g?.kind === 'marquee' ? g.rect : null,
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); unsubscribe(); };
  }, [doc]);

  // ───────── operações de edição (local + envio) ─────────
  const authorId = me.id;
  const commitAdd = useCallback((item: BoardItem) => {
    doc.add(item); send({ t: 'add', item }); history.push({ kind: 'add', items: [item] }); bump((n) => n + 1);
  }, [doc, history, send]);

  const flushPending = useCallback(() => {
    if (pendingTimer.current) { clearTimeout(pendingTimer.current); pendingTimer.current = null; }
    for (const [id, patch] of pending.current) send({ t: 'upd', id, by: authorId, patch });
    pending.current.clear();
  }, [authorId, send]);
  const queueUpdate = useCallback((id: string, patch: Partial<Transform> & { color?: string }) => {
    doc.update(id, patch);
    pending.current.set(id, { ...pending.current.get(id), ...patch });
    pendingTimer.current ??= setTimeout(() => { pendingTimer.current = null; flushPending(); }, 60);
  }, [doc, flushPending]);

  const removeItems = useCallback((ids: string[]) => {
    const items = ids.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
    if (!items.length) return;
    doc.remove(items.map((i) => i.id)); send({ t: 'del', ids: items.map((i) => i.id), by: authorId });
    history.push({ kind: 'del', items }); setSelection([]); bump((n) => n + 1);
  }, [doc, history, send, authorId, setSelection]);

  const runHistory = useCallback((direction: 'undo' | 'redo') => {
    const entry: HistoryEntry | undefined = direction === 'undo' ? history.popUndo() : history.popRedo();
    if (!entry) return;
    for (const message of applyHistory(doc, entry, direction, authorId)) send(message);
    setSelection(selRef.current.filter((id) => doc.has(id))); bump((n) => n + 1);
  }, [doc, history, send, authorId, setSelection]);

  const changeColor = useCallback((next: string) => {
    setColorState(next);
    const ids = selRef.current.filter((id) => { const item = doc.get(id); return item && 'color' in item; });
    if (!ids.length || !canEditRef.current) return;
    const changes = ids.map((id) => ({ id, before: { color: (doc.get(id) as StrokeItem).color }, after: { color: next } }));
    for (const change of changes) { doc.update(change.id, change.after); send({ t: 'upd', id: change.id, by: authorId, patch: change.after }); }
    history.push({ kind: 'upd', changes });
  }, [doc, history, send, authorId]);

  const changeSize = useCallback((next: number) => {
    setSizeState(next);
  }, []);

  // ───────── ponteiro ─────────
  const point = (event: { clientX: number; clientY: number }): { s: Pt; w: Pt } => {
    const rect = containerRef.current!.getBoundingClientRect();
    const s = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    return { s, w: screenToWorld(viewRef.current, s.x, s.y) };
  };
  const hitTop = (w: Pt): BoardItem | null => {
    const slack = 6 / viewRef.current.zoom;
    const items = doc.items;
    for (let i = items.length - 1; i >= 0; i--) if (hitItem(items[i], w, slack)) return items[i];
    return null;
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (editor) { commitEditor(); }
    const { s, w } = point(event);
    containerRef.current!.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, s);
    const view = viewRef.current;
    // dois dedos: zoom e movimento do quadro
    if (pointers.current.size === 2) {
      gesture.current = null; draftRect.current = null;
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      return;
    }
    const panning = event.button === 1 || spaceDown.current || toolRef.current === 'hand';
    if (panning) { gesture.current = { kind: 'pan', sx: s.x, sy: s.y, view }; return; }
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const t = toolRef.current;
    if (!canEditRef.current && t !== 'select') { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    if (t === 'pen') {
      const id = uid(authorId);
      gesture.current = { kind: 'draw', id, pts: [w.x, w.y], sent: 0, color: colorRef.current, size: sizeValRef.current };
      dirty.current = true;
    } else if (t === 'eraser') {
      gesture.current = { kind: 'erase', erased: [] }; eraseAt(w);
    } else if (t === 'rect') {
      gesture.current = { kind: 'rect', start: w, end: w };
    } else if (t === 'text') {
      // O campo de texto só abre ao SOLTAR: abrir no clique faria o navegador tirar o foco dele logo em seguida.
      gesture.current = { kind: 'text', sx: s.x, sy: s.y, world: w };
    } else if (t === 'select') {
      selectDown(w, event.shiftKey);
    }
  };

  const eraseAt = (w: Pt) => {
    const g = gesture.current;
    if (g?.kind !== 'erase') return;
    const item = hitTop(w);
    if (!item) return;
    g.erased.push(item);
    doc.remove([item.id]); send({ t: 'del', ids: [item.id], by: authorId });
  };

  const selectDown = (w: Pt, additive: boolean) => {
    const view = viewRef.current;
    const sel = selRef.current.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
    if (sel.length === 1 && canEditRef.current) {
      const item = sel[0], handles = handlePoints(item, view), reach = 11 / view.zoom;
      const c = centerOf(localBounds(item)); const center = { x: c.x + item.tf.x, y: c.y + item.tf.y };
      if (Math.hypot(w.x - handles.rotate.x, w.y - handles.rotate.y) <= reach) {
        gesture.current = { kind: 'rotate', id: item.id, center, a0: Math.atan2(w.y - center.y, w.x - center.x), tf: item.tf }; return;
      }
      if (handles.corners.some((p) => Math.hypot(w.x - p.x, w.y - p.y) <= reach)) {
        gesture.current = { kind: 'scale', id: item.id, center, d0: Math.max(1, Math.hypot(w.x - center.x, w.y - center.y)), tf: item.tf }; return;
      }
    }
    const hit = hitTop(w);
    if (hit) {
      let ids = selRef.current;
      if (additive) ids = ids.includes(hit.id) ? ids.filter((id) => id !== hit.id) : [...ids, hit.id];
      else if (!ids.includes(hit.id)) ids = [hit.id];
      setSelection(ids);
      if (canEditRef.current && ids.includes(hit.id)) gesture.current = { kind: 'move', start: w, items: ids.map((id) => ({ id, tf: doc.get(id)!.tf })) };
    } else {
      if (!additive) setSelection([]);
      gesture.current = { kind: 'marquee', start: w, rect: { x: w.x, y: w.y, w: 0, h: 0 }, additive };
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const { s, w } = point(event);
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, s);
    const g = gesture.current;
    if (!g) return;
    const view = viewRef.current;
    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const zoomed = zoomAt(view, g.mid.x, g.mid.y, g.zoom * dist / Math.max(1, g.dist));
      setView({ ...zoomed, x: zoomed.x - (mid.x - g.mid.x) / zoomed.zoom, y: zoomed.y - (mid.y - g.mid.y) / zoomed.zoom });
      return;
    }
    if (g.kind === 'pan') { setView({ ...g.view, x: g.view.x - (s.x - g.sx) / g.view.zoom, y: g.view.y - (s.y - g.sy) / g.view.zoom }); return; }
    if (g.kind === 'draw') {
      const n = g.pts.length;
      if (Math.hypot(w.x - g.pts[n - 2], w.y - g.pts[n - 1]) < 0.8 / view.zoom) return;
      g.pts.push(w.x, w.y); dirty.current = true;
      if (g.pts.length - g.sent >= 8) { send({ t: 'live', id: g.id, by: authorId, color: g.color, size: g.size, pts: g.pts.slice(Math.max(0, g.sent - 2)), reset: g.sent === 0 }); g.sent = g.pts.length; }
    } else if (g.kind === 'erase') eraseAt(w);
    else if (g.kind === 'rect') {
      g.end = w; const r = normalizeRect(g.start, w);
      draftRect.current = { id: 'draft', type: 'rect', author: authorId, color: colorRef.current, size: sizeValRef.current, w: r.w, h: r.h, tf: { x: r.x, y: r.y, r: 0, s: 1 } };
      dirty.current = true;
    } else if (g.kind === 'move') {
      const dx = w.x - g.start.x, dy = w.y - g.start.y;
      for (const item of g.items) queueUpdate(item.id, { x: item.tf.x + dx, y: item.tf.y + dy });
    } else if (g.kind === 'scale') {
      const s2 = Math.min(40, Math.max(0.05, g.tf.s * Math.hypot(w.x - g.center.x, w.y - g.center.y) / g.d0));
      queueUpdate(g.id, { s: s2 });
    } else if (g.kind === 'rotate') {
      let r = g.tf.r + Math.atan2(w.y - g.center.y, w.x - g.center.x) - g.a0;
      if (event.shiftKey) r = Math.round(r / (Math.PI / 12)) * (Math.PI / 12);
      queueUpdate(g.id, { r });
    } else if (g.kind === 'marquee') {
      g.rect = normalizeRect(g.start, w);
      const hits = doc.items.filter((item) => rectsOverlap(g.rect, worldBounds(item))).map((i) => i.id);
      setSelection(g.additive ? [...new Set([...selRef.current, ...hits])] : hits);
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    const g = gesture.current;
    if (g?.kind === 'pinch') { if (pointers.current.size < 2) gesture.current = null; return; }
    if (!g) return;
    gesture.current = null;
    if (g.kind === 'draw') {
      const item: StrokeItem = { id: g.id, type: 'stroke', author: authorId, color: g.color, size: g.size, pts: g.pts, tf: { x: 0, y: 0, r: 0, s: 1 } };
      send({ t: 'live', id: g.id, by: authorId, color: g.color, size: g.size, pts: g.pts.slice(Math.max(0, g.sent - 2)), reset: g.sent === 0 });
      commitAdd(item);
    } else if (g.kind === 'erase') {
      if (g.erased.length) { history.push({ kind: 'del', items: g.erased }); setSelection([]); bump((n) => n + 1); }
    } else if (g.kind === 'text') {
      setEditor({ sx: g.sx, sy: g.sy, world: g.world, value: '' });
    } else if (g.kind === 'rect') {
      const r = normalizeRect(g.start, g.end); draftRect.current = null;
      if (r.w > 3 && r.h > 3) commitAdd({ id: uid(authorId), type: 'rect', author: authorId, color: colorRef.current, size: sizeValRef.current, w: r.w, h: r.h, tf: { x: r.x, y: r.y, r: 0, s: 1 } });
      dirty.current = true;
    } else if (g.kind === 'move' || g.kind === 'scale' || g.kind === 'rotate') {
      flushPending();
      const ids = g.kind === 'move' ? g.items.map((i) => ({ id: i.id, tf: i.tf })) : [{ id: g.id, tf: g.tf }];
      const changes = ids.map(({ id, tf }) => ({ id, before: { ...tf }, after: { ...(doc.get(id)?.tf ?? tf) } }))
        .filter((c) => c.before.x !== c.after.x || c.before.y !== c.after.y || c.before.r !== c.after.r || c.before.s !== c.after.s);
      if (changes.length) history.push({ kind: 'upd', changes });
      bump((n) => n + 1);
    } else if (g.kind === 'marquee') { dirty.current = true; }
  };

  // ───────── roda do mouse, teclado, colar imagem ─────────
  useEffect(() => {
    const container = containerRef.current!;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      const view = viewRef.current;
      if (event.ctrlKey || event.metaKey) setView(zoomAt(view, event.clientX - rect.left, event.clientY - rect.top, view.zoom * Math.exp(-event.deltaY * 0.0022)));
      else setView({ ...view, x: view.x + event.deltaX / view.zoom, y: view.y + event.deltaY / view.zoom });
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [setView]);

  const addImageFile = useCallback(async (file: Blob) => {
    if (!canEditRef.current) { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    if (doc.items.filter((i) => i.type === 'image').length >= MAX_IMAGES) { flash(`Limite de ${MAX_IMAGES} imagens por quadro.`); return; }
    try {
      flash('Preparando a imagem…');
      const image = await compressImage(file);
      const { w: vw, h: vh } = sizeRef.current, view = viewRef.current;
      const fit = Math.min(1, (vw * 0.5) / image.w / view.zoom, (vh * 0.6) / image.h / view.zoom);
      const w = image.w * fit, h = image.h * fit, center = screenToWorld(view, vw / 2, vh / 2);
      const item: ImageItem = { id: uid(authorId), type: 'image', author: authorId, src: image.src, w, h, tf: { x: center.x - w / 2, y: center.y - h / 2, r: 0, s: 1 } };
      commitAdd(item); setToolState('select'); setSelection([item.id]); setToast('');
    } catch (error) { flash(error instanceof Error ? error.message : 'Não foi possível adicionar a imagem.'); }
  }, [doc, commitAdd, flash, authorId, setSelection]);

  useEffect(() => {
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT');
    const onKey = (event: KeyboardEvent) => {
      if (typing(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      if (event.code === 'Space') { spaceDown.current = true; event.preventDefault(); return; }
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (canEditRef.current) runHistory(event.shiftKey ? 'redo' : 'undo'); return; }
      if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); if (canEditRef.current) runHistory('redo'); return; }
      if (mod && event.key.toLowerCase() === 'a') { event.preventDefault(); setToolState('select'); setSelection(doc.items.map((i) => i.id)); return; }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selRef.current.length && canEditRef.current) { event.preventDefault(); removeItems(selRef.current); return; }
      if (event.key === 'Escape') { setSelection([]); setPanel(null); return; }
      if (!mod && TOOL_KEYS[event.key.toLowerCase()]) setTool(TOOL_KEYS[event.key.toLowerCase()]);
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === 'Space') spaceDown.current = false; };
    const onPaste = (event: ClipboardEvent) => {
      if (typing(event.target)) return;
      const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { event.preventDefault(); void addImageFile(file); }
    };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); window.addEventListener('paste', onPaste);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('paste', onPaste); };
  }, [doc, runHistory, removeItems, setSelection, setTool, addImageFile]);

  // ───────── texto ─────────
  const commitEditor = () => {
    const current = editorRef.current;
    if (!current) return;
    editorRef.current = null;   // o blur que vem depois do Enter não pode confirmar de novo
    setEditor(null);
    const text = (textModeRef.current === 'kana' ? finalizeKana(current.value) : current.value).replace(/\s+$/g, '');
    if (!text.trim()) return;
    const fontSize = fontSizeFor(sizeValRef.current);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `500 ${fontSize}px ${boardFontFamily()}`;
    const lines = text.split('\n');
    const w = Math.max(...lines.map((line) => ctx.measureText(line).width), 4), h = lines.length * fontSize * 1.25;
    const item: TextItem = { id: uid(authorId), type: 'text', author: authorId, color: colorRef.current, size: fontSize, text, w, h, tf: { x: current.world.x, y: current.world.y, r: 0, s: 1 } };
    commitAdd(item);
  };

  // ───────── barras ─────────
  const fitContent = () => {
    const bounds = unionBounds(doc.items);
    const { w, h } = sizeRef.current;
    if (!bounds) { setView({ x: -w / 2, y: -h / 2, zoom: 1 }); return; }
    const zoom = clampZoom(Math.min((w - 260) / Math.max(1, bounds.w), (h - 140) / Math.max(1, bounds.h), 2));
    setView({ zoom, x: bounds.x + bounds.w / 2 - w / 2 / zoom, y: bounds.y + bounds.h / 2 - h / 2 / zoom });
  };
  const zoomBy = (factor: number) => { const { w, h } = sizeRef.current; setView(zoomAt(viewRef.current, w / 2, h / 2, viewRef.current.zoom * factor)); };

  const invite = async () => {
    const link = `${window.location.origin}/quadros/${board.id}`;
    try { await navigator.clipboard.writeText(link); flash('Link de convite copiado!'); }
    catch { window.prompt('Copie o link de convite:', link); }
  };
  const savePdfFile = async () => {
    setPanel(null);
    try { flash('Gerando o PDF…'); if (await savePdf(doc.items, board.name)) flash('PDF salvo.'); else flash('O quadro está vazio: desenhe algo antes de salvar.'); }
    catch { flash('Não foi possível gerar o PDF.'); }
  };
  const toggleFullscreen = () => { setPanel(null); if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); };

  const moderate = async (action: 'mute' | 'unmute' | 'kick', userId: string) => {
    try {
      const res = await fetch(`/api/boards/${board.id}/moderate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, userId }) });
      if (!res.ok) throw new Error();
      send({ t: 'mod', by: me.id, action, userId });
      if (action === 'mute') setMuted((prev) => new Set(prev).add(userId));
      if (action === 'unmute') setMuted((prev) => { const next = new Set(prev); next.delete(userId); return next; });
      if (action === 'kick') setMembers((prev) => { const next = { ...prev }; delete next[userId]; return next; });
    } catch { flash('Não foi possível aplicar a ação.'); }
  };
  const clearAll = () => {
    setPanel(null);
    if (!window.confirm('Apagar todo o quadro para todo mundo?')) return;
    doc.clear(); history.clear(); setSelection([]); send({ t: 'mod', by: me.id, action: 'clear' });
  };
  const closeBoard = async () => {
    if (!window.confirm('Encerrar o quadro? Todo mundo será desconectado.')) return;
    await fetch(`/api/boards/${board.id}`, { method: 'DELETE' }).catch(() => undefined);
    router.replace(backHref);
  };

  const online = useMemo(() => {
    const all: Record<string, Member> = { ...members, [me.id]: { ...me, seen: 0 } };
    return Object.values(all).sort((a, b) => (a.id === board.ownerId ? -1 : b.id === board.ownerId ? 1 : a.name.localeCompare(b.name)));
  }, [members, me, board.ownerId]);
  const selectedItems = selection.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
  const showProps = canEdit && (tool === 'pen' || tool === 'rect' || tool === 'text' || selectedItems.some((i) => 'color' in i));
  const cursor = tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : tool === 'eraser' ? 'cell' : 'crosshair';

  return <div className="board-room" data-testid="board-room">
    <div ref={containerRef} className="board-stage" style={{ cursor }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/')); if (file) void addImageFile(file); }}>
      <canvas ref={canvasRef} className="board-canvas" aria-label="Quadro" />
      {editor && <textarea className="board-text-editor" autoFocus value={editor.value} lang={textMode === 'kana' ? 'ja' : undefined}
        style={{ left: editor.sx, top: editor.sy, color, fontSize: fontSizeFor(size) * zoomPct / 100 }}
        placeholder={textMode === 'kana' ? 'romaji → ひらがな' : 'Escreva aqui'} rows={1}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => setEditor({ ...editor, value: textMode === 'kana' ? romajiToKana(e.target.value) : e.target.value })}
        onBlur={commitEditor}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEditor(); } if (e.key === 'Escape') { e.preventDefault(); setEditor(null); } }} />}
    </div>

    <header className="board-top">
      <Link href={backHref} className="board-back" aria-label="Voltar para os quadros" title="Voltar para os quadros"><ArrowLeft size={18} aria-hidden="true"/></Link>
      <div className="board-title"><h1>{board.name}</h1>{transportKind === 'local' && <span className="board-chip" title="Falta a chave pública do tempo real: só abas deste navegador se enxergam.">modo local</span>}</div>
      <div className="board-top-right">
        <button type="button" className="board-people" aria-expanded={panel === 'members'} onClick={() => setPanel(panel === 'members' ? null : 'members')} aria-label={`${online.length} online, ver membros`}>
          <span className="board-avatars">{online.slice(0, 4).map((m) => <Avatar key={m.id} src={m.avatar} name={m.name} size="sm" className="board-avatar"/>)}</span>
          <Users size={15} aria-hidden="true"/><span>{online.length}<small>/{MAX_PEOPLE}</small></span>
        </button>
        <button type="button" className="board-invite" onClick={invite}><Link2 size={15} aria-hidden="true"/><span className="board-invite-text">Convidar</span></button>
        <div className="board-menu-wrap">
          <button type="button" className="board-icon-btn" aria-label="Mais opções" aria-expanded={panel === 'menu'} onClick={() => setPanel(panel === 'menu' ? null : 'menu')}><MoreHorizontal size={18} aria-hidden="true"/></button>
          {panel === 'menu' && <div className="board-menu" role="menu">
            <button role="menuitem" type="button" onClick={savePdfFile}><Download size={16} aria-hidden="true"/>Salvar como PDF</button>
            <button role="menuitem" type="button" onClick={toggleFullscreen}><Expand size={16} aria-hidden="true"/>Tela cheia</button>
            {isOwner && <button role="menuitem" type="button" onClick={clearAll}><Trash2 size={16} aria-hidden="true"/>Limpar o quadro</button>}
            {isOwner && <button role="menuitem" type="button" className="is-danger" onClick={closeBoard}><Crown size={16} aria-hidden="true"/>Encerrar o quadro</button>}
          </div>}
        </div>
      </div>
    </header>

    {panel === 'members' && <MembersPanel members={online} ownerId={board.ownerId} meId={me.id} muted={muted} isOwner={isOwner} onModerate={moderate} onClose={() => setPanel(null)} />}

    <aside className="board-tools" aria-label="Ferramentas do quadro">
      <div className="board-toolbar" role="toolbar" aria-orientation="vertical">
        {TOOLS.map(({ id, label, key, icon: Icon }) => <button key={id} type="button" className={`board-tool ${tool === id ? 'is-active' : ''}`} aria-pressed={tool === id} aria-label={label} title={`${label} (${key})`} onClick={() => setTool(id)}><Icon size={19} aria-hidden="true"/></button>)}
        <button type="button" className="board-tool" aria-label="Inserir imagem" title="Inserir imagem (ou cole / arraste)" onClick={() => fileRef.current?.click()} disabled={!canEdit}><ImagePlus size={19} aria-hidden="true"/></button>
        <span className="board-sep" />
        <button type="button" className="board-tool" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={() => runHistory('undo')} disabled={!canEdit || !history.canUndo}><Undo2 size={19} aria-hidden="true"/></button>
        <button type="button" className="board-tool" aria-label="Refazer" title="Refazer (Ctrl+Y)" onClick={() => runHistory('redo')} disabled={!canEdit || !history.canRedo}><Redo2 size={19} aria-hidden="true"/></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void addImageFile(file); e.target.value = ''; }} />
      </div>
      {showProps && <div className="board-props">
        <p className="board-props-title">Cor</p>
        <div className="board-colors" role="group" aria-label="Cor">
          {COLORS.map((c) => <button key={c} type="button" className={`board-swatch ${color.toLowerCase() === c ? 'is-active' : ''}`} style={{ background: c }} aria-label={`Cor ${c}`} aria-pressed={color.toLowerCase() === c} onClick={() => changeColor(c)} />)}
          <label className={`board-swatch board-swatch-custom ${COLORS.includes(color.toLowerCase()) ? '' : 'is-active'}`} title="Outra cor" style={COLORS.includes(color.toLowerCase()) ? undefined : { background: color }}>
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff'} onChange={(e) => changeColor(e.target.value)} aria-label="Escolher outra cor" />
          </label>
        </div>
        {(tool === 'pen' || tool === 'rect' || tool === 'text') && <>
          <p className="board-props-title">{tool === 'text' ? 'Tamanho do texto' : 'Espessura'}</p>
          <div className="board-size"><span className="board-dot" style={{ width: Math.max(3, Math.min(24, size)), height: Math.max(3, Math.min(24, size)), background: color }} aria-hidden="true"/>
            <input type="range" min={1} max={40} step={1} value={size} onChange={(e) => changeSize(Number(e.target.value))} aria-label={tool === 'text' ? 'Tamanho do texto' : 'Espessura do traço'} /></div>
        </>}
        {tool === 'text' && <>
          <p className="board-props-title">Escrita</p>
          <div className="board-seg" role="group" aria-label="Tipo de escrita">
            <button type="button" className={textMode === 'normal' ? 'is-active' : ''} aria-pressed={textMode === 'normal'} onClick={() => setTextMode('normal')}>Aa</button>
            <button type="button" className={textMode === 'kana' ? 'is-active' : ''} aria-pressed={textMode === 'kana'} onClick={() => setTextMode('kana')} lang="ja">あ</button>
          </div>
          <p className="board-props-hint">{textMode === 'kana' ? 'Escreva em romaji e vira hiragana.' : 'Texto comum, como você digitar.'}</p>
        </>}
      </div>}
    </aside>

    <div className="board-zoom" role="group" aria-label="Zoom">
      <button type="button" aria-label="Diminuir o zoom" onClick={() => zoomBy(1 / 1.25)}><Minus size={16} aria-hidden="true"/></button>
      <button type="button" className="board-zoom-value" aria-label="Zoom 100%" onClick={() => setView({ ...viewRef.current, zoom: 1 })} title="Voltar para 100%">{zoomPct}%</button>
      <button type="button" aria-label="Aumentar o zoom" onClick={() => zoomBy(1.25)}><Plus size={16} aria-hidden="true"/></button>
      <button type="button" aria-label="Ver tudo" title="Ajustar ao desenho" onClick={fitContent}><ScanSearch size={16} aria-hidden="true"/></button>
    </div>

    {!canEdit && <p className="board-banner" role="status">O dono do quadro silenciou você: você pode olhar, mas não desenhar.</p>}
    {toast && <p className="board-toast" role="status">{toast}</p>}
  </div>;
}
