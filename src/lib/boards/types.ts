/** Modelo do quadro colaborativo. Tudo mora na memória das pessoas na sala: nada é guardado no servidor. */

export type ItemType = 'stroke' | 'text' | 'rect' | 'image';

/** Transformação de um item: posição (deslocamento do centro), rotação (rad) e escala uniforme. */
export interface Transform { x: number; y: number; r: number; s: number }
export const IDENTITY: Transform = { x: 0, y: 0, r: 0, s: 1 };

interface Base { id: string; author: string; tf: Transform }
/** Traço de pincel (giz). `size` em unidades do quadro; `pts` = [x0, y0, x1, y1, ...]. */
export interface StrokeItem extends Base { type: 'stroke'; color: string; size: number; pts: number[]; d?: string }
/** Texto: `size` é a altura da fonte; (0,0) é o canto superior esquerdo do texto antes da transformação. */
export interface TextItem extends Base { type: 'text'; color: string; size: number; text: string; w: number; h: number }
/** Retângulo só com contorno. */
export interface RectItem extends Base { type: 'rect'; color: string; size: number; w: number; h: number }
/** Imagem já comprimida (data URL). */
export interface ImageItem extends Base { type: 'image'; src: string; w: number; h: number }
export type BoardItem = StrokeItem | TextItem | RectItem | ImageItem;

/** `public`: aparece na lista e some quando esvazia. `saved`: um dos "Meus quadros", o conteúdo fica guardado. */
export type BoardKind = 'public' | 'saved';

export type Tool = 'select' | 'hand' | 'pen' | 'eraser' | 'text' | 'rect';

/** `color`/`cs`: cor de cursor pedida e quando foi pedida (desempate; ver `cursors.ts`). */
export interface BoardUser { id: string; name: string; avatar: string | null; color?: string; cs?: number }

/** O que pode mudar num item já colocado: transformação, cor e (só no texto) o conteúdo e o tamanho medido. */
export type ItemPatch = Partial<Transform> & { color?: string; text?: string; w?: number; h?: number };

/** Mensagens trocadas entre as pessoas da sala. */
export type BoardMessage =
  | { t: 'hello'; user: BoardUser }
  | { t: 'ping'; user: BoardUser }
  | { t: 'bye'; id: string }
  | { t: 'sync-req'; from: string }
  | { t: 'sync'; by?:string; to: string; items: readonly BoardItem[]; muted: string[] }
  | { t: 'add'; item: BoardItem }
  | { t: 'upd'; id: string; by: string; patch: ItemPatch }
  | { t: 'del'; ids: string[]; by: string }
  | { t: 'live'; id: string; by: string; color: string; size: number; pts: number[]; reset?: boolean }
  | { t: 'mod'; by: string; action: 'mute' | 'unmute' | 'kick' | 'clear'; userId?: string }
  /** Cursor de alguém: posição no quadro (não na tela, cada um tem seu zoom) e ferramenta em uso; `hide` quando sai da área. */
  | { t: 'cur'; by: string; x?: number; y?: number; tool?: Tool; hide?: boolean };

/** Tamanho máximo de uma sala (combina com a regra do servidor). */
export const MAX_PEOPLE = 10;
