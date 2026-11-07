import type { BoardItem, BoardMessage, ItemPatch } from './types';

type UpdatePatch = ItemPatch;

/** Entrada do desfazer/refazer de UMA pessoa: o que ela fez, para poder voltar atrás só no que é dela. */
export type HistoryEntry =
  | { kind: 'add'; items: BoardItem[] }
  | { kind: 'del'; items: BoardItem[] }
  | { kind: 'upd'; changes: { id: string; before: UpdatePatch; after: UpdatePatch }[] };

/**
 * Conteúdo do quadro (itens na ordem em que foram desenhados) + traços ainda em andamento de outras pessoas.
 * É mutável de propósito (rápido para centenas de traços): quem usa chama `subscribe` para redesenhar.
 */
export class BoardDoc {
  private map = new Map<string, BoardItem>();
  private order: string[] = [];
  /** `items` é lido a cada quadro desenhado e a cada movimento da borracha/seleção: a lista só é refeita quando os itens mudam. */
  private cached: BoardItem[] | null = null;
  /** `at` = quando chegou o último pedaço (para descartar traços cujo fim nunca chegou). */
  readonly live = new Map<string, { by: string; color: string; size: number; pts: number[]; at: number }>();
  version = 0;
  private listeners = new Set<() => void>();

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private touch(itemsChanged = true) { if (itemsChanged) this.cached = null; this.version++; this.listeners.forEach((fn) => fn()); }

  /** Itens na ordem de desenho. Não altere a lista devolvida (ela é reaproveitada até a próxima mudança). */
  get items(): readonly BoardItem[] { return (this.cached ??= this.order.map((id) => this.map.get(id)!)); }
  get(id: string) { return this.map.get(id); }
  has(id: string) { return this.map.has(id); }
  get size() { return this.order.length; }

  add(item: BoardItem) {
    this.live.delete(item.id);
    if (!this.map.has(item.id)) this.order.push(item.id);
    this.map.set(item.id, item);
    this.touch();
  }
  update(id: string, patch: UpdatePatch) {
    const item = this.map.get(id);
    if (!item) return;
    const { color, text, w, h, ...tf } = patch;
    const next = { ...item, tf: { ...item.tf, ...tf } } as BoardItem;
    if (color !== undefined && 'color' in next) (next as { color: string }).color = color;
    if (next.type === 'text') {
      if (typeof text === 'string') next.text = text;
      if (typeof w === 'number') next.w = w;
      if (typeof h === 'number') next.h = h;
    }
    this.map.set(id, next);
    this.touch();
  }
  /** Apaga itens e também traços ainda em andamento com o mesmo id (um traço cancelado chega como `del`). */
  remove(ids: string[]) {
    let changed = false, liveChanged = false;
    for (const id of ids) { if (this.map.delete(id)) changed = true; if (this.live.delete(id)) liveChanged = true; }
    if (changed) { this.order = this.order.filter((id) => this.map.has(id)); this.touch(); }
    else if (liveChanged) this.touch(false);
  }
  clear() { this.map.clear(); this.order = []; this.live.clear(); this.touch(); }
  replaceAll(items: BoardItem[]) { this.map.clear(); this.order = []; for (const item of items) { this.map.set(item.id, item); this.order.push(item.id); } this.touch(); }

  /** Traço de outra pessoa ainda sendo desenhado. */
  liveStroke(id: string, by: string, color: string, size: number, pts: number[], reset?: boolean) {
    const current = this.live.get(id);
    if (!current || reset) this.live.set(id, { by, color, size, pts: [...pts], at: Date.now() });
    else { current.pts.push(...pts); current.at = Date.now(); }
    this.touch(false);
  }
  dropLive(id: string) { if (this.live.delete(id)) this.touch(false); }
  /**
   * Descarta traços em andamento parados há mais de `maxAge` ms ou de quem saiu (`by`): o fim deles nunca vai chegar
   * (mensagem perdida, pessoa caiu no meio do traço) e eles ficariam na tela para sempre, sem poder ser apagados.
   */
  pruneLive(maxAge: number, by?: string) {
    const now = Date.now(); let changed = false;
    for (const [id, stroke] of this.live) if ((by !== undefined && stroke.by === by) || now - stroke.at > maxAge) { this.live.delete(id); changed = true; }
    if (changed) this.touch(false);
  }

  /** Aplica uma mensagem de edição vinda de outra pessoa. */
  applyRemote(message: BoardMessage) {
    if (message.t === 'add') this.add(message.item);
    else if (message.t === 'upd') this.update(message.id, message.patch);
    else if (message.t === 'del') this.remove(message.ids);
    else if (message.t === 'live') this.liveStroke(message.id, message.by, message.color, message.size, message.pts, message.reset);
  }
}

/** Desfazer/refazer local: cada entrada guarda como voltar e como refazer. */
export class History {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];
  constructor(private readonly limit = 100) {}
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  push(entry: HistoryEntry) { this.past.push(entry); if (this.past.length > this.limit) this.past.shift(); this.future = []; }
  popUndo() { const e = this.past.pop(); if (e) this.future.push(e); return e; }
  popRedo() { const e = this.future.pop(); if (e) this.past.push(e); return e; }
  clear() { this.past = []; this.future = []; }
}

/** Mensagens a enviar para desfazer (`undo`) ou refazer uma entrada, já aplicando no documento. Devolve o que mandar aos outros. */
export function applyHistory(doc: BoardDoc, entry: HistoryEntry, direction: 'undo' | 'redo', author: string): BoardMessage[] {
  const out: BoardMessage[] = [];
  const addAll = (items: BoardItem[]) => { for (const item of items) { doc.add(item); out.push({ t: 'add', item }); } };
  const delAll = (items: BoardItem[]) => { const ids = items.map((i) => i.id); doc.remove(ids); out.push({ t: 'del', ids, by: author }); };
  if (entry.kind === 'add') (direction === 'undo' ? delAll : addAll)(entry.items);
  else if (entry.kind === 'del') (direction === 'undo' ? addAll : delAll)(entry.items);
  else for (const change of entry.changes) {
    const patch = direction === 'undo' ? change.before : change.after;
    doc.update(change.id, patch);
    out.push({ t: 'upd', id: change.id, by: author, patch });
  }
  return out;
}
