'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey, encodeConnections, type ConnectionTile } from '@/lib/exercises/connections';
import type { QuestionAnswerProps } from './QuestionAnswer';
import { ViewportFit } from './ViewportFit';
import { playSfx } from '@/lib/audio/sfx';
import { wiresSides } from './question-meta';
import './WiresAnswer.css';

interface Wire { left: string; right: string }
interface Point { x: number; y: number }
type Phase = 'playing' | 'wrong' | 'done';

const curve = (a: Point, b: Point) => {
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
};

/**
 * Exercício de fios: quatro itens à esquerda, quatro à direita, ligados à mão (clique, toque ou arrasto).
 * Não há botão de confirmar nem cronômetro próprio: ao ligar o quarto fio, a resposta é conferida sozinha.
 * Se algo estiver errado, os fios errados somem e só os certos ficam; o primeiro erro continua registrado.
 */
export function WiresAnswer({ question, onAnswer, onIncorrectAttempt, disabled, fitViewport, serverOnly }: QuestionAnswerProps) {
  const board = question.connections!;
  const required = board.requiredPairs;
  // Quem fica em cada coluna depende do tipo: hiragana → romaji, palavra → significado ou significado → palavra.
  const sides = wiresSides(question.kind);
  const left = board.tiles.filter(tile => tile.script === sides.left);
  const right = board.tiles.filter(tile => tile.script === sides.right);
  const sideOf = (id: string) => (left.some(tile => tile.id === id) ? 'left' : 'right');

  const [wires, setWires] = useState<Wire[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('playing');
  const [wrongLeft, setWrongLeft] = useState<string[]>([]);
  const [points, setPoints] = useState<Record<string, Point>>({});
  const [drag, setDrag] = useState<{ from: string; to: Point } | null>(null);
  const [message, setMessage] = useState('Escolha um item e ligue ao correspondente do outro lado.');

  const container = useRef<HTMLDivElement>(null);
  const tiles = useRef(new Map<string, HTMLElement>());
  const start = useRef<{ id: string; x: number; y: number; canDrag: boolean } | null>(null);
  const moved = useRef(false);
  // O que a lógica lê vive em refs, atualizadas na hora junto com o estado: dois toques muito seguidos nunca enxergam o fio ou a
  // seleção "de antes" (antes, o segundo clique podia ler o estado do primeiro e um dos dois se perdia).
  const wiresRef = useRef<Wire[]>([]);
  const pendingRef = useRef<string | null>(null);
  const handledByPointer = useRef<{ id: string; at: number } | null>(null);
  const setWiresNow = (next: Wire[]) => { wiresRef.current = next; setWires(next); };
  const setPendingNow = (id: string | null) => { pendingRef.current = id; setPending(id); };
  const locked = useRef(false);
  const firstMistake = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const measure = useCallback(() => {
    const host = container.current;
    if (!host) return;
    const next: Record<string, Point> = {};
    for (const [id, el] of tiles.current) {
      const x = el.offsetLeft + (el.dataset.side === 'left' ? el.offsetWidth : 0);
      next[id] = { x, y: el.offsetTop + el.offsetHeight / 2 };
    }
    setPoints(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  }, []);
  useLayoutEffect(() => {
    measure();
    const host = container.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, [measure, board]);

  const isCorrect = (wire: Wire) => board.pairHashes.includes(hashAnswer(connectionPairKey([wire.left, wire.right])));
  const wireOf = (id: string) => wires.find(wire => wire.left === id || wire.right === id);
  const wireOfNow = (id: string) => wiresRef.current.find(wire => wire.left === id || wire.right === id);
  const inactive = !!disabled || phase !== 'playing';

  function evaluate(next: Wire[]) {
    locked.current = true;
    const value = encodeConnections(next.map(wire => [wire.left, wire.right]));
    if (serverOnly) {
      setPhase('done');
      setMessage('Resposta enviada para avaliação.');
      onAnswer(value);
      return;
    }
    const wrong = next.filter(wire => !isCorrect(wire));
    if (!wrong.length) {
      setPhase('done');
      setMessage(firstMistake.current ? 'Tudo ligado! O erro desta questão continua registrado.' : 'Tudo certo! Todos os fios estão corretos.');
      // O primeiro tabuleiro errado segue como resposta oficial, mesmo após a nova tentativa.
      timer.current = setTimeout(() => onAnswer(firstMistake.current ?? value), 650);
      return;
    }
    setWrongLeft(wrong.map(wire => wire.left));
    setPhase('wrong');
    setMessage(`${wrong.length === 1 ? 'Um fio incorreto' : `${wrong.length} fios incorretos`}. Só os fios certos ficam; refaça os outros.`);
    if (firstMistake.current === null) { firstMistake.current = value; onIncorrectAttempt?.(value); }
    timer.current = setTimeout(() => {
      setWiresNow(next.filter(isCorrect));
      setWrongLeft([]);
      setPhase('playing');
      setMessage('Os fios corretos foram mantidos. Refaça os que sobraram.');
      locked.current = false;
    }, 1100);
  }

  function connect(a: string, b: string) {
    if (sideOf(a) === sideOf(b)) { setPendingNow(b); return; }
    const [l, r] = sideOf(a) === 'left' ? [a, b] : [b, a];
    const next = [...wiresRef.current.filter(wire => wire.left !== l && wire.right !== r), { left: l, right: r }];
    setWiresNow(next);
    setPendingNow(null);
    playSfx('link');
    setMessage(next.length === required ? 'Conferindo…' : `${next.length} de ${required} fios ligados.`);
    if (next.length === required) evaluate(next);
  }

  /** Toque, clique ou Enter num item: escolhe, liga ou desfaz. Sempre lê o estado mais recente (refs). */
  function activate(id: string) {
    if (inactive || locked.current) return;
    const chosen = pendingRef.current;
    // Com um item escolhido, ligar a um item do outro lado (mesmo já ligado) troca o fio; sem escolha, clicar desfaz.
    if (chosen && sideOf(chosen) !== sideOf(id)) { connect(chosen, id); return; }
    const existing = wireOfNow(id);
    if (existing) {
      setWiresNow(wiresRef.current.filter(wire => wire !== existing));
      setPendingNow(null);
      setMessage('Fio desfeito. Os dois itens estão livres.');
      return;
    }
    if (chosen === id) { setPendingNow(null); return; }
    if (!chosen) { setPendingNow(id); setMessage('Agora escolha o item correspondente do outro lado.'); return; }
    connect(chosen, id);
  }

  const toLayout = (clientX: number, clientY: number): Point => {
    const rect = container.current!.getBoundingClientRect();
    const scale = rect.width / Math.max(1, container.current!.offsetWidth);
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  };
  const tileUnder = (event: { clientX: number; clientY: number; target: EventTarget | null }) => {
    const hit = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(event.clientX, event.clientY) : null;
    return ((hit ?? event.target) as HTMLElement | null)?.closest?.<HTMLElement>('[data-tile]') ?? null;
  };
  /**
   * Mouse e toque são tratados aqui, ao SOLTAR o ponteiro, e não pelo "click" do navegador: com a mão tremendo num toque
   * rápido o navegador deixava de gerar o clique (ou o antigo limite de 6 px o tratava como arrasto e o engolia), e o primeiro
   * toque se perdia. Soltar sobre o mesmo item em que apertou é sempre um toque, mesmo "tremido"; arrastar até um item do
   * outro lado liga os dois. O Enter/Espaço (clique sem ponteiro) continua funcionando pelo onClick.
   */
  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (inactive || locked.current) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    if (!tile) return;
    start.current = { id: tile.dataset.tile!, x: event.clientX, y: event.clientY, canDrag: !wireOfNow(tile.dataset.tile!) };
    moved.current = false;
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* sem captura: o arrasto continua dentro do quadro */ }
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const origin = start.current;
    if (!origin || !origin.canDrag) return;
    if (!moved.current && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 12) return;
    moved.current = true;
    // (a escolha feita antes continua valendo: um toque tremido no 2º item não pode apagá-la)
    setDrag({ from: origin.id, to: toLayout(event.clientX, event.clientY) });
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const origin = start.current;
    start.current = null;
    try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* ignora */ }
    setDrag(null);
    const dragged = moved.current;
    moved.current = false;
    if (!origin) return;
    const target = tileUnder(event);
    if (target && target.dataset.tile === origin.id) {
      handledByPointer.current = { id: origin.id, at: event.timeStamp };   // o "click" que o navegador gera em seguida não conta de novo
      activate(origin.id);
      return;
    }
    if (dragged && target && sideOf(target.dataset.tile!) !== sideOf(origin.id)) connect(origin.id, target.dataset.tile!);
  }
  function cancel() { start.current = null; setDrag(null); moved.current = false; }
  function tileClick(id: string, at: number) {
    const handled = handledByPointer.current;
    handledByPointer.current = null;
    if (handled && handled.id === id && Math.abs(at - handled.at) < 600) return;
    activate(id);
  }

  function clear() {
    if (inactive || locked.current || !wiresRef.current.length) return;
    setWiresNow([]);
    setPendingNow(null);
    setMessage('Todos os fios foram removidos.');
  }

  const renderTile = (tile: ConnectionTile, side: 'left' | 'right') => {
    const wire = wireOf(tile.id);
    const wrong = !!wire && wrongLeft.includes(wire.left);
    return <button key={tile.id} type="button" data-tile={tile.id} data-side={side} data-script={tile.script}
      data-connected={wire ? 'true' : undefined} data-wrong={wrong ? 'true' : undefined} data-done={wire && phase === 'done' ? 'true' : undefined}
      data-pending={pending === tile.id ? 'true' : undefined}
      aria-pressed={!!wire || pending === tile.id} disabled={inactive}
      ref={el => { if (el) tiles.current.set(tile.id, el); else tiles.current.delete(tile.id); }}
      className="wires-tile" onClick={(event) => tileClick(tile.id, event.timeStamp)}>
      <span lang={tile.script === 'kana' ? 'ja' : undefined}>{tile.text}</span>
      <i className="wires-port" aria-hidden />
    </button>;
  };

    return <ViewportFit enabled={fitViewport} fill={false}>
    <div className="wires-exercise" data-words={question.kind !== 'char-wires' ? 'true' : undefined} data-phase={phase}>
      <div ref={container} className="wires" role="group" aria-label="Ligue cada item da esquerda ao seu par da direita"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
        <svg className="wires-canvas" aria-hidden>
          {wires.map(wire => {
            const a = points[wire.left], b = points[wire.right];
            if (!a || !b) return null;
            return <path key={`${wire.left}-${wire.right}`} className="wires-path" d={curve(a, b)}
              data-wrong={wrongLeft.includes(wire.left) ? 'true' : undefined} data-done={phase === 'done' ? 'true' : undefined} />;
          })}
          {drag && points[drag.from] && <path className="wires-path" data-drag="true"
            d={sideOf(drag.from) === 'left' ? curve(points[drag.from], drag.to) : curve(drag.to, points[drag.from])} />}
        </svg>
        <div className="wires-column">{left.map(tile => renderTile(tile, 'left'))}</div>
        <div className="wires-column">{right.map(tile => renderTile(tile, 'right'))}</div>
      </div>
      <div className="wires-footer">
        <button type="button" className="wires-clear" onClick={clear} disabled={inactive || !wires.length}><Eraser size={16} aria-hidden />Limpar</button>
      </div>
      <span className="sr-only" role="status" aria-live="polite">{message}</span>
    </div>
  </ViewportFit>;
}
