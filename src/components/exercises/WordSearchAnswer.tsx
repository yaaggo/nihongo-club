'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { wordSearchAnswer } from '@/lib/exercises/word-search';
import type { QuestionAnswerProps } from './QuestionAnswer';
import { ViewportFit } from './ViewportFit';
import { playSfx } from '@/lib/audio/sfx';
import './WordSearchAnswer.css';

type Phase = 'playing' | 'done';
interface Selection { start: number; end: number }

/** Células de `start` até `end` em linha reta (horizontal, vertical ou diagonal); null se não estiverem alinhadas. */
function lineBetween(start: number, end: number, size: number): number[] | null {
  const dr = Math.floor(end / size) - Math.floor(start / size), dc = (end % size) - (start % size);
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const stepRow = Math.sign(dr), stepCol = Math.sign(dc);
  return Array.from({ length: steps + 1 }, (_, i) => (Math.floor(start / size) + stepRow * i) * size + (start % size) + stepCol * i);
}

/**
 * Caça-palavras 5x5: arraste (ou toque no começo e no fim) sobre as letras em qualquer direção, inclusive de trás para frente.
 * Palavra certa fica marcada; trecho errado some sozinho. Sem cronômetro e sem botão de confirmar:
 * ao achar a última palavra a resposta é enviada.
 */
export function WordSearchAnswer({ question, onAnswer, disabled, fitViewport }: QuestionAnswerProps) {
  const board = question.wordSearch!;
  const { size, cells, words } = board;
  const [found, setFound] = useState<Array<{ kana: string; start: number; end: number }>>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [wrong, setWrong] = useState<Selection | null>(null);
  const [phase, setPhase] = useState<Phase>('playing');
  const [focusedCell,setFocusedCell]=useState(0);
  const [message, setMessage] = useState('Arraste sobre as letras para marcar uma palavra.');
  const grid = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const origin = useRef<number | null>(null);
  /** Trecho em arrasto, em ref para o soltar do ponteiro nunca ler um estado atrasado. */
  const dragRange = useRef<Selection | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  const inactive = !!disabled || phase === 'done';
  const cellAt = (event: { clientX: number; clientY: number }): number | null => {
    const rect = grid.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor((event.clientX - rect.left) / rect.width * size), row = Math.floor((event.clientY - rect.top) / rect.height * size);
    return col < 0 || col >= size || row < 0 || row >= size ? null : row * size + col;
  };

  function evaluate(range: Selection) {
    const line = lineBetween(range.start, range.end, size);
    setSelection(null); origin.current = null;
    if (!line || line.length < 2) return;
    const text = line.map(index => cells[index]).join('');
    const reading = (candidate: string) => words.find(word => word.kana === candidate && !found.some(item => item.kana === word.kana));
    const hit = reading(text) ?? reading([...text].reverse().join(''));
    if (!hit) {
      playSfx('wrong');
      setWrong(range);
      setMessage('Essa sequência não é uma das palavras. Tente de novo.');
      later(() => setWrong(null), 550);
      return;
    }
    const next = [...found, { kana: hit.kana, start: range.start, end: range.end }];
    setFound(next);
    playSfx('link');
    if (next.length === words.length) {
      setPhase('done');
      setMessage('Todas as palavras encontradas!');
      later(() => onAnswer(wordSearchAnswer(next)), 650);
    } else setMessage(`${next.length} de ${words.length} palavras encontradas.`);
  }

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (inactive) return;
    const cell = cellAt(event);
    if (cell === null) return;
    // Toque em dois tempos: com um começo marcado, este toque escolhe o fim.
    if (origin.current !== null && origin.current !== cell && lineBetween(origin.current, cell, size)) { evaluate({ start: origin.current, end: cell }); return; }
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* sem captura, o arrasto continua dentro da grade */ }
    dragging.current = true;
    origin.current = cell;
    dragRange.current = { start: cell, end: cell };
    setSelection(dragRange.current);
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current || origin.current === null) return;
    const cell = cellAt(event);
    if (cell !== null && lineBetween(origin.current, cell, size)) { dragRange.current = { start: origin.current, end: cell }; setSelection(dragRange.current); }
  }
  function up() {
    if (!dragging.current) return;
    dragging.current = false;
    // Arrastou até outra célula: confere. Só tocou: o começo continua marcado, esperando o toque no fim.
    const range = dragRange.current;
    dragRange.current = null;
    if (range && range.start !== range.end) evaluate(range);
  }

  function key(event:ReactKeyboardEvent<HTMLButtonElement>,cell:number){
    if(inactive)return;
    const row=Math.floor(cell/size),col=cell%size;
    const next=event.key==='ArrowRight'?row*size+Math.min(size-1,col+1):event.key==='ArrowLeft'?row*size+Math.max(0,col-1):event.key==='ArrowDown'?Math.min(size-1,row+1)*size+col:event.key==='ArrowUp'?Math.max(0,row-1)*size+col:null;
    if(next!==null){event.preventDefault();setFocusedCell(next);grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus();if(origin.current!==null&&lineBetween(origin.current,next,size))setSelection({start:origin.current,end:next});return;}
    if(event.key==='Escape'){event.preventDefault();origin.current=null;setSelection(null);setMessage('Seleção cancelada.');return;}
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      if(origin.current===null){origin.current=cell;setSelection({start:cell,end:cell});setMessage('Começo selecionado. Use as setas e confirme o fim com Enter.');}
      else evaluate({start:origin.current,end:cell});
    }
  }

  const capsule = (range: Selection, kind: 'found' | 'picking' | 'wrong', key: string) => {
    // Cápsula de vidro: caixa arredondada com borda colorida, girada para a direção da seleção (a grade é um quadrado, 1 célula = 20%).
    const dx = (range.end % size) - (range.start % size), dy = Math.floor(range.end / size) - Math.floor(range.start / size);
    const length = Math.hypot(dx, dy), pct = 100 / size;
    const style = {
      left: `${((range.start % size) + 0.5 + dx / 2) * pct}%`, top: `${(Math.floor(range.start / size) + 0.5 + dy / 2) * pct}%`,
      width: `${(length + 0.86) * pct}%`, height: `${0.86 * pct}%`, transform: `translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)`,
    };
    return <i key={key} className="wordsearch-capsule" data-kind={kind} style={style} />;
  };

  return <ViewportFit enabled={fitViewport} fill={false}>
    <div className="wordsearch-host">
    <div className="wordsearch" data-phase={phase}>
      <div className="wordsearch-board" role="group" aria-label="Grade do caça-palavras" ref={grid}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { dragging.current = false; setSelection(null); origin.current = null; }}>
        <div className="wordsearch-lines" aria-hidden>
          {found.map(item => capsule(item, 'found', item.kana))}
          {wrong && capsule(wrong, 'wrong', 'wrong')}
          {selection && capsule(selection, 'picking', 'picking')}
        </div>
        {cells.map((cell, index) => <button key={index} type="button" lang="ja" className="wordsearch-cell" data-cell={index} tabIndex={index===focusedCell?0:-1} disabled={inactive} aria-label={`${cell}, linha ${Math.floor(index/size)+1}, coluna ${index%size+1}`} onFocus={()=>setFocusedCell(index)} onKeyDown={event=>key(event,index)} aria-pressed={selection?.start===index} data-found={found.some(item => lineBetween(item.start, item.end, size)?.includes(index)) ? 'true' : undefined}>{cell}</button>)}
      </div>
      <ul className="wordsearch-list" aria-label="Palavras para encontrar">
        {words.map(word => {
          const done = found.some(item => item.kana === word.kana);
          return <li key={word.kana} data-done={done ? 'true' : undefined}>
            <span lang="ja" className="wordsearch-kana">{word.kana}</span>
            <span className="wordsearch-meaning">{word.meaning}</span>
            <span className="wordsearch-check" aria-label={done ? 'Encontrada' : 'Falta encontrar'}>{done && <Check size={16} strokeWidth={3.2} aria-hidden />}</span>
          </li>;
        })}
      </ul>
      <span className="sr-only" role="status" aria-live="polite">{message}</span>
      <p className="sr-only">Teclado: setas movem entre letras; Enter ou espaço escolhem o começo e o fim; Escape cancela a seleção.</p>
    </div>
    </div>
  </ViewportFit>;
}
