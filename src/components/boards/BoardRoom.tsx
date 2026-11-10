'use client';
import {BoardHistory} from './BoardHistory';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Cloud, CloudAlert, Crown, Download, Eraser, Expand, Eye, Hand, ImagePlus, Link2, LoaderCircle, MoreHorizontal, MousePointer2, PenLine, Plus, Minus,
  Redo2, ScanSearch, Square, Trash2, Type, Undo2, Users, X,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { BoardDoc, History, applyHistory, type HistoryEntry } from '@/lib/boards/doc';
import {
  hitItem, localBounds, normalizeRect, rectsOverlap, screenToWorld, unionBounds, worldBounds, worldCorners, zoomAt, centerOf, clampZoom,
  type Pt, type Rect, type View,
} from '@/lib/boards/geometry';
import { boardFontFamily, drawScene, handlePoints, pruneRenderCache } from '@/lib/boards/render';
import { openTransport, type BoardTransport } from '@/lib/boards/transport';
import { compressImage } from '@/lib/boards/image';
import { savePdf } from '@/lib/boards/export';
import { cursorInterval, defaultCursorColor, isCursorColor, resolveCursorColors } from '@/lib/boards/cursors';
import { romajiToKana, finalizeKana } from '@/lib/exercises/romaji-input';
import { MAX_PEOPLE, type BoardItem, type BoardKind, type BoardMessage, type BoardUser, type ImageItem, type ItemPatch, type RectItem, type StrokeItem, type TextItem, type Tool, type Transform } from '@/lib/boards/types';
import { MembersPanel, type Member } from './MembersPanel';
import { RemoteCursor } from './RemoteCursor';
import './BoardRoom.css';

interface Props {
  board: { id: string; name: string; ownerId: string; muted: string[]; kind: BoardKind };
  me: BoardUser;
  backHref: string;
}

const COLORS = ['#f4f1ea', '#ff6b6b', '#5aa9ff', '#5ad19a', '#ffd45a'];
const MAX_IMAGES = 8;
const ONLINE_MS = 15_000;
const COLOR_KEY = 'nihongo-board-cursor-color';
const TOOL_KEYS: Record<string, Tool> = { v: 'select', h: 'hand', p: 'pen', e: 'eraser', t: 'text', r: 'rect' };
const TOOLS: { id: Tool; label: string; key: string; icon: typeof PenLine }[] = [
  { id: 'select', label: 'Selecionar', key: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Mover o quadro', key: 'H', icon: Hand },
  { id: 'pen', label: 'Giz', key: 'P', icon: PenLine },
  { id: 'eraser', label: 'Borracha', key: 'E', icon: Eraser },
  { id: 'text', label: 'Texto', key: 'T', icon: Type },
  { id: 'rect', label: 'Retângulo', key: 'R', icon: Square },
];
/** Ferramentas com painel de opções (cor, espessura...). */
const PROP_TOOLS = new Set<Tool>(['pen', 'rect', 'text']);
/** Cada ferramenta guarda o próprio tamanho: mexer na espessura do giz não muda o tamanho do texto (nem do retângulo). */
type SizedTool = 'pen' | 'rect' | 'text';
const DEFAULT_SIZES: Record<SizedTool, number> = { pen: 5, rect: 4, text: 5 };
const isSized = (tool: Tool): tool is SizedTool => tool === 'pen' || tool === 'rect' || tool === 'text';
/** Tipo dos itens do quadro na área de transferência (copiar/colar entre quadros e abas). */
const CLIP_TYPE = 'application/x-nihongo-board';

type Gesture =
  | { kind: 'pan'; sx: number; sy: number; view: View }
  | { kind: 'pinch'; dist: number; mid: Pt; view: View }
  | { kind: 'draw'; id: string; pts: number[]; sent: number; color: string; size: number }
  | { kind: 'erase'; erased: BoardItem[] }
  | { kind: 'rect'; start: Pt; end: Pt }
  | { kind: 'text'; sx: number; sy: number; world: Pt; editId?: string }
  | { kind: 'move'; start: Pt; items: { id: string; tf: Transform }[] }
  | { kind: 'scale'; id: string; center: Pt; d0: number; tf: Transform }
  | { kind: 'rotate'; id: string; center: Pt; a0: number; tf: Transform }
  | { kind: 'marquee'; start: Pt; rect: Rect; additive: boolean };

/** Cursor de outra pessoa: `x`,`y` = onde está desenhado agora (suavizado), `tx`,`ty` = última posição recebida, `sx`,`sy` = último px escrito. */
interface EditorState { sx: number; sy: number; world: Pt; value: string; fontSize: number; scale: number; color: string; editId?: string }
interface CursorState { x: number; y: number; tx: number; ty: number; sx: number; sy: number }

const uid = (() => { let n = 0; return (me: string) => `${me.slice(0, 6)}${Date.now().toString(36)}${(n++).toString(36)}`; })();
const fontSizeFor = (size: number) => Math.round(16 + size * 2.2);
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Pontos do giz com 1 casa decimal: invisível na tela e deixa o quadro ~3× menor (no tempo real e no salvo). */
const roundPts = (pts: number[]) => pts.map(r1);

/** Quadro salvo: espera tanto depois da última mudança para salvar (e nunca mais que SAVE_MAX_WAIT_MS com mudanças pendentes). */
const SAVE_DEBOUNCE_MS = 2500;
const SAVE_MAX_WAIT_MS = 10_000;
/** Ao abrir, dá esse tempo para alguém da sala mandar o quadro ao vivo antes de usar a cópia salva (que pode estar segundos atrás). */
const LOAD_WAIT_MS = 1200;
/** Corpo que o navegador ainda envia ao fechar a aba (limite do `keepalive`). */
const KEEPALIVE_MAX = 60_000;
type SaveState = 'loading' | 'saved' | 'pending' | 'saving' | 'error' | 'load-error';
/** Comprime no navegador antes de enviar (o servidor confere e guarda como veio); sem suporte, manda o JSON puro. */
async function packForUpload(json: string): Promise<{ body: Blob | string; type: string }> {
  if (typeof CompressionStream === 'undefined') return { body: json, type: 'application/json' };
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
  return { body: await new Response(stream).blob(), type: 'application/gzip' };
}
/** Escreve a posição na tela só quando mudou (no máximo uma escrita de estilo por cursor por quadro, sem passar pelo React). */
function placeCursor(el: HTMLDivElement, c: CursorState, view: View) {
  const sx = (c.x - view.x) * view.zoom, sy = (c.y - view.y) * view.zoom;
  if (Math.abs(sx - c.sx) < 0.05 && Math.abs(sy - c.sy) < 0.05) return;
  c.sx = sx; c.sy = sy;
  el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
}
const readStoredColor = () => { try { const c = localStorage.getItem(COLOR_KEY); return isCursorColor(c) ? c : null; } catch { return null; } };
const watchStoredColor = (onChange: () => void) => { window.addEventListener('storage', onChange); return () => window.removeEventListener('storage', onChange); };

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
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1, left: 0, top: 0 });
  const dirty = useRef(true);
  const viewRef = useRef<View>({ x: -200, y: -120, zoom: 1 });
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const spaceDown = useRef(false);
  const pending = useRef(new Map<string, Partial<Transform> & { color?: string }>());
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRect = useRef<RectItem | null>(null);
  const syncTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Cursores. As posições ficam FORA do React: o laço de desenho as suaviza e escreve direto nos elementos.
  const cursors = useRef(new Map<string, CursorState>());
  const cursorEls = useRef(new Map<string, HTMLDivElement>());
  const myCursor = useRef<{ s: Pt | null; dirty: boolean; sent: number; shown: boolean }>({ s: null, dirty: false, sent: 0, shown: false });
  const othersRef = useRef(0);
  const followRef = useRef<{ id: string; snap: boolean } | null>(null);
  const lastSeen = useRef(new Map<string, number>());
  const colorsRef = useRef(new Map<string, string>());
  // Quadro salvo: nada é salvo antes de a cópia salva ser carregada (senão um quadro vazio apagaria o salvo).
  const loadedRef = useRef(board.kind !== 'saved');
  const gotSyncRef = useRef(false);
  const lastSavedRef = useRef<readonly BoardItem[] | null>(null);
  const amSaverRef = useRef(false);
  const saveNow = useRef<() => Promise<boolean>>(async () => true);

  const [tool, setToolState] = useState<Tool>('pen');
  const [color, setColorState] = useState(COLORS[0]);
  const [sizes, setSizes] = useState<Record<SizedTool, number>>(DEFAULT_SIZES);
  const [textMode, setTextMode] = useState<'normal' | 'kana'>('normal');
  const [selection, setSelectionState] = useState<string[]>([]);
  const [zoomPct, setZoomPct] = useState(100);
  const [members, setMembers] = useState<Record<string, Member>>({});
  // Cor do cursor: a escolhida nesta visita, senão a preferida guardada neste navegador, senão uma derivada do id.
  // `cs` = desde quando eu peço essa cor (desempate). A preferência é lida como "sistema externo" para o HTML do servidor bater.
  const storedColor = useSyncExternalStore(watchStoredColor, readStoredColor, () => null);
  const [claim, setClaim] = useState<{ color: string | null; cs: number }>(() => ({ color: null, cs: Date.now() }));
  const myColor = claim.color ?? storedColor ?? defaultCursorColor(me.id);
  const [cursorTools, setCursorTools] = useState<Record<string, Tool>>({});
  const [following, setFollowing] = useState<string | null>(null);
  const [propsOpen, setPropsOpen] = useState(true);
  const saved = board.kind === 'saved';
  const [saveState, setSaveState] = useState<SaveState>(saved ? 'loading' : 'saved');
  const [saveError, setSaveError] = useState('');
  const [muted, setMuted] = useState<Set<string>>(() => new Set(board.muted));
  const [panel, setPanel] = useState<'members' | 'menu' | null>(null);
  const [toast, setToast] = useState('');
  const [transportError,setTransportError]=useState('');
  const contentVersion=useRef(0);
  const pendingRevision=useRef<{items:readonly BoardItem[];id:string}|null>(null);
  /** Campo de texto aberto: texto novo (`editId` vazio) ou edição de um texto já colocado (fonte, escala e cor vêm do item). */
  const [editor, setEditorState] = useState<EditorState | null>(null);
  const [, bump] = useState(0);
  const [transportKind, setTransportKind] = useState<'supabase' | 'local' | null>(null);

  const meUser = useMemo<BoardUser>(() => ({ ...me, color: myColor, cs: claim.cs }), [me, myColor, claim.cs]);
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const sizesRef = useRef(sizes);
  const clipboard = useRef<{ items: BoardItem[]; sig: string; pastes: number } | null>(null);
  const selRef = useRef(selection);
  const mutedRef = useRef(muted);
  const textModeRef = useRef(textMode);
  const editorRef = useRef(editor);
  const meRef = useRef(meUser);
  const canEdit = isOwner || !muted.has(me.id);
  const canEditRef = useRef(canEdit);
  const toastTimer = useRef<number | undefined>(undefined);
  // Os manipuladores de ponteiro/teclado leem estas cópias, para sempre enxergarem o estado mais novo.
  useEffect(() => {
    toolRef.current = tool; colorRef.current = color; sizesRef.current = sizes; selRef.current = selection;
    mutedRef.current = muted; textModeRef.current = textMode; editorRef.current = editor; canEditRef.current = canEdit; meRef.current = meUser;
  });

  // O ref muda na hora (o blur depois do Enter não confirma de novo) e o texto em edição some do canvas enquanto o campo está aberto.
  const setEditor = useCallback((next: EditorState | null) => { editorRef.current = next; setEditorState(next); dirty.current = true; }, []);
  const flash = useCallback((text: string) => { setToast(text); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(''), 2600); }, []);
  const send = useCallback((message: BoardMessage) => transportRef.current?.send(message), []);
  const setSelection = useCallback((ids: string[]) => { selRef.current = ids; setSelectionState(ids); dirty.current = true; }, []);
  // a posição do meu cursor NO QUADRO muda quando a visão anda, mesmo com o mouse parado
  const setView = useCallback((view: View) => { viewRef.current = view; dirty.current = true; myCursor.current.dirty = true; setZoomPct(Math.round(view.zoom * 100)); }, []);
  const setTool = useCallback((next: Tool) => { toolRef.current = next; setToolState(next); if (next !== 'select') setSelection([]); setEditor(null); myCursor.current.dirty = true; }, [setSelection, setEditor]);
  /** Clicar na ferramenta que já está ativa mostra/esconde o painel de opções; trocar de ferramenta sempre o mostra. */
  const pickTool = useCallback((next: Tool) => {
    if (next === toolRef.current) { setPropsOpen((open) => !open); return; }
    setTool(next); setPropsOpen(true);
  }, [setTool]);
  const stopFollow = useCallback(() => { if (followRef.current) { followRef.current = null; setFollowing(null); } }, []);

  // ───────── cursores das outras pessoas ─────────
  const dropCursor = useCallback((id: string) => {
    cursors.current.delete(id);
    setCursorTools((prev) => { if (!(id in prev)) return prev; const next = { ...prev }; delete next[id]; return next; });
  }, []);
  const moveCursor = useCallback((id: string, x: number, y: number, cursorTool: Tool) => {
    const c = cursors.current.get(id);
    if (c) { c.tx = x; c.ty = y; } else cursors.current.set(id, { x, y, tx: x, ty: y, sx: NaN, sy: NaN });
    // só re-renderiza quando o ícone muda (ou o cursor aparece)
    setCursorTools((prev) => (prev[id] === cursorTool ? prev : { ...prev, [id]: cursorTool }));
  }, []);

  // ───────── tempo real ─────────
  useEffect(() => {
    // Só re-renderiza a sala quando alguém entra, sai ou muda nome/foto/cor; o "visto por último" de cada ping fica num ref.
    const markSeen = (user: BoardUser) => {
      lastSeen.current.set(user.id, Date.now());
      setMembers((prev) => {
        const old = prev[user.id];
        if (old && old.name === user.name && old.avatar === user.avatar && old.color === user.color && old.cs === user.cs) return prev;
        return { ...prev, [user.id]: user };
      });
    };
    const forget = (id: string) => {
      lastSeen.current.delete(id); dropCursor(id); doc.pruneLive(Infinity, id);
      if (followRef.current?.id === id) { followRef.current = null; setFollowing(null); }
      setMembers((prev) => { if (!(id in prev)) return prev; const next = { ...prev }; delete next[id]; return next; });
    };
    const transport = openTransport(board.id, (message) => {
      switch (message.t) {
        case 'hello':
          markSeen(message.user);
          setTimeout(() => { transport.send({ t: 'ping', user: meRef.current }); myCursor.current.dirty = true; }, Math.random() * 300);
          break;
        case 'ping': markSeen(message.user); break;
        case 'bye': forget(message.id); break;
        case 'sync-req': {
          if (doc.size === 0 && mutedRef.current.size === 0) break;
          const reply = () => { transport.send({ t: 'sync', to: message.from, items: doc.items, muted: [...mutedRef.current] }); syncTimers.current.delete(message.from); };
          window.clearTimeout(syncTimers.current.get(message.from));
          // o dono responde na hora; os outros esperam um pouco e desistem se alguém responder antes
          syncTimers.current.set(message.from, setTimeout(reply, isOwner ? 0 : 150 + Math.random() * 450));
          break;
        }
        case 'sync':
          if(message.by&&mutedRef.current.has(message.by))break;
          if (message.to !== me.id) { window.clearTimeout(syncTimers.current.get(message.to)); syncTimers.current.delete(message.to); break; }
          gotSyncRef.current = true;
          for (const item of message.items) if (!doc.has(item.id)) doc.add(item);
          setMuted((prev) => new Set([...prev, ...message.muted]));
          break;
        case 'add': if (!mutedRef.current.has(message.item.author)) doc.applyRemote(message); break;
        case 'live': {
          if (mutedRef.current.has(message.by)) break;
          doc.applyRemote(message);
          // quem está desenhando não manda a posição do cursor à parte: o último ponto do traço já diz onde ele está
          const n = message.pts.length;
          if (n >= 2) moveCursor(message.by, message.pts[n - 2], message.pts[n - 1], 'pen');
          break;
        }
        case 'upd': case 'del': if (!mutedRef.current.has(message.by)) doc.applyRemote(message); break;
        case 'cur':
          if (message.hide) dropCursor(message.by);
          else if (typeof message.x === 'number' && typeof message.y === 'number') moveCursor(message.by, message.x, message.y, message.tool ?? 'select');
          break;
        case 'mod': {
          if (message.by !== board.ownerId) break;
          if (message.action === 'mute' && message.userId) setMuted((prev) => new Set(prev).add(message.userId!));
          if (message.action === 'unmute' && message.userId) setMuted((prev) => { const next = new Set(prev); next.delete(message.userId!); return next; });
          if (message.action === 'kick' && message.userId === me.id) { router.replace(`${backHref}?aviso=removido`); }
          else if (message.action === 'kick' && message.userId) forget(message.userId);
          if (message.action === 'clear') { doc.clear(); history.clear(); setSelection([]); }
          break;
        }
      }
    }, () => { setTransportError('');transport.send({ t: 'hello', user: meRef.current }); transport.send({ t: 'sync-req', from: me.id }); },setTransportError);
    transportRef.current = transport;
    setTransportKind(transport.kind);
    const ping = setInterval(() => transport.send({ t: 'ping', user: meRef.current }), 5000);
    // Todos já me MOSTRAM com a cor que a regra me deu; se ela não é a que eu peço (outra pessoa a tinha antes), passo a pedi-la,
    // com horário novo: assim ela fica minha de verdade e um recém-chegado que peça a mesma cor é quem troca.
    const adopt = setInterval(() => {
      const resolved = colorsRef.current.get(me.id);
      if (resolved && resolved !== meRef.current.color) setClaim({ color: resolved, cs: Date.now() });
    }, 1000);
    const prune = setInterval(() => {
      doc.pruneLive(8000);   // traço "em andamento" sem novidade há 8 s: o fim se perdeu
      const now = Date.now();
      for (const [id, seen] of lastSeen.current) if (now - seen >= ONLINE_MS) forget(id);
    }, 4000);
    return () => { clearInterval(ping); clearInterval(prune); clearInterval(adopt); transport.send({ t: 'bye', id: me.id }); transport.close(); transportRef.current = null; };
  }, [board.id, board.ownerId, doc, history, me.id, isOwner, router, backHref, setSelection, dropCursor, moveCursor]);

  // Avisa a sala na hora quando a minha cor muda (sem esperar o próximo ping).
  useEffect(() => { transportRef.current?.send({ t: 'ping', user: meUser }); }, [meUser]);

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
      sizeRef.current = { w: rect.width, h: rect.height, dpr, left: rect.left, top: rect.top };
      for (const canvas of [canvasRef.current!, chalkRef.current!]) { canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); }
      dirty.current = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    // imagens e contornos de itens apagados saem da memória (com folga, para não varrer a cada traço)
    let pruneTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = doc.subscribe(() => {
      dirty.current = true;
      pruneTimer ??= setTimeout(() => { pruneTimer = undefined; pruneRenderCache(new Set(doc.items.map((i) => i.id))); }, 3000);
    });

    /** Espectar: leva a visão até o cursor da pessoa (salto na primeira vez) e depois a acompanha suavemente. */
    const stepFollow = (dt: number) => {
      const follow = followRef.current;
      const c = follow && cursors.current.get(follow.id);
      if (!follow || !c) return;
      const view = viewRef.current, { w, h } = sizeRef.current;
      const goal = { x: c.x - w / 2 / view.zoom, y: c.y - h / 2 / view.zoom };
      const k = follow.snap ? 1 : 1 - Math.exp(-dt / 140);
      follow.snap = false;
      if (Math.abs(goal.x - view.x) * view.zoom < 0.05 && Math.abs(goal.y - view.y) * view.zoom < 0.05) return;
      viewRef.current = { zoom: view.zoom, x: view.x + (goal.x - view.x) * k, y: view.y + (goal.y - view.y) * k };
      dirty.current = true;
    };

    /** Suaviza os cursores recebidos, posiciona os elementos e envia o meu (no ritmo de `cursorInterval`). */
    const stepCursors = (dt: number, now: number) => {
      const interval = cursorInterval(othersRef.current);
      const k = 1 - Math.exp(-dt / Math.min(110, Math.max(45, interval * 0.5)));
      for (const [id, c] of cursors.current) {
        const dx = c.tx - c.x, dy = c.ty - c.y;
        if (Math.abs(dx) + Math.abs(dy) < 0.01) { c.x = c.tx; c.y = c.ty; } else { c.x += dx * k; c.y += dy * k; }
        const el = cursorEls.current.get(id);
        if (el) placeCursor(el, c, viewRef.current);
      }
      const mine = myCursor.current;
      if (!mine.dirty || !mine.s || now - mine.sent < interval || gesture.current?.kind === 'draw') return;
      const p = screenToWorld(viewRef.current, mine.s.x, mine.s.y);
      const panning = spaceDown.current || gesture.current?.kind === 'pan';
      transportRef.current?.send({ t: 'cur', by: me.id, x: r1(p.x), y: r1(p.y), tool: panning ? 'hand' : toolRef.current });
      mine.dirty = false; mine.sent = now; mine.shown = true;
    };

    let raf = 0, last = performance.now();
    const font = boardFontFamily();
    const tick = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - last)); last = now;
      stepFollow(dt);
      if (dirty.current && canvasRef.current && chalkRef.current) {
        dirty.current = false;
        const { w, h, dpr } = sizeRef.current;
        const live = [...doc.live].map(([id, { color, size, pts }]) => ({ id, color, size, pts }));
        const g = gesture.current;
        if (g?.kind === 'draw') live.push({ id: g.id, color: g.color, size: g.size, pts: g.pts });
        const editing = editorRef.current?.editId;
        const base = editing ? doc.items.filter((i) => i.id !== editing) : doc.items;
        const items = draftRect.current ? [...base, draftRect.current] : base;
        const selected = selRef.current.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
        drawScene(canvasRef.current.getContext('2d')!, {
          chalk: chalkRef.current, width: w, height: h, dpr, view: viewRef.current, items, live, textFont: font,
          onImageLoad: () => { dirty.current = true; }, selection: selected, marquee: g?.kind === 'marquee' ? g.rect : null,
        });
      }
      stepCursors(dt, now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); unsubscribe(); clearTimeout(pruneTimer); };
  }, [doc, me.id]);

  const hideMyCursor = useCallback(() => {
    const mine = myCursor.current;
    mine.s = null; mine.dirty = false;
    if (mine.shown) { mine.shown = false; transportRef.current?.send({ t: 'cur', by: me.id, hide: true }); }
  }, [me.id]);
  useEffect(() => {
    const onVisibility = () => { if (document.hidden) hideMyCursor(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [hideMyCursor]);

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

  // ───────── ponteiro ─────────
  const point = (event: { clientX: number; clientY: number }): { s: Pt; w: Pt } => {
    const { left, top } = sizeRef.current;   // medido no redimensionamento: ler o layout a cada movimento custa caro
    const s = { x: event.clientX - left, y: event.clientY - top };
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
    stopFollow();
    const { s, w } = point(event);
    myCursor.current.s = s; myCursor.current.dirty = true;
    containerRef.current!.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, s);
    const view = viewRef.current;
    // dois dedos: zoom e movimento do quadro
    if (pointers.current.size >= 2) {
      abandonGesture();
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view };
      return;
    }
    const panning = event.button === 1 || spaceDown.current || toolRef.current === 'hand';
    if (panning) { gesture.current = { kind: 'pan', sx: s.x, sy: s.y, view }; return; }
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const t = toolRef.current;
    if (!canEditRef.current && t !== 'select') { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    if (t === 'pen') {
      const id = uid(authorId);
      gesture.current = { kind: 'draw', id, pts: [w.x, w.y], sent: 0, color: colorRef.current, size: sizesRef.current.pen };
      dirty.current = true;
    } else if (t === 'eraser') {
      gesture.current = { kind: 'erase', erased: [] }; eraseAt(w);
    } else if (t === 'rect') {
      gesture.current = { kind: 'rect', start: w, end: w };
    } else if (t === 'text') {
      // O campo de texto só abre ao SOLTAR: abrir no clique faria o navegador tirar o foco dele logo em seguida.
      // Clicar num texto que já existe abre ele para editar.
      const hit = hitTop(w);
      gesture.current = { kind: 'text', sx: s.x, sy: s.y, world: w, editId: hit?.type === 'text' ? hit.id : undefined };
    } else if (t === 'select') {
      selectDown(w, event.shiftKey);
    }
  };

  /**
   * O primeiro dedo de uma pinça já tinha começado um gesto: desfaz o que não deve ficar. O traço começado já foi
   * mandado aos outros em pedaços; sem o aviso de cancelamento ele ficava preso na tela deles, sem poder ser apagado.
   */
  const abandonGesture = () => {
    const g = gesture.current;
    gesture.current = null; draftRect.current = null; dirty.current = true;
    if (g?.kind === 'draw' && g.sent > 0) send({ t: 'del', ids: [g.id], by: authorId });
    else if (g?.kind === 'erase' && g.erased.length) { history.push({ kind: 'del', items: g.erased }); bump((n) => n + 1); }
    else if (g?.kind === 'move' || g?.kind === 'scale' || g?.kind === 'rotate') {
      flushPending();
      const before = g.kind === 'move' ? g.items : [{ id: g.id, tf: g.tf }];
      for (const { id, tf } of before) { doc.update(id, tf); send({ t: 'upd', id, by: authorId, patch: tf }); }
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
    myCursor.current.s = s; myCursor.current.dirty = true;
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, s);
    const g = gesture.current;
    if (!g) return;
    const view = viewRef.current;
    if (g.kind === 'pinch') {
      if (pointers.current.size < 2) return;
      // Pinça natural: o ponto do quadro que estava entre os dedos no começo continua entre os dedos.
      // Tudo é calculado a partir da visão do INÍCIO do gesto (somar sobre a visão atual acumulava o deslocamento).
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const anchor = screenToWorld(g.view, g.mid.x, g.mid.y);
      const zoom = clampZoom(g.view.zoom * dist / Math.max(1, g.dist));
      setView({ zoom, x: anchor.x - mid.x / zoom, y: anchor.y - mid.y / zoom });
      return;
    }
    if (g.kind === 'pan') { setView({ ...g.view, x: g.view.x - (s.x - g.sx) / g.view.zoom, y: g.view.y - (s.y - g.sy) / g.view.zoom }); return; }
    if (g.kind === 'draw') {
      const n = g.pts.length;
      if (Math.hypot(w.x - g.pts[n - 2], w.y - g.pts[n - 1]) < 0.8 / view.zoom) return;
      g.pts.push(w.x, w.y); dirty.current = true;
      if (g.pts.length - g.sent >= 8) { send({ t: 'live', id: g.id, by: authorId, color: g.color, size: g.size, pts: roundPts(g.pts.slice(Math.max(0, g.sent - 2))), reset: g.sent === 0 }); g.sent = g.pts.length; }
    } else if (g.kind === 'erase') eraseAt(w);
    else if (g.kind === 'rect') {
      g.end = w; const r = normalizeRect(g.start, w);
      draftRect.current = { id: 'draft', type: 'rect', author: authorId, color: colorRef.current, size: sizesRef.current.rect, w: r.w, h: r.h, tf: { x: r.x, y: r.y, r: 0, s: 1 } };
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
      const next = g.additive ? [...new Set([...selRef.current, ...hits])] : hits;
      const cur = selRef.current;
      // só passa pelo React quando a seleção muda de fato; a moldura em si é desenhada pelo canvas
      if (next.length !== cur.length || next.some((id, i) => id !== cur[i])) setSelection(next);
      else dirty.current = true;
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (event.pointerType === 'touch' && pointers.current.size === 0) hideMyCursor();   // no toque o "cursor" é o dedo: some ao soltar
    const g = gesture.current;
    if (g?.kind === 'pinch') { if (pointers.current.size < 2) gesture.current = null; return; }
    if (!g) return;
    gesture.current = null;
    myCursor.current.dirty = true;   // ex.: terminou um traço ou um arrasto do quadro: o cursor volta a ser enviado
    if (g.kind === 'draw') {
      const item: StrokeItem = { id: g.id, type: 'stroke', author: authorId, color: g.color, size: g.size, pts: roundPts(g.pts), tf: { x: 0, y: 0, r: 0, s: 1 } };
      send({ t: 'live', id: g.id, by: authorId, color: g.color, size: g.size, pts: roundPts(g.pts.slice(Math.max(0, g.sent - 2))), reset: g.sent === 0 });
      commitAdd(item);
    } else if (g.kind === 'erase') {
      if (g.erased.length) { history.push({ kind: 'del', items: g.erased }); setSelection([]); bump((n) => n + 1); }
    } else if (g.kind === 'text') {
      const target = g.editId ? doc.get(g.editId) : undefined;
      if (target?.type === 'text') openTextEditor(target);
      else setEditor({ sx: g.sx, sy: g.sy, world: g.world, value: '', fontSize: fontSizeFor(sizesRef.current.text), scale: 1, color: colorRef.current });
    } else if (g.kind === 'rect') {
      const r = normalizeRect(g.start, g.end); draftRect.current = null;
      if (r.w > 3 && r.h > 3) commitAdd({ id: uid(authorId), type: 'rect', author: authorId, color: colorRef.current, size: sizesRef.current.rect, w: r.w, h: r.h, tf: { x: r.x, y: r.y, r: 0, s: 1 } });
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
      stopFollow();
      const { left, top } = sizeRef.current;
      const view = viewRef.current;
      if (event.ctrlKey || event.metaKey) setView(zoomAt(view, event.clientX - left, event.clientY - top, view.zoom * Math.exp(-event.deltaY * 0.0022)));
      else setView({ ...view, x: view.x + event.deltaX / view.zoom, y: view.y + event.deltaY / view.zoom });
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [setView, stopFollow]);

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
      commitAdd(item); setTool('select'); setSelection([item.id]); setToast('');
    } catch (error) { flash(error instanceof Error ? error.message : 'Não foi possível adicionar a imagem.'); }
  }, [doc, commitAdd, flash, authorId, setSelection, setTool]);

  /** Mede um texto (largura da linha mais longa e altura) na fonte do quadro. */
  const measureText = (text: string, fontSize: number) => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `500 ${fontSize}px ${boardFontFamily()}`;
    const lines = text.split('\n');
    return { w: Math.max(...lines.map((line) => ctx.measureText(line).width), 4), h: lines.length * fontSize * 1.25 };
  };
  /** Onde colar: no mouse, se ele está no quadro; senão no centro da tela. */
  const pastePoint = (): Pt => {
    const s = myCursor.current.s ?? { x: sizeRef.current.w / 2, y: sizeRef.current.h / 2 };
    return screenToWorld(viewRef.current, s.x, s.y);
  };

  /** Cola itens do quadro (deste, de outro quadro ou de outra aba) com ids novos, como uma única ação desfazível. */
  const pasteItems = (source: BoardItem[]) => {
    if (!canEditRef.current) { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    const valid = source.filter((i) => i && typeof i === 'object' && ['stroke', 'text', 'rect', 'image'].includes(i.type) && i.tf);
    const images = valid.filter((i) => i.type === 'image').length;
    if (images && doc.items.filter((i) => i.type === 'image').length + images > MAX_IMAGES) { flash(`Limite de ${MAX_IMAGES} imagens por quadro.`); return; }
    const bounds = unionBounds(valid);
    if (!bounds) return;
    // Colar de novo a mesma cópia vai deslocando um pouco; se o original não está na tela, cola onde está o mouse.
    const view = viewRef.current, { w: vw, h: vh } = sizeRef.current;
    const visible = rectsOverlap(bounds, { x: view.x, y: view.y, w: vw / view.zoom, h: vh / view.zoom });
    const clip = clipboard.current;
    // mesma cópia = mesmos ids (os itens lidos da área de transferência são objetos novos a cada colagem)
    const sameCopy = !!clip && clip.items.length === source.length && clip.items.every((item, i) => item.id === source[i]?.id);
    const pastes = sameCopy ? ++clip!.pastes : 1;
    let dx: number, dy: number;
    if (visible) { dx = dy = (pastes * 24) / view.zoom; }
    else { const p = pastePoint(); dx = p.x - (bounds.x + bounds.w / 2); dy = p.y - (bounds.y + bounds.h / 2); }
    const added = valid.map((item) => ({ ...item, id: uid(authorId), author: authorId, tf: { ...item.tf, x: item.tf.x + dx, y: item.tf.y + dy } }) as BoardItem);
    for (const item of added) { doc.add(item); send({ t: 'add', item }); }
    history.push({ kind: 'add', items: added });
    setTool('select'); setSelection(added.map((i) => i.id)); bump((n) => n + 1);
  };

  /** Texto de fora (outro site, bloco de notas...) vira um texto do quadro, na cor e no tamanho de texto atuais. */
  const pasteText = (raw: string) => {
    if (!canEditRef.current) { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    const text = raw.replace(/\r\n?/g, '\n').replace(/\s+$/g, '').slice(0, 2000);
    const fontSize = fontSizeFor(sizesRef.current.text);
    const { w, h } = measureText(text, fontSize);
    const p = pastePoint();
    const item: TextItem = { id: uid(authorId), type: 'text', author: authorId, color: colorRef.current, size: fontSize, text, w, h, tf: { x: p.x, y: p.y, r: 0, s: 1 } };
    commitAdd(item);
  };

  useEffect(() => {
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT');
    const onKey = (event: KeyboardEvent) => {
      if (typing(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      if (event.code === 'Space') { if (!spaceDown.current) myCursor.current.dirty = true; spaceDown.current = true; event.preventDefault(); return; }
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (canEditRef.current) runHistory(event.shiftKey ? 'redo' : 'undo'); return; }
      if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); if (canEditRef.current) runHistory('redo'); return; }
      if (mod && event.key.toLowerCase() === 'a') { event.preventDefault(); setTool('select'); setSelection(doc.items.map((i) => i.id)); return; }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selRef.current.length && canEditRef.current) { event.preventDefault(); removeItems(selRef.current); return; }
      if (event.key === 'Escape') { setSelection([]); setPanel(null); stopFollow(); return; }
      if (!mod && !event.repeat && TOOL_KEYS[event.key.toLowerCase()]) pickTool(TOOL_KEYS[event.key.toLowerCase()]);
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === 'Space') { spaceDown.current = false; myCursor.current.dirty = true; } };
    // Ctrl+C / Ctrl+X: os itens selecionados vão para a área de transferência (como itens do quadro e, se houver, como texto).
    const onCopy = (event: ClipboardEvent, cut: boolean) => {
      if (typing(event.target) || !event.clipboardData) return;
      const items = selRef.current.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
      if (!items.length) return;
      event.preventDefault();
      const texts = items.filter((i): i is TextItem => i.type === 'text').map((i) => i.text);
      const sig = texts.length ? texts.join('\n') : `[${items.length} ${items.length === 1 ? 'item' : 'itens'} do quadro]`;
      event.clipboardData.setData('text/plain', sig);
      try { event.clipboardData.setData(CLIP_TYPE, JSON.stringify(items)); } catch { /* sem tipo próprio: fica a cópia interna */ }
      clipboard.current = { items, sig, pastes: 0 };
      if (cut && canEditRef.current) removeItems(items.map((i) => i.id));
      else flash(items.length === 1 ? 'Copiado.' : `${items.length} itens copiados.`);
    };
    const onPaste = (event: ClipboardEvent) => {
      if (typing(event.target)) return;
      const data = event.clipboardData;
      const file = [...(data?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { event.preventDefault(); void addImageFile(file); return; }
      let items: BoardItem[] | null = null;
      try { const raw = data?.getData(CLIP_TYPE); if (raw) items = JSON.parse(raw) as BoardItem[]; } catch { items = null; }
      const text = data?.getData('text/plain') ?? '';
      if (!items?.length && clipboard.current && text === clipboard.current.sig) items = clipboard.current.items;
      if (items?.length) { event.preventDefault(); pasteItems(items); return; }
      if (text.trim()) { event.preventDefault(); pasteText(text); }
    };
    const copy = (e: ClipboardEvent) => onCopy(e, false), cut = (e: ClipboardEvent) => onCopy(e, true);
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); window.addEventListener('paste', onPaste);
    window.addEventListener('copy', copy); window.addEventListener('cut', cut);
    return () => {
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('paste', onPaste);
      window.removeEventListener('copy', copy); window.removeEventListener('cut', cut);
    };
    // pasteItems/pasteText só leem refs e funções estáveis
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, runHistory, removeItems, setSelection, setTool, pickTool, addImageFile, stopFollow, flash]);

  // ───────── texto ─────────
  /** Abre um texto já colocado para editar, no lugar dele, com a fonte, a cor e a escala dele. */
  const openTextEditor = (item: TextItem) => {
    if (!canEditRef.current) { flash('Você está sem permissão para desenhar neste quadro.'); return; }
    const corner = worldCorners(item)[0], view = viewRef.current;
    setSelection([]);
    setEditor({ sx: (corner.x - view.x) * view.zoom, sy: (corner.y - view.y) * view.zoom, world: corner, value: item.text, fontSize: item.size, scale: item.tf.s, color: item.color, editId: item.id });
  };

  const commitEditor = () => {
    const current = editorRef.current;
    if (!current) return;
    setEditor(null);   // zera o ref na hora: o blur que vem depois do Enter não pode confirmar de novo
    const text = (textModeRef.current === 'kana' ? finalizeKana(current.value) : current.value).replace(/\s+$/g, '');
    if (current.editId) {
      const item = doc.get(current.editId);
      if (item?.type !== 'text') return;
      if (!text.trim()) { removeItems([item.id]); return; }   // apagou todo o texto: o item sai
      if (text === item.text) return;
      const { w, h } = measureText(text, item.size);
      const before: ItemPatch = { text: item.text, w: item.w, h: item.h }, after: ItemPatch = { text, w, h };
      doc.update(item.id, after); send({ t: 'upd', id: item.id, by: authorId, patch: after });
      history.push({ kind: 'upd', changes: [{ id: item.id, before, after }] }); bump((n) => n + 1);
      return;
    }
    if (!text.trim()) return;
    const { w, h } = measureText(text, current.fontSize);
    const item: TextItem = { id: uid(authorId), type: 'text', author: authorId, color: colorRef.current, size: current.fontSize, text, w, h, tf: { x: current.world.x, y: current.world.y, r: 0, s: 1 } };
    commitAdd(item);
  };

  // ───────── barras ─────────
  const fitContent = () => {
    stopFollow();
    const bounds = unionBounds(doc.items);
    const { w, h } = sizeRef.current;
    if (!bounds) { setView({ x: -w / 2, y: -h / 2, zoom: 1 }); return; }
    const zoom = clampZoom(Math.min((w - 260) / Math.max(1, bounds.w), (h - 140) / Math.max(1, bounds.h), 2));
    setView({ zoom, x: bounds.x + bounds.w / 2 - w / 2 / zoom, y: bounds.y + bounds.h / 2 - h / 2 / zoom });
  };
  // o zoom mantém o centro; espectando, o centro é a pessoa, então o zoom não precisa interromper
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
      if (action === 'kick') {
        lastSeen.current.delete(userId); dropCursor(userId);
        if (followRef.current?.id === userId) stopFollow();
        setMembers((prev) => { const next = { ...prev }; delete next[userId]; return next; });
      }
    } catch { flash('Não foi possível aplicar a ação.'); }
  };
  const clearAll = () => {
    setPanel(null);
    if (!window.confirm('Apagar todo o quadro para todo mundo?')) return;
    doc.clear(); history.clear(); setSelection([]); send({ t: 'mod', by: me.id, action: 'clear' });
  };
  const closeBoard = async () => {
    if (!window.confirm(saved ? 'Excluir este quadro salvo? O desenho será apagado para sempre e todo mundo sairá.' : 'Encerrar o quadro? Todo mundo será desconectado.')) return;
    loadedRef.current = false;   // não salva mais nada depois de excluir
    await fetch(`/api/boards/${board.id}`, { method: 'DELETE' }).catch(() => undefined);
    router.replace(backHref);
  };

  const online = useMemo(() => {
    const all: Record<string, Member> = { ...members, [me.id]: meUser };
    return Object.values(all).sort((a, b) => (a.id === board.ownerId ? -1 : b.id === board.ownerId ? 1 : a.name.localeCompare(b.name)));
  }, [members, meUser, me.id, board.ownerId]);
  /** Cor final de cada um (sem repetição): todos calculam igual a partir do que cada pessoa anunciou. */
  const colors = useMemo(() => resolveCursorColors(online), [online]);
  useEffect(() => { colorsRef.current = colors; }, [colors]);
  useEffect(() => { othersRef.current = online.length - 1; if (online.length > 1) myCursor.current.dirty = true; }, [online.length]);
  const chooseColor = (next: string) => {
    if (next === myColor) return;
    setClaim({ color: next, cs: Date.now() });
    try { localStorage.setItem(COLOR_KEY, next); } catch { /* sem armazenamento: vale só nesta visita */ }
  };
  const spectate = (id: string | null) => {
    if (!id) { stopFollow(); return; }
    followRef.current = { id, snap: true }; setFollowing(id); setPanel(null);
    if (!cursors.current.has(id)) flash(`${members[id]?.name ?? 'A pessoa'} está com o cursor fora do quadro: você vai até ele quando aparecer.`);
  };
  const followed = following ? members[following] : undefined;

  // ───────── quadro salvo: carregar e salvar sozinho ─────────
  // Só UMA pessoa da sala salva: o dono, se estiver, senão quem tem o menor id entre os que podem desenhar
  // (todo mundo calcula igual). Assim duas pessoas não gravam versões diferentes uma por cima da outra.
  const saverId = useMemo(() => {
    if (!saved) return null;
    if (online.some((m) => m.id === board.ownerId)) return board.ownerId;
    return online.map((m) => m.id).filter((id) => !muted.has(id)).sort()[0] ?? null;
  }, [saved, online, muted, board.ownerId]);
  const amSaver = saverId === me.id;
  useEffect(() => {
    amSaverRef.current = amSaver;
    if (amSaver && loadedRef.current) void saveNow.current();   // virou quem salva: grava o que estiver pendente
  }, [amSaver]);

  useEffect(() => {
    if (!saved) return;
    let cancelled = false, retry: ReturnType<typeof setTimeout> | undefined;
    const opened = Date.now();
    const load = async (attempt: number) => {
      try {
        const res = await fetch(`/api/boards/${board.id}/content`, { cache: 'no-store' });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || 'Não foi possível abrir o quadro salvo.');
        const items = await res.json() as BoardItem[];
        contentVersion.current=Number(res.headers?.get('X-Board-Version')??0);
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, opened + LOAD_WAIT_MS - Date.now())));
        if (cancelled) return;
        // Alguém da sala já mandou o quadro ao vivo: ele é mais novo que a cópia salva.
        if (!gotSyncRef.current) for (const item of items) if (!doc.has(item.id)) doc.add(item);
        loadedRef.current = true;
        lastSavedRef.current = gotSyncRef.current ? null : doc.items;
        setSaveState('saved');
        if (amSaverRef.current && doc.items !== lastSavedRef.current) void saveNow.current();
      } catch (error) {
        if (cancelled) return;
        if (attempt < 3) { retry = setTimeout(() => void load(attempt + 1), 1500 * (attempt + 1)); return; }
        setSaveError(error instanceof Error ? error.message : 'Não foi possível abrir o quadro salvo.');
        setSaveState('load-error');
      }
    };
    void load(0);
    return () => { cancelled = true; clearTimeout(retry); };
  }, [saved, board.id, doc]);

  useEffect(() => {
    if (!saved) return;
    let timer: ReturnType<typeof setTimeout> | undefined, firstPending = 0, inFlight = false, again = false, current: SaveState = 'saved';
    const set = (state: SaveState) => { if (state !== current) { current = state; setSaveState(state); } };
    const url = `/api/boards/${board.id}/content`;
    const flush = async (): Promise<boolean> => {
      clearTimeout(timer); timer = undefined; firstPending = 0;
      if (!loadedRef.current || !amSaverRef.current) return true;
      if (inFlight) { again = true; return false; }
      const items = doc.items;
      if (items === lastSavedRef.current) { set('saved'); return true; }
      inFlight = true; set('saving');
      try {
        if(pendingRevision.current?.items!==items)pendingRevision.current={items,id:crypto.randomUUID()};
        const { body, type } = await packForUpload(JSON.stringify(items));
        const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': type,'If-Match':String(contentVersion.current),'Idempotency-Key':pendingRevision.current!.id }, body });
        const result=await res.json().catch(()=>({}));
        if(!res.ok){if(res.status===409)throw Object.assign(new Error(result.error||'Outra aba salvou uma versão mais recente. Exporte uma cópia antes de reabrir.'),{conflict:true});throw new Error(result.error||'Não foi possível salvar o quadro.');}
        contentVersion.current=Math.max(contentVersion.current,Number(result.version??contentVersion.current));pendingRevision.current=null;
        lastSavedRef.current = items; setSaveError('');
        set(doc.items === items ? 'saved' : 'pending');
        return true;
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar o quadro.');
        set('error');
        if(!(error as {conflict?:boolean}).conflict)timer = setTimeout(() => void flush(), 8000);
        return false;
      } finally {
        inFlight = false;
        if (again) { again = false; schedule(); }
      }
    };
    const schedule = () => {
      if (!loadedRef.current || !amSaverRef.current || doc.items === lastSavedRef.current) return;
      if (current !== 'saving' && current !== 'error') set('pending');
      const now = Date.now();
      firstPending ||= now;
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), Math.max(0, Math.min(SAVE_DEBOUNCE_MS, firstPending + SAVE_MAX_WAIT_MS - now)));
    };
    saveNow.current = flush;
    const unsubscribe = doc.subscribe(schedule);
    // Fechando a aba com algo por salvar: um quadro pequeno ainda vai junto; um grande pede confirmação.
    const onLeave = (event: BeforeUnloadEvent | PageTransitionEvent) => {
      if (!loadedRef.current || !amSaverRef.current || doc.items === lastSavedRef.current) return;
      const json = JSON.stringify(doc.items);
      if (json.length <= KEEPALIVE_MAX) {
        if(pendingRevision.current?.items!==doc.items)pendingRevision.current={items:doc.items,id:crypto.randomUUID()};
        void fetch(url, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json','If-Match':String(contentVersion.current),'Idempotency-Key':pendingRevision.current!.id }, body: json }).catch(() => undefined);
      }
      if(event.type==='beforeunload')event.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave); window.addEventListener('pagehide', onLeave);
    return () => { unsubscribe(); clearTimeout(timer); window.removeEventListener('beforeunload', onLeave); window.removeEventListener('pagehide', onLeave); };
  }, [saved, board.id, doc]);

  /** Voltar para a lista: quem salva grava antes de sair. */
  const leaveRoom = async (event: React.MouseEvent) => {
    if (!saved || !amSaverRef.current || !loadedRef.current || doc.items === lastSavedRef.current) return;
    event.preventDefault();
    flash('Salvando o quadro…');
    if (await saveNow.current() || window.confirm('Não foi possível salvar as últimas mudanças. Sair mesmo assim?')) router.push(backHref);
  };
  const saveLabel = !saved ? '' : saveState === 'loading' ? 'Abrindo…' : saveState === 'load-error' ? 'Não abriu'
    : !amSaver ? 'Salvo automaticamente' : saveState === 'saved' ? 'Salvo' : saveState === 'error' ? 'Não salvou' : 'Salvando…';

  const selectedItems = selection.map((id) => doc.get(id)).filter((i): i is BoardItem => !!i);
  const hasProps = canEdit && (PROP_TOOLS.has(tool) || selectedItems.some((i) => 'color' in i));
  const showProps = hasProps && propsOpen;
  const toolSize = isSized(tool) ? sizes[tool] : 0;
  const cursor = tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : tool === 'eraser' ? 'cell' : 'crosshair';

  return <div className="board-room" data-testid="board-room">
    <div ref={containerRef} className="board-stage" style={{ cursor }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onLostPointerCapture={(e) => { if (pointers.current.has(e.pointerId)) onPointerUp(e); }}
      onDoubleClick={(e) => {
        // dois cliques num texto com a seleção também abrem a edição
        if (toolRef.current !== 'select' || editorRef.current) return;
        const hit = hitTop(point(e).w);
        if (hit?.type === 'text') { setTool('text'); openTextEditor(hit); }
      }}
      onPointerLeave={(e) => { if (e.pointerType !== 'touch') hideMyCursor(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/')); if (file) void addImageFile(file); }}>
      <canvas ref={canvasRef} className="board-canvas" aria-label="Quadro" />
      <div className="board-cursors">
        {Object.entries(cursorTools).map(([id, cursorTool]) => {
          const member = members[id];
          if (!member) return null;
          return <RemoteCursor key={id} name={member.name} color={colors.get(id) ?? '#9ca3af'} tool={cursorTool} ref={(el) => {
            if (!el) { cursorEls.current.delete(id); return; }
            cursorEls.current.set(id, el);
            const c = cursors.current.get(id);
            if (c) { c.sx = NaN; placeCursor(el, c, viewRef.current); }   // já nasce no lugar certo, sem piscar no canto
          }} />;
        })}
      </div>
      {editor && <textarea className="board-text-editor" autoFocus value={editor.value} lang={textMode === 'kana' ? 'ja' : undefined}
        style={{ left: editor.sx, top: editor.sy, color: editor.editId ? editor.color : color, fontSize: editor.fontSize * editor.scale * zoomPct / 100 }}
        placeholder={textMode === 'kana' ? 'romaji → ひらがな' : 'Escreva aqui'} rows={1}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => setEditor({ ...editor, value: textMode === 'kana' ? romajiToKana(e.target.value) : e.target.value })}
        onBlur={commitEditor}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEditor(); } if (e.key === 'Escape') { e.preventDefault(); setEditor(null); } }} />}
    </div>

    <header className="board-top">
      <Link href={backHref} className="board-back" aria-label="Voltar para os quadros" title="Voltar para os quadros" onClick={leaveRoom}><ArrowLeft size={18} aria-hidden="true"/></Link>
      <div className="board-title"><h1>{board.name}</h1>
        {saved && <button type="button" className={`board-save ${saveState === 'error' || saveState === 'load-error' ? 'is-error' : ''}`} role="status"
          title={saveError || (amSaver ? 'O quadro é salvo sozinho a cada mudança.' : 'Quem está com o quadro aberto salva as mudanças sozinho.')}
          onClick={() => { if (saveState === 'error') void saveNow.current(); else if (saveState === 'load-error') window.location.reload(); }}>
          {saveState === 'error' || saveState === 'load-error' ? <CloudAlert size={13} aria-hidden="true"/> : saveState === 'saving' || saveState === 'pending' || saveState === 'loading' ? <LoaderCircle size={13} className="board-save-spin" aria-hidden="true"/> : <Cloud size={13} aria-hidden="true"/>}
          <span>{saveLabel}</span>
        </button>}
        {transportKind === 'local' && <span className="board-chip" title="Falta a chave pública do tempo real: só abas deste navegador se enxergam.">modo local</span>}</div>
      <div className="board-top-right">
        <button type="button" className="board-people" aria-expanded={panel === 'members'} onClick={() => setPanel(panel === 'members' ? null : 'members')} aria-label={`${online.length} online, ver membros`}>
          <span className="board-avatars">{online.slice(0, 4).map((m) => <span key={m.id} className="board-avatar" style={{ '--cursor': colors.get(m.id) } as React.CSSProperties}><Avatar src={m.avatar} name={m.name} size="sm"/></span>)}</span>
          <Users size={15} aria-hidden="true"/><span>{online.length}<small>/{MAX_PEOPLE}</small></span>
        </button>
        <button type="button" className="board-invite" onClick={invite}><Link2 size={15} aria-hidden="true"/><span className="board-invite-text">Convidar</span></button>
        <div className="board-menu-wrap">
          <button type="button" className="board-icon-btn" aria-label="Mais opções" aria-expanded={panel === 'menu'} onClick={() => setPanel(panel === 'menu' ? null : 'menu')}><MoreHorizontal size={18} aria-hidden="true"/></button>
          {panel === 'menu' && <div className="board-menu" role="menu">
            <button role="menuitem" type="button" onClick={savePdfFile}><Download size={16} aria-hidden="true"/>Salvar como PDF</button>
            {isOwner&&saved&&<BoardHistory boardId={board.id} beforeOpen={()=>saveNow.current()}/>}
            <button role="menuitem" type="button" onClick={toggleFullscreen}><Expand size={16} aria-hidden="true"/>Tela cheia</button>
            {isOwner && <button role="menuitem" type="button" onClick={clearAll}><Trash2 size={16} aria-hidden="true"/>Limpar o quadro</button>}
            {isOwner && <button role="menuitem" type="button" className="is-danger" onClick={closeBoard}>{saved ? <><Trash2 size={16} aria-hidden="true"/>Excluir o quadro salvo</> : <><Crown size={16} aria-hidden="true"/>Encerrar o quadro</>}</button>}
          </div>}
        </div>
      </div>
    </header>

    {panel === 'members' && <MembersPanel members={online} colors={colors} ownerId={board.ownerId} meId={me.id} muted={muted} isOwner={isOwner}
      following={following} onModerate={moderate} onSpectate={spectate} onColor={chooseColor} onClose={() => setPanel(null)} />}

    {followed && <div className="board-follow" role="status" style={{ '--cursor': colors.get(followed.id) } as React.CSSProperties}>
      <Eye size={15} aria-hidden="true"/><span>Espectando <strong>{followed.name}</strong></span>
      <button type="button" onClick={stopFollow} aria-label="Parar de espectar" title="Parar (Esc)"><X size={14} aria-hidden="true"/></button>
    </div>}

    <aside className="board-tools" aria-label="Ferramentas do quadro">
      <div className="board-toolbar" role="toolbar" aria-orientation="vertical">
        {TOOLS.map(({ id, label, key, icon: Icon }) => {
          const active = tool === id, toggles = active && hasProps;
          return <button key={id} type="button" className={`board-tool ${active ? 'is-active' : ''} ${toggles && !propsOpen ? 'is-collapsed' : ''}`} aria-pressed={active}
            aria-expanded={toggles ? propsOpen : undefined} aria-label={label}
            title={toggles ? `${label} (${key}): clique de novo para ${propsOpen ? 'esconder' : 'mostrar'} as opções` : `${label} (${key})`}
            onClick={() => pickTool(id)}><Icon size={19} aria-hidden="true"/></button>;
        })}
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
        {PROP_TOOLS.has(tool) && <>
          <p className="board-props-title">{tool === 'text' ? 'Tamanho do texto' : 'Espessura'}</p>
          <div className="board-size"><span className="board-dot" style={{ width: Math.max(3, Math.min(24, toolSize)), height: Math.max(3, Math.min(24, toolSize)), background: color }} aria-hidden="true"/>
            <input type="range" min={1} max={40} step={1} value={toolSize} onChange={(e) => { const value = Number(e.target.value); if (isSized(tool)) setSizes((prev) => ({ ...prev, [tool]: value })); }}
              aria-label={tool === 'text' ? 'Tamanho do texto' : tool === 'rect' ? 'Espessura do retângulo' : 'Espessura do traço'} /></div>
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
    {(transportError||toast) && <p className={`board-toast ${followed ? 'is-low' : ''}`} role={transportError?'alert':'status'}>{transportError||toast}</p>}
  </div>;
}
