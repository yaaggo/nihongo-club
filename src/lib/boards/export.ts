import { unionBounds } from './geometry';
import { drawScene, boardFontFamily } from './render';
import { buildPdf } from './pdf';
import type { BoardItem } from './types';

/** Margem em volta do desenho, em unidades do quadro (não salva a extensão toda do quadro, só o que foi desenhado). */
export const EXPORT_MARGIN = 56;
const MAX_SIDE = 4096;

/** Desenha só o conteúdo (com a margem) num canvas. `null` se o quadro está vazio. */
export function renderContent(items: readonly BoardItem[]): { canvas: HTMLCanvasElement; width: number; height: number } | null {
  const bounds = unionBounds(items);
  if (!bounds) return null;
  const w = bounds.w + EXPORT_MARGIN * 2, h = bounds.h + EXPORT_MARGIN * 2;
  const scale = Math.min(2, MAX_SIDE / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const chalk = document.createElement('canvas');
  chalk.width = width; chalk.height = height;
  drawScene(canvas.getContext('2d')!, {
    chalk, width, height, dpr: 1, view: { x: bounds.x - EXPORT_MARGIN, y: bounds.y - EXPORT_MARGIN, zoom: scale },
    items, live: [], textFont: boardFontFamily(), onImageLoad: () => undefined,
  });
  return { canvas, width, height };
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** Gera o PDF do conteúdo do quadro e o entrega para download. Devolve `false` se não há nada desenhado. */
export async function savePdf(items: readonly BoardItem[], name: string): Promise<boolean> {
  // as imagens precisam estar carregadas antes de desenhar
  await Promise.all(items.filter((i) => i.type === 'image').map((i) => new Promise<void>((resolve) => { const img = new Image(); img.onload = img.onerror = () => resolve(); img.src = (i as { src: string }).src; })));
  const rendered = renderContent(items);
  if (!rendered) return false;
  const blob = await toBlob(rendered.canvas, 'image/jpeg', 0.92);
  if (!blob) throw new Error('Não foi possível gerar a imagem.');
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const pdf = buildPdf(jpeg, rendered.width, rendered.height, rendered.width * 0.75 / 2 * 1, rendered.height * 0.75 / 2 * 1);
  const url = URL.createObjectURL(new Blob([pdf.buffer as ArrayBuffer], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'quadro'}.pdf`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
