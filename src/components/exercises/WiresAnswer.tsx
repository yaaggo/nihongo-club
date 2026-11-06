'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey, encodeConnections, type ConnectionTile } from '@/lib/exercises/connections';
import type { QuestionAnswerProps } from './QuestionAnswer';
import { ViewportFit } from './ViewportFit';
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
  const start = useRef<{ id: string; x: number; y: number } | null>(null);
  const moved = useRef(false);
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
      setWires(next.filter(isCorrect));
      setWrongLeft([]);
      setPhase('playing');
      setMessage('Os fios corretos foram mantidos. Refaça os que sobraram.');
      locked.current = false;
    }, 1100);
  }

  function connect(a: string, b: string) {
    if (sideOf(a) === sideOf(b)) { setPending(b); return; }
    const [l, r] = sideOf(a) === 'left' ? [a, b] : [b, a];
    const next = [...wires.filter(wire => wire.left !== l && wire.right !== r), { left: l, right: r }];
    setWires(next);
    setPending(null);
    setMessage(next.length === required ? 'Conferindo…' : `${next.length} de ${required} fios ligados.`);
    if (next.length === required) evaluate(next);
  }

  function click(id: string) {
    if (inactive || locked.current) return;
    if (moved.current) { moved.current = false; return; }
    // Com um item escolhido, ligar a um item do outro lado (mesmo já ligado) troca o fio; sem escolha, clicar desfaz.
    if (pending && sideOf(pending) !== sideOf(id)) { connect(pending, id); return; }
    const existing = wireOf(id);
    if (existing) {
      setWires(current => current.filter(wire => wire !== existing));
      setPending(null);
      setMessage('Fio desfeito. Os dois itens estão livres.');
      return;
    }
    if (pending === id) { setPending(null); return; }
    if (!pending) { setPending(id); setMessage('Agora escolha o item correspondente do outro lado.'); return; }
    connect(pending, id);
  }

  const toLayout = (clientX: number, clientY: number): Point => {
    const rect = container.current!.getBoundingClientRect();
    const scale = rect.width / Math.max(1, container.current!.offsetWidth);
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  };
  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (inactive || locked.current) return;
    const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    if (!tile || wireOf(tile.dataset.tile!)) return;
    start.current = { id: tile.dataset.tile!, x: event.clientX, y: event.clientY };
    moved.current = false;
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const origin = start.current;
    if (!origin) return;
    if (!moved.current && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 6) return;
    moved.current = true;
    setPending(null);
    setDrag({ from: origin.id, to: toLayout(event.clientX, event.clientY) });
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const origin = start.current;
    start.current = null;
    if (!origin) return;
    setDrag(null);
    if (!moved.current) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-tile]');
    if (target && target.dataset.tile !== origin.id && sideOf(target.dataset.tile!) !== sideOf(origin.id)) connect(origin.id, target.dataset.tile!);
    // O clique que o navegador gera depois do arrasto é ignorado.
    setTimeout(() => { moved.current = false; }, 0);
  }
  function cancel() { start.current = null; setDrag(null); moved.current = false; }

  function clear() {
    if (inactive || locked.current || !wires.length) return;
    setWires([]);
    setPending(null);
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
      className="wires-tile" onClick={() => click(tile.id)}>
      <span lang={tile.script === 'kana' ? 'ja' : undefined}>{tile.text}</span>
      <i className="wires-port" aria-hidden />
    </button>;
  };

  const count = Math.min(wires.length, required);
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
        <span className="wires-count" aria-hidden><strong>{count}</strong> / {required} pares
          <span className="wires-dots">{Array.from({ length: required }, (_, index) => <i key={index} data-on={index < count ? 'true' : undefined} />)}</span>
        </span>
      </div>
      <span className="sr-only" role="status" aria-live="polite">{message}</span>
    </div>
  </ViewportFit>;
}
