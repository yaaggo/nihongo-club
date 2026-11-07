import { strokeToPath, type Point } from '@/lib/writing/brush';
import { centerOf, localBounds, toWorld, worldCorners, type Pt, type Rect, type View } from './geometry';
import type { BoardItem, StrokeItem } from './types';

/** Família de fonte do texto do quadro (a mesma do site, com reserva para japonês). */
export function boardFontFamily(): string {
  if (typeof document === 'undefined') return 'sans-serif';
  const css = getComputedStyle(document.body).getPropertyValue('--font-noto-sans-jp').trim();
  return `${css ? `${css}, ` : ''}"Noto Sans JP", "Hiragino Sans", "Yu Gothic", "Meiryo", system-ui, sans-serif`;
}

const strokePaths = new Map<string, { key: string; path: Path2D }>();
function pathFor(item: StrokeItem): Path2D | null {
  const key = `${item.pts.length}:${item.size}`;
  const cached = strokePaths.get(item.id);
  if (cached && cached.key === key) return cached.path;
  const points: Point[] = [];
  for (let i = 0; i < item.pts.length; i += 2) points.push({ x: item.pts[i], y: item.pts[i + 1] });
  const d = item.d || strokeToPath(points, item.size);
  if (!d) return null;
  const path = new Path2D(d);
  strokePaths.set(item.id, { key, path });
  return path;
}
/** Um clique/toque sem arrastar vira um ponto: desenhamos como círculo. */
function drawDot(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) { ctx.beginPath(); ctx.arc(x, y, size / 2, 0, Math.PI * 2); ctx.fill(); }

const images = new Map<string, HTMLImageElement>();
/** Imagem do cache; `onLoad` redesenha quando ela terminar de carregar. */
export function imageFor(id: string, src: string, onLoad: () => void): HTMLImageElement | null {
  let image = images.get(id);
  if (!image) {
    image = new Image();
    image.onload = onLoad;
    image.src = src;
    images.set(id, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}
/** Solta da memória imagens e contornos de itens que não existem mais (apagados, desfeitos, quadro limpo). */
export function pruneRenderCache(keep: Set<string>) {
  for (const id of images.keys()) if (!keep.has(id)) images.delete(id);
  for (const id of strokePaths.keys()) if (!keep.has(id)) strokePaths.delete(id);
}

let grain: HTMLCanvasElement | null = null;
/** Textura de giz: ruído com transparência, usado para "comer" parte da tinta e deixar o traço granulado. */
function grainCanvas(): HTMLCanvasElement {
  if (grain) return grain;
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const data = ctx.createImageData(size, size);
  let seed = 1234567;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < data.data.length; i += 4) {
    const noise = rand();
    data.data[i] = data.data[i + 1] = data.data[i + 2] = 0;
    data.data[i + 3] = noise > 0.62 ? Math.round((noise - 0.62) / 0.38 * 235) : 0;   // ~38% dos pontos tiram tinta, uns mais que outros
  }
  ctx.putImageData(data, 0, 0);
  grain = canvas;
  return canvas;
}

export interface DrawOptions {
  /** Canvas de giz auxiliar do mesmo tamanho (a textura só vale para o giz, não para as imagens nem para o fundo). */
  chalk: HTMLCanvasElement;
  width: number; height: number; dpr: number;
  view: View;
  items: readonly BoardItem[];
  /** Traços de outras pessoas em andamento e o meu rascunho. */
  live: { id: string; color: string; size: number; pts: number[] }[];
  background?: boolean;
  textFont: string;
  onImageLoad: () => void;
  selection?: BoardItem[];
  marquee?: Rect | null;
}

function setView(ctx: CanvasRenderingContext2D, view: View, dpr: number) {
  const k = view.zoom * dpr;
  ctx.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
}

function applyItemTransform(ctx: CanvasRenderingContext2D, item: BoardItem) {
  const c = centerOf(localBounds(item));
  const { x, y, r, s } = item.tf;
  ctx.translate(c.x + x, c.y + y);
  ctx.rotate(r);
  ctx.scale(s, s);
  ctx.translate(-c.x, -c.y);
}

function drawChalkItem(ctx: CanvasRenderingContext2D, item: BoardItem, font: string) {
  ctx.save();
  applyItemTransform(ctx, item);
  if (item.type === 'stroke') {
    ctx.fillStyle = item.color; ctx.globalAlpha = 0.94;
    const path = item.pts.length > 2 ? pathFor(item) : null;
    if (path) ctx.fill(path); else if (item.pts.length >= 2) drawDot(ctx, item.pts[0], item.pts[1], item.size);
  } else if (item.type === 'rect') {
    ctx.strokeStyle = item.color; ctx.lineWidth = item.size; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.94;
    ctx.strokeRect(0, 0, item.w, item.h);
  } else if (item.type === 'text') {
    ctx.fillStyle = item.color; ctx.globalAlpha = 0.96;
    ctx.font = `500 ${item.size}px ${font}`; ctx.textBaseline = 'top';
    item.text.split('\n').forEach((line, i) => ctx.fillText(line, 0, i * item.size * 1.25));
  }
  ctx.restore();
}

/**
 * Traços em andamento. O contorno do pincel (perfect-freehand) é caro e refeito do zero a cada ponto novo; fica guardado por
 * traço + nº de pontos, para que um redesenho causado por OUTRA coisa (outro traço chegando, zoom, seleção) não o recalcule.
 */
const livePaths = new Map<string, { n: number; size: number; path: Path2D | null }>();
function drawLive(ctx: CanvasRenderingContext2D, live: DrawOptions['live']) {
  for (const stroke of live) {
    ctx.fillStyle = stroke.color; ctx.globalAlpha = 0.94;
    if (stroke.pts.length === 2) { drawDot(ctx, stroke.pts[0], stroke.pts[1], stroke.size); continue; }
    let cached = livePaths.get(stroke.id);
    if (!cached || cached.n !== stroke.pts.length || cached.size !== stroke.size) {
      const points: Point[] = [];
      for (let i = 0; i < stroke.pts.length; i += 2) points.push({ x: stroke.pts[i], y: stroke.pts[i + 1] });
      const d = strokeToPath(points, stroke.size);
      cached = { n: stroke.pts.length, size: stroke.size, path: d ? new Path2D(d) : null };
      livePaths.set(stroke.id, cached);
    }
    if (cached.path) ctx.fill(cached.path);
  }
  if (livePaths.size > live.length) { const keep = new Set(live.map((l) => l.id)); for (const id of livePaths.keys()) if (!keep.has(id)) livePaths.delete(id); }
  ctx.globalAlpha = 1;
}

/** Posições (no quadro) dos controles de um item selecionado: cantos para redimensionar e o botão de girar. */
export function handlePoints(item: BoardItem, view: View): { corners: Pt[]; rotate: Pt; top: Pt } {
  const corners = worldCorners(item);
  const top = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
  const up = { x: corners[0].x - corners[3].x, y: corners[0].y - corners[3].y };
  const len = Math.hypot(up.x, up.y) || 1;
  const gap = 26 / view.zoom;
  return { corners, top, rotate: { x: top.x + (up.x / len) * gap, y: top.y + (up.y / len) * gap } };
}

export function drawScene(main: CanvasRenderingContext2D, o: DrawOptions) {
  const { width, height, dpr, view } = o;
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.clearRect(0, 0, width * dpr, height * dpr);
  if (o.background !== false) {
    const bg = main.createLinearGradient(0, 0, width * dpr, height * dpr);
    bg.addColorStop(0, '#26282c'); bg.addColorStop(0.55, '#1f2124'); bg.addColorStop(1, '#1a1b1e');
    main.fillStyle = bg; main.fillRect(0, 0, width * dpr, height * dpr);
  }
  // imagens (embaixo de tudo)
  setView(main, view, dpr);
  for (const item of o.items) {
    if (item.type !== 'image') continue;
    const image = imageFor(item.id, item.src, o.onImageLoad);
    main.save(); applyItemTransform(main, item);
    if (image) main.drawImage(image, 0, 0, item.w, item.h);
    else { main.fillStyle = 'rgba(255,255,255,.06)'; main.fillRect(0, 0, item.w, item.h); }
    main.restore();
  }
  // giz: traços, formas e textos, com a textura por cima
  const chalk = o.chalk.getContext('2d')!;
  chalk.setTransform(1, 0, 0, 1, 0, 0);
  chalk.globalCompositeOperation = 'source-over';
  chalk.clearRect(0, 0, o.chalk.width, o.chalk.height);
  setView(chalk, view, dpr);
  for (const item of o.items) if (item.type !== 'image') drawChalkItem(chalk, item, o.textFont);
  drawLive(chalk, o.live);
  chalk.setTransform(1, 0, 0, 1, 0, 0);
  chalk.globalCompositeOperation = 'destination-out';
  const pattern = chalk.createPattern(grainCanvas(), 'repeat');
  if (pattern) {
    pattern.setTransform(new DOMMatrix().translate(-view.x * view.zoom * dpr, -view.y * view.zoom * dpr).scale(Math.max(0.6, view.zoom) * dpr * 1.4));
    chalk.fillStyle = pattern; chalk.fillRect(0, 0, o.chalk.width, o.chalk.height);
  }
  chalk.globalCompositeOperation = 'source-over';
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.drawImage(o.chalk, 0, 0);

  // seleção (só na tela, nunca na exportação)
  if (o.selection?.length || o.marquee) {
    setView(main, view, dpr);
    const px = 1 / view.zoom;
    main.lineWidth = 1.5 * px; main.setLineDash([6 * px, 4 * px]); main.strokeStyle = '#ff6b70';
    for (const item of o.selection ?? []) {
      const c = worldCorners(item);
      main.beginPath(); main.moveTo(c[0].x, c[0].y); for (let i = 1; i < 4; i++) main.lineTo(c[i].x, c[i].y); main.closePath(); main.stroke();
    }
    main.setLineDash([]);
    if (o.selection?.length === 1) {
      const { corners, top, rotate } = handlePoints(o.selection[0], view);
      main.beginPath(); main.moveTo(top.x, top.y); main.lineTo(rotate.x, rotate.y); main.stroke();
      main.fillStyle = '#1b1c1f'; main.strokeStyle = '#ff6b70'; main.lineWidth = 2 * px;
      for (const p of corners) { main.beginPath(); main.rect(p.x - 5 * px, p.y - 5 * px, 10 * px, 10 * px); main.fill(); main.stroke(); }
      main.beginPath(); main.arc(rotate.x, rotate.y, 6 * px, 0, Math.PI * 2); main.fillStyle = '#ff6b70'; main.fill();
    }
    if (o.marquee) {
      main.fillStyle = 'rgba(255,107,112,.08)'; main.strokeStyle = 'rgba(255,107,112,.8)'; main.lineWidth = 1 * px; main.setLineDash([5 * px, 4 * px]);
      main.fillRect(o.marquee.x, o.marquee.y, o.marquee.w, o.marquee.h); main.strokeRect(o.marquee.x, o.marquee.y, o.marquee.w, o.marquee.h);
      main.setLineDash([]);
    }
  }
  main.setTransform(1, 0, 0, 1, 0, 0);
}

export { toWorld };
